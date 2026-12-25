// Numbers and money as people write them in Japanese. No DOM needed.
// Rounding works on the decimal digits as written, so 1.005 to two digits is 1.01, and long numbers from a database keep every digit.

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

/** `digits` × 10^-`scale`, without its sign. */
interface Decimal {
  negative: boolean;
  digits: bigint;
  scale: number;
}

const DECIMAL = /^([+-]?)(?=\.?\d)(\d*)(?:\.(\d*))?(?:e([+-]?\d{1,3}))?$/i; // also `.5`, as some databases write it
const UNITS = ['', '万', '億', '兆', '京'];
const SYMBOLS: Record<string, string> = { JPY: '¥', USD: '$', EUR: '€', GBP: '£' };

const isEmpty = (value: NumberValue): boolean => value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

const pow = (n: number): bigint => 10n ** BigInt(n);

function read(value: NumberValue): Decimal | null {
  if (isEmpty(value) || !['number', 'bigint', 'string'].includes(typeof value)) return null;
  // The shortest text that names this number: 1.005 is what was written, though the machine holds 1.00499….
  const m = DECIMAL.exec(String(value).trim());
  if (!m) return null;
  const fraction = m[3] ?? '';
  const digits = BigInt(m[2]! + fraction);
  const scale = fraction.length - Number(m[4] ?? 0);
  return { negative: m[1] === '-', digits: scale < 0 ? digits * pow(-scale) : digits, scale: Math.max(scale, 0) };
}

/** Rounds to `places` after the point; below zero, to tens, hundreds and so on. */
function round(d: Decimal, places: number): Decimal {
  const cut = d.scale - places;
  if (cut <= 0) return d;
  const unit = pow(cut);
  const kept = (d.digits + unit / 2n) / unit;
  return places < 0 ? { ...d, digits: kept * pow(-places), scale: 0 } : { ...d, digits: kept, scale: places };
}

function write(d: Decimal, min: number, group: boolean): string {
  const all = d.digits.toString().padStart(d.scale + 1, '0');
  const whole = all.slice(0, all.length - d.scale);
  let end = all.length; // not /0+$/, whose time grows with the square of the length
  while (end > whole.length && all[end - 1] === '0') end--;
  const fraction = all.slice(whole.length, end).padEnd(min, '0');
  return (group ? commas(whole) : whole) + (fraction && `.${fraction}`);
}

/** Without a lookahead, whose time grows with the square of the length. */
function commas(whole: string): string {
  const first = whole.length % 3 || 3;
  return whole.slice(0, first) + whole.slice(first).replace(/\d{3}/g, ',$&');
}

function checkDigits(digits: number | undefined): void {
  if (digits !== undefined && !(Number.isInteger(digits) && digits >= 0 && digits <= 100)) throw new RangeError('digits must be a whole number from 0 to 100');
}

const currencyDigits = new Map<string, number>();
function digitsOf(currency: string): number {
  let digits = currencyDigits.get(currency);
  if (digits === undefined) {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
    currencyDigits.set(currency, digits);
  }
  return digits;
}

/** Formats that share their settings. Make it once and share it. */
export function numbers(options: NumbersOptions = {}): Numbers {
  const none = (value: NumberValue): string => options.fallback?.(value) ?? '';

  /** Nothing gets a sign once it is rounded to zero. */
  const sign = (d: Decimal, style: NumberStyle): NumberPart[] => {
    const text = d.digits === 0n ? '' : d.negative ? (style.minus ?? options.minus ?? '-') : style.plus ? '+' : '';
    return text ? [{ type: 'sign', text }] : [];
  };

  const around = (currency: string, yen: '¥' | '円', body: NumberPart[]): NumberPart[] =>
    currency === 'JPY' && yen === '円'
      ? [...body, { type: 'currency', text: '円' }]
      : [{ type: 'currency', text: SYMBOLS[currency] ?? `${currency} ` }, ...body];

  const currencyOf = (style: MoneyStyle): string => (style.currency ?? options.currency ?? 'JPY').toUpperCase();
  const yenOf = (style: MoneyStyle): '¥' | '円' => style.yen ?? options.yen ?? '¥';
  const join = (parts: NumberPart[]): string => parts.map((p) => p.text).join('');

  const plain = (d: Decimal, digits: number | undefined, min: number, style: NumberStyle): { d: Decimal; body: NumberPart[] } => {
    const r = digits === undefined ? d : round(d, digits);
    return { d: r, body: [{ type: 'number', text: write(r, min, style.group ?? true) }] };
  };

  const large = (d: Decimal, style: LargeStyle, smallDigits: number, smallGroup: boolean): { d: Decimal; body: NumberPart[] } => {
    const units = style.units ?? 2;
    const digits = style.digits ?? (units === 1 ? 1 : 0);
    const topOf = (x: Decimal): number => Math.min(Math.floor(((x.digits / pow(x.scale)).toString().length - 1) / 4), UNITS.length - 1);
    const smallest = style.smallest ? UNITS.indexOf(style.smallest) : 0;
    const lowestOf = (top: number): number => Math.max(top - units + 1, smallest <= top ? smallest : 0, 0);
    const lowest = lowestOf(topOf(d));
    const places = lowest === 0 && topOf(d) === 0 ? (style.digits ?? smallDigits) : digits;
    // Rounding first, then splitting: 99,999,999 becomes 1億 and never 10000万.
    const r = round(d, places - 4 * lowest);
    const top = topOf(r);
    const bottom = lowestOf(top);
    const group = style.group ?? (smallGroup && top === 0);
    const body: NumberPart[] = [];
    let rest = r;
    for (let u = top; u >= bottom; u--) {
      const last = u === bottom;
      const size = pow(4 * u + r.scale);
      const here: Decimal = last ? { ...rest, scale: rest.scale + 4 * u } : { ...rest, digits: rest.digits / size, scale: 0 };
      rest = { ...rest, digits: rest.digits % size };
      if (here.digits === 0n && u !== top) continue;
      body.push({ type: 'number', text: write(here, !last ? 0 : style.fixed ? places : top === 0 && style.fixed === undefined ? Math.min(smallDigits, places) : 0, group) });
      if (UNITS[u]) body.push({ type: 'unit', text: UNITS[u]! });
    }
    return { d: r, body };
  };

  const checkLarge = (style: LargeStyle): void => {
    checkDigits(style.digits);
    if (style.units !== undefined && style.units !== 1 && style.units !== 2) throw new RangeError('units must be 1 or 2');
    if (style.smallest !== undefined && UNITS.indexOf(style.smallest) < 1) throw new RangeError('smallest must be 万, 億, 兆 or 京');
  };

  const largeParts = (value: NumberValue, style: LargeStyle = {}): NumberPart[] => {
    checkLarge(style);
    const d = read(value);
    if (!d) return [];
    const { d: r, body } = large(d, style, 0, false);
    return [...sign(r, style), ...body];
  };

  const largeMoneyParts = (value: NumberValue, style: LargeStyle & MoneyStyle = {}): NumberPart[] => {
    checkLarge(style);
    const currency = currencyOf(style);
    const smallDigits = digitsOf(currency);
    const d = read(value);
    if (!d) return [];
    const { d: r, body } = large(d, style, smallDigits, true);
    return [...sign(r, style), ...around(currency, yenOf(style), body)];
  };

  return {
    number(value, style = {}) {
      checkDigits(style.digits);
      const d = read(value);
      if (!d) return none(value);
      const { d: r, body } = plain(d, style.digits, style.fixed ? (style.digits ?? d.scale) : 0, style);
      return join([...sign(r, style), ...body]);
    },
    money(value, style = {}) {
      checkDigits(style.digits);
      const currency = currencyOf(style);
      const own = digitsOf(currency);
      const d = read(value);
      if (!d) return none(value);
      const digits = style.digits ?? own;
      const min = style.fixed === undefined ? Math.min(own, digits) : style.fixed ? digits : 0;
      const { d: r, body } = plain(d, digits, min, style);
      return join([...sign(r, style), ...around(currency, yenOf(style), body)]);
    },
    percent(ratio, style = {}) {
      checkDigits(style.digits);
      const d = read(ratio);
      if (!d) return none(ratio);
      const digits = style.digits ?? 1;
      const hundred = { ...d, digits: d.digits * 100n };
      const { d: r, body } = plain(hundred, digits, style.fixed ? digits : 0, style);
      return `${join([...sign(r, style), ...body])}%`;
    },
    large(value, style) {
      return join(largeParts(value, style)) || none(value);
    },
    largeMoney(value, style) {
      return join(largeMoneyParts(value, style)) || none(value);
    },
    largeParts,
    largeMoneyParts,
  };
}
