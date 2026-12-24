// Dates and times as people write them in Japanese. No DOM needed.
// The time zone is always given, so a phone abroad, a server in UTC and a test show the same text.

/**
 * A moment (`Date`, milliseconds, or text that ends in `Z` or an offset), or a date on the calendar
 * (`2026-12-24`, `2026-12-24T09:05`). The latter has no zone: it is shown as written and never moves a day.
 * Any other text is not guessed at; it counts as unreadable.
 */
export type DateValue = Date | number | string | null | undefined;

export interface DateStyle {
  /** `paren`: 12/24(木). `plain`: 12/24 木, for narrow tables. `none`: 12/24. Default `paren`. */
  weekday?: 'paren' | 'plain' | 'none';
  /** `auto` leaves the year out when it is this year; a number, when it is that year (a page about 2025). Default `auto`. */
  year?: 'auto' | 'always' | 'never' | number;
}

export interface TimeStyle {
  /** Adds the seconds: 09:05:30. Default false. */
  seconds?: boolean;
}

export interface RangeStyle extends DateStyle, TimeStyle {
  /** Shows the times too: 12/24(木) 09:00〜10:30. Default false. */
  time?: boolean;
  /** The end is the first day that is no longer in it, as calendars store all-day events. With `time` it counts only for an end without a time. Default false. */
  endExclusive?: boolean;
}

export interface DatesOptions extends DateStyle {
  /** An IANA name such as `Asia/Tokyo`. Throws a RangeError when unknown. */
  timeZone: string;
  /** The current time, for tests and for pages built ahead of time. Default: the clock. */
  now?: () => Date | number;
  /** What to show for a value that is empty or unreadable. Default: nothing (`''`). */
  fallback?: (value: DateValue) => string;
}

export interface Dates {
  /** `12/24(木)`, in another year `2027/1/5(火)`. */
  date(value: DateValue, style?: DateStyle): string;
  /** `12/24(木) 09:05`. A value without a time gives the date alone. */
  dateTime(value: DateValue, style?: DateStyle & TimeStyle): string;
  /** `09:05`. A value without a time is treated as unreadable. */
  time(value: DateValue, style?: TimeStyle): string;
  /** For lists: `09:05` today, otherwise the date. */
  brief(value: DateValue, style?: DateStyle): string;
  /** By the clock: `たった今`, `3分前`, `2時間前`, `3日前`, then the date from 7 days on. Ahead: `3分後`. */
  ago(value: DateValue, style?: DateStyle): string;
  /** By the calendar: `今日`, `昨日`, `3日前`, `2か月前`, `1年前`. Ahead: `明日`, `3日後`. */
  daysAgo(value: DateValue): string;
  /** `12/4(金)〜12/10(木)`; one date when both are the same day. An empty side is open: `12/4(金)〜`. With an unreadable side the whole range is unreadable. */
  range(start: DateValue, end: DateValue, style?: RangeStyle): string;
  /** `2026-12-24`, for storing, comparing and date inputs. `''` when unreadable, whatever `fallback` says. */
  key(value: DateValue): string;
  /** `2026-12-24T09:05`, for `<input type="datetime-local">`. `''` when unreadable or without a time, whatever `fallback` says. */
  dateTimeKey(value: DateValue): string;
  /** Today's `key`. */
  today(): string;
}

const WEEKDAYS = '日月火水木金土';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The fields of a date on the calendar, held as if they were UTC. */
interface Read {
  /** Date.UTC of the fields. */
  wall: number;
  /** The moment, when the value was one. */
  at: number | null;
  hasTime: boolean;
}

const isEmpty = (value: DateValue): boolean => value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

const two = (n: number): string => String(n).padStart(2, '0');

const CALENDAR = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}(?::?\d{2})?)$/;

/** Formats for one time zone. Make it once and share it. */
export function dates(options: DatesOptions): Dates {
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
  if (!options.timeZone) throw new RangeError('timeZone is required, such as "Asia/Tokyo"');

  /** What a clock on the wall shows at that moment. */
  const wallAt = (at: number): number | null => {
    const p: Record<string, string> = {};
    for (const { type, value } of parts.formatToParts(at)) p[type] = value;
    const year = Number(p['year']);
    if (!p['era']?.startsWith('A') || year < 1000 || year > 9999) return null;
    return Date.UTC(year, Number(p['month']) - 1, Number(p['day']), Number(p['hour']), Number(p['minute']), Number(p['second']));
  };

  const read = (value: DateValue): Read | null => {
    let at: number;
    if (typeof value === 'string') {
      const text = value.trim();
      const m = CALENDAR.exec(text);
      if (m) {
        const iso = `${m[1]!}T${m[2] ?? '00:00'}:${m[3] ?? '00'}.000Z`;
        const wall = Date.parse(iso);
        // 2026-02-31 is no date, though a browser may read it as one.
        if (Number.isNaN(wall) || new Date(wall).toISOString() !== iso || wall < Date.UTC(1000, 0)) return null;
        return { wall, at: null, hasTime: m[2] !== undefined };
      }
      const offset = MOMENT.exec(text)?.[1];
      if (!offset) return null;
      // The date and time by themselves: 2026-02-31T00:00Z would roll over in some engines.
      const clock = text.slice(0, -offset.length);
      if (read(clock) === null) return null;
      // Engines agree on +09:00 only, not on +0900 or +09 (as PostgreSQL writes it).
      at = Date.parse(clock.replace(' ', 'T') + offset.replace(/^(.\d{2}):?(\d{2})?$/, (_all, h: string, m = '00') => `${h}:${m}`));
    } else if (typeof value === 'number') at = value;
    else if (value instanceof Date) at = value.getTime();
    else return null;
    if (Number.isNaN(new Date(at).getTime())) return null;
    const wall = wallAt(at);
    return wall === null ? null : { wall, at, hasTime: true };
  };

  const now = (): number => Number(options.now?.() ?? Date.now());
  const wallNow = (): number => wallAt(now()) ?? now();
  const none = (value: DateValue): string => options.fallback?.(value) ?? '';
  const dayOf = (wall: number): number => Math.floor(wall / DAY);
  const yearOf = (wall: number): number => new Date(wall).getUTCFullYear();

  const writeDate = (wall: number, withYear: boolean, weekday: DateStyle['weekday']): string => {
    const d = new Date(wall);
    const date = `${withYear ? `${d.getUTCFullYear()}/` : ''}${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
    const w = WEEKDAYS[d.getUTCDay()]!;
    const how = weekday ?? options.weekday ?? 'paren';
    return how === 'none' ? date : how === 'plain' ? `${date} ${w}` : `${date}(${w})`;
  };
  const showsYear = (wall: number, style: DateStyle): boolean => {
    const year = style.year ?? options.year ?? 'auto';
    if (year === 'always' || year === 'never') return year === 'always';
    return yearOf(wall) !== (typeof year === 'number' ? year : yearOf(wallNow()));
  };
  const writeTime = (wall: number, style: TimeStyle): string => {
    const d = new Date(wall);
    return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}${style.seconds ? `:${two(d.getUTCSeconds())}` : ''}`;
  };
  const dateText = (r: Read, style: DateStyle): string => writeDate(r.wall, showsYear(r.wall, style), style.weekday);

  /** The moment a clock in the zone shows `wall`. Needed only for text without a zone. */
  const momentOf = (r: Read): number => {
    if (r.at !== null) return r.at;
    let at = r.wall;
    // The offset itself depends on the moment, so look twice.
    for (let i = 0; i < 2; i += 1) at = r.wall - ((wallAt(at) ?? at) - at);
    return at;
  };

  const calendarDays = (r: Read): string => {
    const from = wallNow();
    const days = dayOf(r.wall) - dayOf(from);
    if (days === 0) return '今日';
    if (days === -1) return '昨日';
    if (days === 1) return '明日';
    const side = days < 0 ? '前' : '後';
    const [early, late] = [new Date(Math.min(r.wall, from)), new Date(Math.max(r.wall, from))];
    const months = (late.getUTCFullYear() - early.getUTCFullYear()) * 12 + late.getUTCMonth() - early.getUTCMonth()
      - (late.getUTCDate() < early.getUTCDate() ? 1 : 0);
    if (months >= 12) return `${Math.floor(months / 12)}年${side}`;
    if (months >= 1) return `${months}か月${side}`;
    return `${Math.abs(days)}日${side}`;
  };

  return {
    date(value, style = {}) {
      const r = read(value);
      return r ? dateText(r, style) : none(value);
    },
    dateTime(value, style = {}) {
      const r = read(value);
      if (!r) return none(value);
      return r.hasTime ? `${dateText(r, style)} ${writeTime(r.wall, style)}` : dateText(r, style);
    },
    time(value, style = {}) {
      const r = read(value);
      return r?.hasTime ? writeTime(r.wall, style) : none(value);
    },
    brief(value, style = {}) {
      const r = read(value);
      if (!r) return none(value);
      return r.hasTime && dayOf(r.wall) === dayOf(wallNow()) ? writeTime(r.wall, {}) : dateText(r, style);
    },
    ago(value, style = {}) {
      const r = read(value);
      if (!r) return none(value);
      if (!r.hasTime) return Math.abs(dayOf(r.wall) - dayOf(wallNow())) < 7 ? calendarDays(r) : dateText(r, style);
      const gap = momentOf(r) - now();
      const size = Math.abs(gap);
      const side = gap <= 0 ? '前' : '後';
      if (size < MINUTE) return gap <= 0 ? 'たった今' : 'まもなく';
      if (size < HOUR) return `${Math.floor(size / MINUTE)}分${side}`;
      if (size < DAY) return `${Math.floor(size / HOUR)}時間${side}`;
      if (size < 7 * DAY) return `${Math.floor(size / DAY)}日${side}`;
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
      if (!a && (!b || !isEmpty(start))) return none(start);
      if (!b && !isEmpty(end)) return none(end);
      const withTime = style.time === true;
      // One millisecond back lands on the last day. For a moment, back in real time: some zones skip midnight now and then.
      if (b && style.endExclusive && !(withTime && b.hasTime) && (!a || b.wall > a.wall)) {
        b = { ...b, wall: (b.at === null ? null : wallAt(b.at - 1)) ?? b.wall - 1 };
      }
      const side = (r: Read, withYear: boolean): string =>
        writeDate(r.wall, withYear, style.weekday) + (withTime && r.hasTime ? ` ${writeTime(r.wall, style)}` : '');
      const first = a ? side(a, showsYear(a.wall, style)) : '';
      if (!b) return `${first}〜`;
      if (!a) return `〜${side(b, showsYear(b.wall, style))}`;
      if (dayOf(a.wall) === dayOf(b.wall)) {
        return withTime && b.hasTime && (!a.hasTime || a.wall !== b.wall) ? `${first}〜${writeTime(b.wall, style)}` : first;
      }
      // The year once, unless the end is in another one.
      const newYear = (style.year ?? options.year) !== 'never' && yearOf(a.wall) !== yearOf(b.wall);
      return `${first}〜${side(b, newYear)}`;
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

export interface DurationStyle {
  /** `words`: 1時間30分. `clock`: 1:30, for columns that must line up. Default `words`. */
  as?: 'words' | 'clock';
}

/** A length of time to the minute, from milliseconds: `45分`, `1時間30分`, `2時間`. `''` when it is not a number. */
export function formatDuration(ms: number | null | undefined, style: DurationStyle = {}): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '';
  const minutes = Math.round(Math.abs(ms) / MINUTE);
  const sign = ms < 0 && minutes > 0 ? '-' : '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (style.as === 'clock') return `${sign}${h}:${two(m)}`;
  return `${sign}${h ? `${h}時間` : ''}${m || !h ? `${m}分` : ''}`;
}
