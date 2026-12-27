import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { dates, formatDuration } from '../src/date.js';

const NOW = '2026-12-24T09:05:30+09:00';
const at = (now: string, more: object = {}) => dates({ timeZone: 'Asia/Tokyo', now: () => new Date(now), ...more });
const d = at(NOW);

test('date: weekday, no leading zeros, and the year only when it is another one', () => {
  assert.equal(d.date('2026-12-24'), '12/24(木)');
  assert.equal(d.date('2026-01-08'), '1/8(木)');
  assert.equal(d.date('2027-01-05'), '2027/1/5(火)');
  assert.equal(d.date('2026-12-24', { year: 'always' }), '2026/12/24(木)');
  assert.equal(d.date('2027-01-05', { year: 'never', weekday: 'plain' }), '1/5 火');
  assert.equal(at(NOW, { weekday: 'none', year: 'always' }).date('2026-12-24'), '2026/12/24');
  assert.deepEqual(['2025-12-24', '2026-12-24'].map((v) => d.date(v, { year: 2025 })), ['12/24(水)', '2026/12/24(木)']);
  assert.equal(d.range('2025-12-28', '2026-01-05', { year: 2025 }), '12/28(日)〜2026/1/5(月)');
  // This year is the zone's, not UTC's.
  assert.equal(at('2026-12-31T15:00:00Z').date('2027-01-05'), '1/5(火)');
});

test('date and time: moments move to the zone, calendar dates never move', () => {
  assert.equal(d.dateTime('2026-12-23T15:00:00Z'), '12/24(木) 00:00');
  assert.equal(d.dateTime('2026-12-24T09:05'), '12/24(木) 09:05');
  assert.equal(d.dateTime('2026-12-24 09:05:07', { seconds: true }), '12/24(木) 09:05:07');
  assert.equal(d.dateTime('2026-12-24'), '12/24(木)');
  assert.equal(d.dateTime('2026-12-24T00:05+0900'), '12/24(木) 00:05');
  assert.equal(d.dateTime('2026-12-24 00:05:00+00'), '12/24(木) 09:05');
  assert.equal(d.time(Date.parse(NOW)), '09:05');
  assert.equal(d.time('2026-12-24'), '');
  assert.equal(dates({ timeZone: 'America/New_York', now: () => new Date(NOW) }).dateTime(NOW), '12/23(水) 19:05');
});

test('empty and unreadable values: nothing, or what the caller chose', () => {
  const bad = [null, undefined, '', ' ', 'x', '2026-02-31', '2026-02-31T00:00Z', '2026-13-01', '2026-12-24T25:00', '2026-12-24T24:00', '2026-12-24T24:00Z', '2026-12-24T09:05+99:00', '12/24', 'Dec 24, 2026', NaN, Infinity, new Date(NaN), {}, true];
  for (const value of bad as string[]) {
    for (const f of [d.date, d.dateTime, d.time, d.brief, d.ago, d.daysAgo, d.key]) assert.equal(f(value), '', String(value));
    assert.equal(d.range(value, value), '');
  }
  const kept = at(NOW, { fallback: (v: unknown) => String(v ?? '-') });
  assert.equal(kept.date('不明'), '不明');
  assert.equal(kept.date(null), '-');
  assert.equal(kept.key('不明'), '');
});

test('brief: the time today, otherwise the date', () => {
  assert.equal(d.brief('2026-12-24T00:05:00+09:00'), '00:05');
  assert.equal(d.brief('2026-12-23T23:59:00+09:00'), '12/23(水)');
  assert.equal(d.brief('2025-05-30', { weekday: 'none' }), '2025/5/30');
  assert.equal(d.brief('2026-12-24'), '12/24(木)');
});

test('ago: by the clock', () => {
  const before = (ms: number) => d.ago(Date.parse(NOW) - ms);
  const M = 60_000;
  assert.deepEqual([0, 59_999, M, 59 * M, 60 * M, 23 * 60 * M, 24 * 60 * M, 7 * 24 * 60 * M - 1, 7 * 24 * 60 * M].map(before),
    ['たった今', 'たった今', '1分前', '59分前', '1時間前', '23時間前', '1日前', '6日前', '12/17(木)']);
  assert.deepEqual([-1, -3 * M, -120 * M].map(before), ['まもなく', '3分後', '2時間後']);
  assert.equal(d.ago('2026-12-24T09:00'), '5分前'); // a clock time without a zone is the zone's
  assert.equal(d.ago('2026-12-23'), '昨日');
  assert.equal(d.ago('2026-12-01'), '12/1(火)');
});

test('daysAgo: by the calendar', () => {
  const pairs: Array<[string, string]> = [
    ['2026-12-24', '今日'], ['2026-12-23T23:59:00+09:00', '昨日'], ['2026-12-25', '明日'], ['2026-12-21', '3日前'],
    ['2026-12-27', '3日後'], ['2026-11-25', '29日前'], ['2026-11-24', '1か月前'], ['2026-10-01', '2か月前'],
    ['2025-12-25', '11か月前'], ['2025-12-24', '1年前'], ['2029-01-01', '2年後'],
  ];
  for (const [value, text] of pairs) assert.equal(d.daysAgo(value), text, value);
});

test('range: the year once, one day once, open sides, ends that are not included', () => {
  assert.equal(d.range('2026-12-04', '2026-12-10'), '12/4(金)〜12/10(木)');
  assert.equal(d.range('2026-12-04', '2026-12-10', { weekday: 'none', year: 'always' }), '2026/12/4〜12/10');
  assert.equal(d.range('2026-12-28', '2027-01-05'), '12/28(月)〜2027/1/5(火)');
  assert.equal(d.range('2025-12-28', '2026-01-05'), '2025/12/28(日)〜2026/1/5(月)');
  assert.equal(d.range('2025-12-28', '2026-01-05', { year: 'never' }), '12/28(日)〜1/5(月)');
  assert.equal(d.range('2026-12-04', '2026-12-04'), '12/4(金)');
  assert.equal(d.range('2026-12-04', '2026-12-05', { endExclusive: true }), '12/4(金)');
  assert.equal(d.range('2026-12-04T00:00+09:00', '2026-12-06T00:00+09:00', { endExclusive: true }), '12/4(金)〜12/5(土)');
  assert.equal(d.range('2026-12-04', '2026-12-04', { endExclusive: true }), '12/4(金)');
  assert.equal(d.range('2026-12-04', null), '12/4(金)〜');
  assert.equal(d.range('', '2026-12-10'), '〜12/10(木)');
  assert.equal(d.range('2026-12-04', '2026-02-31'), ''); // unreadable is not open
  assert.equal(d.range('x', '2026-12-10'), '');
  assert.equal(at(NOW, { fallback: (v: unknown) => `?${v}` }).range('2026-12-04', 'x'), '?x');
  assert.equal(d.range('2026-12-04', '2026-12-05', { time: true, endExclusive: true }), '12/4(金)');
  assert.equal(d.range('2026-12-24', '2026-12-24T10:30', { time: true }), '12/24(木)〜10:30');
  assert.equal(d.range('2026-12-24T09:00', '2026-12-24', { time: true }), '12/24(木) 09:00');
  const santiago = dates({ timeZone: 'America/Santiago', now: () => new Date(NOW) }); // 2026-09-06 begins at 01:00
  assert.equal(santiago.range('2026-09-05T04:00:00Z', '2026-09-06T04:00:00Z', { endExclusive: true }), '9/5(土)');
  assert.equal(d.range('2026-12-24T09:00', '2026-12-24T10:30', { time: true }), '12/24(木) 09:00〜10:30');
  assert.equal(d.range('2026-12-24T22:00', '2026-12-25T01:00', { time: true }), '12/24(木) 22:00〜12/25(金) 01:00');
});

test('key and today: the calendar date in the zone', () => {
  assert.equal(d.key('2026-12-23T15:00:00Z'), '2026-12-24');
  assert.equal(d.dateTimeKey('2026-12-23T15:05:59Z'), '2026-12-24T00:05');
  assert.equal(d.dateTimeKey('2026-12-24T09:05'), '2026-12-24T09:05');
  assert.equal(at(NOW, { fallback: () => '-' }).dateTimeKey('2026-12-24') + d.dateTimeKey(null), '');
  assert.equal(at('2026-12-23T15:00:00Z').today(), '2026-12-24');
  assert.equal(at('2026-12-23T14:59:59Z').today(), '2026-12-23');
});

test('text without a zone across a clock change', () => {
  const ny = dates({ timeZone: 'America/New_York', now: () => new Date('2026-03-08T08:00:00Z') }); // 04:00, an hour after the change
  assert.equal(ny.ago('2026-03-08T03:30'), '30分前');
  assert.equal(ny.ago('2026-03-08T01:30'), '1時間前');
});

test('the zone must be named, and must exist', () => {
  assert.throws(() => dates({ timeZone: 'Nowhere/Land' }), RangeError);
  assert.throws(() => dates({} as never), RangeError);
});

test('the machine\'s own zone changes nothing', () => {
  const code = `import { dates } from './src/date.ts';
    const d = dates({ timeZone: 'Asia/Tokyo', now: () => new Date('${NOW}') });
    console.log([d.dateTime('${NOW}'), d.dateTime('2026-12-24T09:05'), d.date('2027-01-01'), d.ago('2026-12-24T08:05'), d.daysAgo('2026-12-23'), d.today()].join());`;
  for (const TZ of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], { env: { ...process.env, TZ }, encoding: 'utf8' });
    assert.equal(r.stdout.trim(), '12/24(木) 09:05,12/24(木) 09:05,2027/1/1(金),1時間前,昨日,2026-12-24', TZ + r.stderr);
  }
});

test('formatDuration', () => {
  const M = 60_000;
  assert.deepEqual([0, 45 * M, 60 * M, 90 * M, 1500 * M, -30 * M].map((ms) => formatDuration(ms)), ['0分', '45分', '1時間', '1時間30分', '25時間', '-30分']);
  assert.deepEqual([5 * M, 90 * M, 59.6 * M].map((ms) => formatDuration(ms, { as: 'clock' })), ['0:05', '1:30', '1:00']);
  assert.equal(formatDuration(NaN) + formatDuration(null), '');
});

test('English: the name of the month, the year last, and a dash with room around it', () => {
  const en = at(NOW, { language: 'en' });
  assert.equal(en.date('2026-12-24'), 'Thu, Dec 24');
  assert.equal(en.date('2027-01-05'), 'Tue, Jan 5, 2027');
  assert.deepEqual([en.date('2027-05-01', { weekday: 'plain' }), en.date('2026-05-01', { weekday: 'none' })], ['Sat May 1, 2027', 'May 1']);
  assert.equal(en.dateTime('2026-12-24T00:05:07Z', { seconds: true }), 'Thu, Dec 24, 09:05:07');
  assert.deepEqual([en.brief('2026-12-24T08:00'), en.brief('2026-12-23T08:00')], ['08:00', 'Wed, Dec 23']);
  const ago = (ms: number) => en.ago(Date.parse(NOW) + ms);
  assert.deepEqual([0, -60_000, -7_200_000, -86_400_000 * 3, 30_000, 60_000, 10_800_000, -86_400_000 * 8].map(ago),
    ['just now', '1 minute ago', '2 hours ago', '3 days ago', 'in a moment', 'in 1 minute', 'in 3 hours', 'Wed, Dec 16']);
  assert.deepEqual(['2026-12-24', '2026-12-23', '2026-12-25', '2026-12-20', '2026-12-31', '2026-11-20', '2025-10-01'].map((v) => en.daysAgo(v)),
    ['today', 'yesterday', 'tomorrow', '4 days ago', 'in 7 days', '1 month ago', '1 year ago']);
  assert.equal(en.range('2026-12-04', '2026-12-10'), 'Fri, Dec 4 – Thu, Dec 10');
  assert.equal(en.range('2025-12-04', '2025-12-10', { weekday: 'none' }), 'Dec 4 – Dec 10, 2025');
  assert.equal(en.range('2026-12-28', '2027-01-05', { weekday: 'none' }), 'Dec 28, 2026 – Jan 5, 2027');
  assert.equal(en.range('2026-12-28', '2027-01-05', { weekday: 'none', year: 'never' }), 'Dec 28 – Jan 5');
  assert.equal(en.range('2026-12-24T09:00', '2026-12-24T10:30', { time: true }), 'Thu, Dec 24, 09:00 – 10:30');
  assert.deepEqual([en.range('2026-12-04', null), en.range('', '2026-12-10'), en.range('', '')], ['Fri, Dec 4 –', '– Thu, Dec 10', '']);
  assert.equal(en.key('2026-12-24'), '2026-12-24');
  assert.deepEqual([0, 45, 60, 90, -90].map((m) => formatDuration(m * 60_000, { language: 'en' })), ['0m', '45m', '1h', '1h 30m', '-1h 30m']);
});

test('Korean: the shape of Japanese, in its own words', () => {
  const ko = at(NOW, { language: 'ko' });
  assert.equal(ko.dateTime('2026-12-24T09:05'), '12/24(목) 09:05');
  assert.equal(ko.date('2027-01-05'), '2027/1/5(화)');
  assert.equal(ko.range('2025-12-04', '2025-12-10'), '2025/12/4(목)~12/10(수)');
  assert.equal(ko.range('2026-12-04', ''), '12/4(금)~');
  assert.deepEqual([ko.ago(Date.parse(NOW) - 180_000), ko.ago(Date.parse(NOW) + 7_200_000), ko.daysAgo('2026-12-23'), ko.daysAgo('2026-09-24')],
    ['3분 전', '2시간 후', '어제', '3개월 전']);
  assert.deepEqual([90, 120].map((m) => formatDuration(m * 60_000, { language: 'ko' })), ['1시간 30분', '2시간']);
});

test('a language that is not there is an error, not Japanese', () => {
  for (const language of ['fr', 'toString', '']) assert.throws(() => at(NOW, { language }), RangeError);
  assert.equal(at(NOW, { language: undefined }).date('2026-12-24'), '12/24(木)');
});
