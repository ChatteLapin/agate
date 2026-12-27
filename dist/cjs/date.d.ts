/**
 * A moment (`Date`, milliseconds, or text that ends in `Z` or an offset), or a date on the calendar
 * (`2026-12-24`, `2026-12-24T09:05`). The latter has no zone: it is shown as written and never moves a day.
 * Any other text is not guessed at; it counts as unreadable.
 */
export type DateValue = Date | number | string | null | undefined;
/** The languages dates can be written in. */
export type DateLanguage = 'ja' | 'en' | 'ko';
export interface DateStyle {
    /** `paren`: 12/24(木). `plain`: 12/24 木, for narrow tables. `none`: 12/24. In English `Thu, Dec 24`, `Thu Dec 24`, `Dec 24`. Default `paren`. */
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
    /** What to write in. The examples below are Japanese. Default `ja`. */
    language?: DateLanguage;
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
/** Formats for one time zone and language. Make it once and share it. */
export declare function dates(options: DatesOptions): Dates;
export interface DurationStyle {
    /** `words`: 1時間30分. `clock`: 1:30, for columns that must line up. Default `words`. */
    as?: 'words' | 'clock';
    /** For `words`: `1時間30分`, `1h 30m`, `1시간 30분`. Default `ja`. */
    language?: DateLanguage;
}
/** A length of time to the minute, from milliseconds: `45分`, `1時間30分`, `2時間`. `''` when it is not a number. */
export declare function formatDuration(ms: number | null | undefined, style?: DurationStyle): string;
