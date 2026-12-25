/** A number, or text that is a plain decimal such as `200.000` (as databases send them). Any other text is not guessed at; it counts as unreadable. */
export type NumberValue = number | bigint | string | null | undefined;
export interface NumberStyle {
    /** The most digits after the point; the rest is rounded, a half away from zero. For large amounts, the digits of the last unit shown. */
    digits?: number;
    /** `true` keeps the zeros at the end (1.50), `false` drops them (1.5). */
    fixed?: boolean;
    /** Commas every three digits. Default true, but false for large amounts, where the units already divide the number. */
    group?: boolean;
    /** What marks a number below zero: `-`, or a triangle as in accounts (▲1,234). Default `-`. */
    minus?: '-' | '▲' | '△';
    /** Marks a number above zero with `+`, for differences. Default false. */
    plus?: boolean;
}
export interface MoneyStyle extends NumberStyle {
    /** An ISO code such as `EUR`. Default `JPY`. Throws a RangeError when it is not three letters. */
    currency?: string;
    /** How yen are marked: ¥1,234 or 1,234円. Default `¥`. */
    yen?: '¥' | '円';
}
export interface LargeStyle extends NumberStyle {
    /** How many units to show at most: `2` gives 2億2700万, `1` gives 2.3億 (one digit after the point unless `digits` says otherwise). Default 2. */
    units?: 1 | 2;
    /** The smallest unit to show: `万` gives 1万 for 12,345, where a list needs no more. An amount that does not reach it keeps its own units (850, 9,999). */
    smallest?: '万' | '億' | '兆' | '京';
}
export interface NumberPart {
    type: 'sign' | 'currency' | 'number' | 'unit';
    text: string;
}
export interface NumbersOptions {
    /** Default `JPY`. */
    currency?: string;
    /** Default `¥`. */
    yen?: '¥' | '円';
    /** Default `-`. */
    minus?: '-' | '▲' | '△';
    /** What to show for a value that is empty or unreadable. Default: nothing (`''`). */
    fallback?: (value: NumberValue) => string;
}
export interface Numbers {
    /** `1,234.5`. Every digit there is, without zeros at the end, unless `digits` or `fixed` says otherwise. */
    number(value: NumberValue, style?: NumberStyle): string;
    /** `¥1,234`, `€3,470.00`. Rounded to the currency's own digits, unless `digits` says otherwise (a unit price of ¥12.5). */
    money(value: NumberValue, style?: MoneyStyle): string;
    /** `12.3%` for 0.123. At most one digit after the point, unless `digits` says otherwise. */
    percent(ratio: NumberValue, style?: NumberStyle): string;
    /** `2億2700万`: by 万, 億, 兆 and 京, rounded to the last unit shown. Below 1万, a whole number. */
    large(value: NumberValue, style?: LargeStyle): string;
    /** `¥2億2700万`. Below 1万, the same as `money`. */
    largeMoney(value: NumberValue, style?: LargeStyle & MoneyStyle): string;
    /** `large` in pieces, to set the units smaller than the digits. Empty when the value is. */
    largeParts(value: NumberValue, style?: LargeStyle): NumberPart[];
    /** `largeMoney` in pieces. */
    largeMoneyParts(value: NumberValue, style?: LargeStyle & MoneyStyle): NumberPart[];
}
/** Formats that share their settings. Make it once and share it. */
export declare function numbers(options?: NumbersOptions): Numbers;
