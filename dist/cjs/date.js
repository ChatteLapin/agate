"use strict";
// Dates and times as people write them in Japanese, English and Korean. No DOM needed.
// The time zone is always given, so a phone abroad, a server in UTC and a test show the same text.
Object.defineProperty(exports, "__esModule", { value: true });
exports.dates = dates;
exports.formatDuration = formatDuration;
const numeric = (year, month, day, weekday, plain) => {
    const date = `${year === null ? '' : `${year}/`}${month}/${day}`;
    return weekday === null ? date : plain ? `${date} ${weekday}` : `${date}(${weekday})`;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const JA_UNITS = { minute: '分', hour: '時間', day: '日', month: 'か月', year: '年' };
const KO_UNITS = { minute: '분', hour: '시간', day: '일', month: '개월', year: '년' };
// Not from Intl: its wording changes between engines and versions, so a server and a browser would not agree.
const WORDS = {
    ja: {
        weekdays: [...'日月火水木金土'],
        date: numeric,
        beforeTime: ' ',
        to: '〜',
        open: '〜',
        yearLast: false,
        justNow: 'たった今',
        soon: 'まもなく',
        yesterday: '昨日',
        today: '今日',
        tomorrow: '明日',
        away: (count, unit, past) => `${count}${JA_UNITS[unit]}${past ? '前' : '後'}`,
        duration: (h, m) => `${h ? `${h}時間` : ''}${m || !h ? `${m}分` : ''}`,
    },
    en: {
        weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        date: (year, month, day, weekday, plain) => `${weekday === null ? '' : `${weekday}${plain ? ' ' : ', '}`}${MONTHS[month - 1]} ${day}${year === null ? '' : `, ${year}`}`,
        beforeTime: ', ',
        to: ' – ',
        open: '–',
        yearLast: true,
        justNow: 'just now',
        soon: 'in a moment',
        yesterday: 'yesterday',
        today: 'today',
        tomorrow: 'tomorrow',
        away: (count, unit, past) => {
            const length = `${count} ${unit}${count === 1 ? '' : 's'}`;
            return past ? `${length} ago` : `in ${length}`;
        },
        duration: (h, m) => [h ? `${h}h` : '', m || !h ? `${m}m` : ''].filter(Boolean).join(' '),
    },
    ko: {
        weekdays: [...'일월화수목금토'],
        date: numeric,
        beforeTime: ' ',
        to: '~',
        open: '~',
        yearLast: false,
        justNow: '방금 전',
        soon: '곧',
        yesterday: '어제',
        today: '오늘',
        tomorrow: '내일',
        away: (count, unit, past) => `${count}${KO_UNITS[unit]} ${past ? '전' : '후'}`,
        duration: (h, m) => [h ? `${h}시간` : '', m || !h ? `${m}분` : ''].filter(Boolean).join(' '),
    },
};
function wordsFor(language = 'ja') {
    if (!Object.hasOwn(WORDS, language))
        throw new RangeError(`language must be one of ${Object.keys(WORDS).join(', ')}`);
    return WORDS[language];
}
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const isEmpty = (value) => value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
const two = (n) => String(n).padStart(2, '0');
const CALENDAR = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}(?::?\d{2})?)$/;
/** Formats for one time zone and language. Make it once and share it. */
function dates(options) {
    const words = wordsFor(options.language);
    const parts = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
        timeZone: options.timeZone,
        hourCycle: 'h23',
        era: 'short',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
    });
    // Without this, a caller in plain JavaScript who forgets the zone would get the machine's.
    if (!options.timeZone)
        throw new RangeError('timeZone is required, such as "Asia/Tokyo"');
    /** What a clock on the wall shows at that moment. */
    const wallAt = (at) => {
        const p = {};
        for (const { type, value } of parts.formatToParts(at))
            p[type] = value;
        const year = Number(p['year']);
        if (!p['era']?.startsWith('A') || year < 1000 || year > 9999)
            return null;
        return Date.UTC(year, Number(p['month']) - 1, Number(p['day']), Number(p['hour']), Number(p['minute']), Number(p['second']));
    };
    const read = (value) => {
        let at;
        if (typeof value === 'string') {
            const text = value.trim();
            const m = CALENDAR.exec(text);
            if (m) {
                const iso = `${m[1]}T${m[2] ?? '00:00'}:${m[3] ?? '00'}.000Z`;
                const wall = Date.parse(iso);
                // 2026-02-31 is no date, though a browser may read it as one.
                if (Number.isNaN(wall) || new Date(wall).toISOString() !== iso || wall < Date.UTC(1000, 0))
                    return null;
                return { wall, at: null, hasTime: m[2] !== undefined };
            }
            const offset = MOMENT.exec(text)?.[1];
            if (!offset)
                return null;
            // The date and time by themselves: 2026-02-31T00:00Z would roll over in some engines.
            const clock = text.slice(0, -offset.length);
            if (read(clock) === null)
                return null;
            // Engines agree on +09:00 only, not on +0900 or +09 (as PostgreSQL writes it).
            at = Date.parse(clock.replace(' ', 'T') + offset.replace(/^(.\d{2}):?(\d{2})?$/, (_all, h, m = '00') => `${h}:${m}`));
        }
        else if (typeof value === 'number')
            at = value;
        else if (value instanceof Date)
            at = value.getTime();
        else
            return null;
        if (Number.isNaN(new Date(at).getTime()))
            return null;
        const wall = wallAt(at);
        return wall === null ? null : { wall, at, hasTime: true };
    };
    const now = () => Number(options.now?.() ?? Date.now());
    const wallNow = () => wallAt(now()) ?? now();
    const none = (value) => options.fallback?.(value) ?? '';
    const dayOf = (wall) => Math.floor(wall / DAY);
    const yearOf = (wall) => new Date(wall).getUTCFullYear();
    const writeDate = (wall, withYear, weekday) => {
        const d = new Date(wall);
        const how = weekday ?? options.weekday ?? 'paren';
        const day = how === 'none' ? null : words.weekdays[d.getUTCDay()];
        return words.date(withYear ? d.getUTCFullYear() : null, d.getUTCMonth() + 1, d.getUTCDate(), day, how === 'plain');
    };
    const showsYear = (wall, style) => {
        const year = style.year ?? options.year ?? 'auto';
        if (year === 'always' || year === 'never')
            return year === 'always';
        return yearOf(wall) !== (typeof year === 'number' ? year : yearOf(wallNow()));
    };
    const writeTime = (wall, style) => {
        const d = new Date(wall);
        return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}${style.seconds ? `:${two(d.getUTCSeconds())}` : ''}`;
    };
    const dateText = (r, style) => writeDate(r.wall, showsYear(r.wall, style), style.weekday);
    /** The moment a clock in the zone shows `wall`. Needed only for text without a zone. */
    const momentOf = (r) => {
        if (r.at !== null)
            return r.at;
        let at = r.wall;
        // The offset itself depends on the moment, so look twice.
        for (let i = 0; i < 2; i += 1)
            at = r.wall - ((wallAt(at) ?? at) - at);
        return at;
    };
    const calendarDays = (r) => {
        const from = wallNow();
        const days = dayOf(r.wall) - dayOf(from);
        if (days === 0)
            return words.today;
        if (days === -1)
            return words.yesterday;
        if (days === 1)
            return words.tomorrow;
        const past = days < 0;
        const [early, late] = [new Date(Math.min(r.wall, from)), new Date(Math.max(r.wall, from))];
        const months = (late.getUTCFullYear() - early.getUTCFullYear()) * 12 + late.getUTCMonth() - early.getUTCMonth()
            - (late.getUTCDate() < early.getUTCDate() ? 1 : 0);
        if (months >= 12)
            return words.away(Math.floor(months / 12), 'year', past);
        if (months >= 1)
            return words.away(months, 'month', past);
        return words.away(Math.abs(days), 'day', past);
    };
    return {
        date(value, style = {}) {
            const r = read(value);
            return r ? dateText(r, style) : none(value);
        },
        dateTime(value, style = {}) {
            const r = read(value);
            if (!r)
                return none(value);
            return r.hasTime ? `${dateText(r, style)}${words.beforeTime}${writeTime(r.wall, style)}` : dateText(r, style);
        },
        time(value, style = {}) {
            const r = read(value);
            return r?.hasTime ? writeTime(r.wall, style) : none(value);
        },
        brief(value, style = {}) {
            const r = read(value);
            if (!r)
                return none(value);
            return r.hasTime && dayOf(r.wall) === dayOf(wallNow()) ? writeTime(r.wall, {}) : dateText(r, style);
        },
        ago(value, style = {}) {
            const r = read(value);
            if (!r)
                return none(value);
            if (!r.hasTime)
                return Math.abs(dayOf(r.wall) - dayOf(wallNow())) < 7 ? calendarDays(r) : dateText(r, style);
            const gap = momentOf(r) - now();
            const size = Math.abs(gap);
            const past = gap <= 0;
            if (size < MINUTE)
                return past ? words.justNow : words.soon;
            if (size < HOUR)
                return words.away(Math.floor(size / MINUTE), 'minute', past);
            if (size < DAY)
                return words.away(Math.floor(size / HOUR), 'hour', past);
            if (size < 7 * DAY)
                return words.away(Math.floor(size / DAY), 'day', past);
            return dateText(r, style);
        },
        daysAgo(value) {
            const r = read(value);
            return r ? calendarDays(r) : none(value);
        },
        range(start, end, style = {}) {
            const a = read(start);
            let b = read(end);
            // An end that cannot be read must not look like no end at all.
            if (!a && (!b || !isEmpty(start)))
                return none(start);
            if (!b && !isEmpty(end))
                return none(end);
            const withTime = style.time === true;
            // One millisecond back lands on the last day. For a moment, back in real time: some zones skip midnight now and then.
            if (b && style.endExclusive && !(withTime && b.hasTime) && (!a || b.wall > a.wall)) {
                b = { ...b, wall: (b.at === null ? null : wallAt(b.at - 1)) ?? b.wall - 1 };
            }
            const side = (r, withYear) => writeDate(r.wall, withYear, style.weekday) + (withTime && r.hasTime ? `${words.beforeTime}${writeTime(r.wall, style)}` : '');
            const gap = words.to === words.open ? '' : ' ';
            if (!a)
                return `${words.open}${gap}${side(b, showsYear(b.wall, style))}`;
            const first = side(a, showsYear(a.wall, style));
            if (!b)
                return `${first}${gap}${words.open}`;
            if (dayOf(a.wall) === dayOf(b.wall)) {
                return withTime && b.hasTime && (!a.hasTime || a.wall !== b.wall) ? `${first}${words.to}${writeTime(b.wall, style)}` : first;
            }
            // The year once, unless the end is in another one.
            const newYear = (style.year ?? options.year) !== 'never' && yearOf(a.wall) !== yearOf(b.wall);
            // At the end, one year is read as that of both sides.
            if (words.yearLast)
                return `${side(a, newYear)}${words.to}${side(b, newYear || showsYear(b.wall, style))}`;
            return `${first}${words.to}${side(b, newYear)}`;
        },
        key(value) {
            const r = read(value);
            return r ? new Date(r.wall).toISOString().slice(0, 10) : '';
        },
        dateTimeKey(value) {
            const r = read(value);
            return r?.hasTime ? new Date(r.wall).toISOString().slice(0, 16) : '';
        },
        today: () => new Date(wallNow()).toISOString().slice(0, 10),
    };
}
/** A length of time to the minute, from milliseconds: `45分`, `1時間30分`, `2時間`. `''` when it is not a number. */
function formatDuration(ms, style = {}) {
    if (typeof ms !== 'number' || !Number.isFinite(ms))
        return '';
    const minutes = Math.round(Math.abs(ms) / MINUTE);
    const sign = ms < 0 && minutes > 0 ? '-' : '';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (style.as === 'clock')
        return `${sign}${h}:${two(m)}`;
    return `${sign}${wordsFor(style.language).duration(h, m)}`;
}
