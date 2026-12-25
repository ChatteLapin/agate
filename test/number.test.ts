import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numbers, type NumberValue } from '../src/number.js';

const n = numbers();

test('number: commas, and every digit there is', () => {
  assert.equal(n.number(1234.5), '1,234.5');
  assert.equal(n.number(123), '123');
  assert.equal(n.number(-1234567), '-1,234,567');
  assert.equal(n.number(1234567, { group: false }), '1234567');
  // A database column with three decimals.
  assert.equal(n.number('200.000'), '200');
  assert.equal(n.number('200.500'), '200.5');
  assert.equal(n.number('200.000', { fixed: true }), '200.000');
  // Longer than a number can hold.
  assert.equal(n.number('12345678901234567890.123'), '12,345,678,901,234,567,890.123');
  assert.equal(n.number(12345678901234567890n), '12,345,678,901,234,567,890');
  assert.equal(n.number(1e21), '1,000,000,000,000,000,000,000');
  assert.equal(n.number(1.5e-7), '0.00000015');
});

test('rounding goes by the digits as written, a half away from zero', () => {
  assert.equal(n.number(1.005, { digits: 2 }), '1.01');
  assert.equal(n.number(-1.005, { digits: 2 }), '-1.01');
  assert.equal(n.number(2.5, { digits: 0 }), '3');
  assert.equal(n.number(0.05, { digits: 1 }), '0.1');
  assert.equal(n.number(0.04, { digits: 1 }), '0');
  assert.equal(n.number(999.95, { digits: 1 }), '1,000');
  assert.equal(n.number(1.5, { digits: 2, fixed: true }), '1.50');
  assert.throws(() => n.number(1, { digits: -1 }), RangeError);
});

test('signs: none on what rounds to zero', () => {
  assert.equal(n.number(-0.4, { digits: 0 }), '0');
  assert.equal(n.number(-0), '0');
  assert.equal(n.number(0, { plus: true }), '0');
  assert.equal(n.number(12, { plus: true }), '+12');
  assert.equal(n.number(-1234, { minus: '▲' }), '▲1,234');
  assert.equal(numbers({ minus: '△' }).money(-1234), '△¥1,234');
});

test('money: the digits of the currency', () => {
  assert.equal(n.money(1234), '¥1,234');
  assert.equal(n.money('1234.50'), '¥1,235');
  assert.equal(n.money(-1234), '-¥1,234');
  assert.equal(n.money(1234, { yen: '円' }), '1,234円');
  assert.equal(n.money(-1234, { yen: '円', minus: '▲' }), '▲1,234円');
  // A unit price below one yen.
  assert.equal(n.money(12.5, { digits: 2 }), '¥12.5');
  assert.equal(n.money(3470, { currency: 'EUR' }), '€3,470.00');
  assert.equal(n.money(3470, { currency: 'eur', fixed: false }), '€3,470');
  assert.equal(n.money(3470.4, { currency: 'USD', digits: 0 }), '$3,470');
  assert.equal(n.money(1.2345, { currency: 'USD', digits: 4 }), '$1.2345');
  assert.equal(n.money(1.5, { currency: 'USD', digits: 4 }), '$1.50');
  // Not ¥: that would read as yen.
  assert.equal(n.money(88, { currency: 'CNY' }), 'CNY 88.00');
  assert.equal(n.money(5, { currency: 'EUR', yen: '円' }), '€5.00');
  assert.equal(numbers({ currency: 'USD' }).money(5), '$5.00');
  assert.throws(() => n.money(1, { currency: 'yen!' }), RangeError);
});

test('percent takes a ratio', () => {
  assert.equal(n.percent(0.123), '12.3%');
  assert.equal(n.percent(1), '100%');
  assert.equal(n.percent(0.07), '7%');
  assert.equal(n.percent(0.5, { fixed: true }), '50.0%');
  assert.equal(n.percent(0.12345, { digits: 2 }), '12.35%');
  assert.equal(n.percent(-0.031, { minus: '▲' }), '▲3.1%');
});

test('large: two units, rounded to the last one', () => {
  assert.equal(n.large(227_000_000), '2億2700万');
  assert.equal(n.large(37_000_000), '3700万');
  assert.equal(n.large(12_345), '1万2345');
  assert.equal(n.large(850), '850');
  assert.equal(n.large(0), '0');
  assert.equal(n.large(100_050_000), '1億5万');
  assert.equal(n.large(200_000_000), '2億');
  assert.equal(n.large(1_234_567_890_123), '1兆2346億');
  assert.equal(n.large('12345678901234567890'), '1234京5679兆');
  assert.equal(n.large(227_000_000, { group: true }), '2億2,700万');
  assert.equal(n.large(-227_000_000, { minus: '▲' }), '▲2億2700万');
});

test('large: rounding up moves on to the next unit', () => {
  assert.equal(n.large(199_999_999), '2億');
  assert.equal(n.large(99_999_999, { units: 1 }), '1億');
  assert.equal(n.large(99_999_999), '9999万9999');
  assert.equal(n.large(9_999.6), '1万');
  assert.equal(n.large(999_999_999_999), '1兆');
});

test('large: nothing below the smallest unit asked for', () => {
  const man = (v: number | string, more = {}) => n.large(v, { smallest: '万', ...more });
  assert.equal(man(12_345), '1万');
  assert.equal(man(15_000), '2万');
  assert.equal(man(227_004_999), '2億2700万');
  assert.equal(man(99_995_000), '1億');
  assert.equal(man(1_234_567_890_123), '1兆2346億');
  assert.equal(man(12_345, { digits: 1 }), '1.2万');
  assert.equal(man(-14_999), '-1万');
  // Not reached: its own units.
  assert.equal(man(9_999), '9999');
  assert.equal(man(0), '0');
  assert.equal(man('9999.6'), '1万');
  assert.equal(n.largeMoney(6_000, { smallest: '万' }), '¥6,000');
  assert.equal(n.large(37_005_000, { smallest: '億' }), '3700万5000');
  assert.equal(n.large(1_250_000_000, { smallest: '億' }), '13億');
  assert.equal(n.large(999_950_000_000, { smallest: '億' }), '1兆');
  assert.throws(() => n.large(null, { smallest: '千' as '万' }), RangeError);
});

test('large: one unit with a digit after the point', () => {
  assert.equal(n.large(227_000_000, { units: 1 }), '2.3億');
  assert.equal(n.large(200_000_000, { units: 1 }), '2億');
  assert.equal(n.large(200_000_000, { units: 1, fixed: true }), '2.0億');
  assert.equal(n.large(15_000, { units: 1 }), '1.5万');
  assert.equal(n.large(227_000_000, { units: 1, digits: 0 }), '2億');
  assert.equal(n.large(850, { units: 1 }), '850');
});

test('large money, whole and in pieces', () => {
  assert.equal(n.largeMoney(227_000_000), '¥2億2700万');
  assert.equal(n.largeMoney(-227_000_000, { yen: '円' }), '-2億2700万円');
  assert.equal(n.largeMoney(1_500_000, { currency: 'USD', units: 1 }), '$150万');
  assert.equal(n.largeMoney(850.25, { currency: 'USD' }), '$850.25');
  assert.deepEqual(n.largeMoneyParts(-227_000_000, { units: 1 }), [
    { type: 'sign', text: '-' },
    { type: 'currency', text: '¥' },
    { type: 'number', text: '2.3' },
    { type: 'unit', text: '億' },
  ]);
  assert.deepEqual(n.largeParts(null), []);
});

test('empty and unreadable values: nothing, or what the fallback says, never NaN', () => {
  const odd: NumberValue[] = [null, undefined, '', '  ', 'abc', '1,234', '12abc', '0x10', '.', NaN, Infinity, '1e9999'];
  const dash = numbers({ fallback: (v) => (v === null || v === undefined || v === '' ? '—' : String(v)) });
  for (const v of odd) {
    for (const f of ['number', 'money', 'percent', 'large', 'largeMoney'] as const) assert.equal(n[f](v), '', `${f} ${String(v)}`);
  }
  assert.equal(dash.money(null), '—');
  // Text a server sends in place of a hidden amount stays as it is.
  assert.equal(dash.money('■■■'), '■■■');
  assert.equal(dash.money(0), '¥0');
});

test('edges: carrying, signs in text, very large and very long numbers', () => {
  assert.equal(n.percent(0.99995), '100%');
  assert.equal(n.money(0.5), '¥1');
  assert.equal(n.money(999.995, { currency: 'USD' }), '$1,000.00');
  assert.equal(n.large(-99_999_999, { units: 1 }), '-1億');
  assert.equal(n.number('-0.00'), '0');
  assert.equal(n.number('+1.5E2'), '150');
  assert.equal(n.number('.5'), '0.5');
  assert.equal(n.number('-.050'), '-0.05');
  assert.equal(n.large(1e24), '100000000京');
  assert.equal(n.number('1'.repeat(200_001), { digits: 0 }), '1'.repeat(3) + ',111'.repeat(66_666));
  const started = performance.now();
  assert.equal(n.number(`0.${'0'.repeat(200_000)}10`), `0.${'0'.repeat(200_000)}1`);
  assert.ok(performance.now() - started < 2_000);
});

test('large: styles together', () => {
  assert.equal(n.large(227_000_000, { digits: 1, fixed: true }), '2億2700.0万');
  assert.equal(n.large(1_234_567, { units: 1, plus: true }), '+123.5万');
  // Below 1万 it is money as usual.
  assert.equal(n.largeMoney(850.5, { currency: 'USD' }), n.money(850.5, { currency: 'USD' }));
  assert.equal(n.largeMoney(1234), '¥1,234');
  assert.equal(n.largeMoney(1234, { group: false }), '¥1234');
  assert.equal(n.largeMoney(850.5, { currency: 'USD', fixed: false }), '$850.5');
  assert.equal(n.largeMoney(9_999.999, { currency: 'USD' }), '$1万');
  // A wrong setting is told at once, also while there is no value yet.
  assert.throws(() => n.large(null, { digits: -1 }), RangeError);
  assert.throws(() => n.largeMoney(null, { units: 3 as 2 }), RangeError);
});
