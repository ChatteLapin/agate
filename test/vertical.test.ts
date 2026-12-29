import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verticalHtml, verticalLength, verticalRuns } from '../src/vertical.js';

// Upright is shown as <JR>, combined as {24}, room beside a bracket as _
const show = (text: string) => verticalRuns(text).map((r) => ({ plain: r.text, upright: `<${r.text}>`, combine: `{${r.text}}`, open: `_${r.text}`, close: `${r.text}_` })[r.kind]).join('');

test('short capitals and single digits stand, two digits share a cell', () => {
  assert.deepEqual(verticalRuns('JR架空24時間'), [
    { text: 'JR', kind: 'upright' }, { text: '架空', kind: 'plain' }, { text: '24', kind: 'combine' }, { text: '時間', kind: 'plain' },
  ]);
  for (const [text, want] of [
    ['ATM・NHK', '<ATM>・<NHK>'], ['第3回', '第<3>回'], ['12月5日', '{12}月<5>日'], ['24℃', '{24}℃'],
    ['A4の紙', '<A4>の紙'], ['2LDK', '<2LDK>'], ['ABC 受付', '<ABC> 受付'], ['案内(24)', '案内_({24})'], ['「JR」ー、', '「<JR>」ー、'], ["'JR'", "'<JR>'"],
  ] as const) assert.equal(show(text), want);
});

test('a capital of any alphabet and a currency sign stand when they are alone', () => {
  for (const [text, want] of [
    ['É席', '<É>席'], ['E\u0301席', '<E\u0301>席'], ['e\u0301席', 'e\u0301席'], ['Ω端子', '<Ω>端子'], ['二十 €', '二十 <€>'], ['五₩', '五<₩>'], ['$建て', '<$>建て'], ['(¥)の列', '(<¥>)_の列'],
    ['é席', 'é席'], ['€20', '€20'], ['₩5', '₩5'], ['5 €', '5 €'], ['Ab€', 'Ab€'],
  ] as const) assert.equal(show(text), want);
});

test('half-width brackets in Japanese text get room, but only where a gap belongs', () => {
  for (const [text, want] of [
    ['架空(案内)の店', '架空_(案内)_の店'], ['架空[案内]店', '架空_[案内]_店'], ['(案内)', '(案内)'], ['(案内)店', '(案内)_店'],
    ['店(JR)(架空)', '店_(<JR>)_(架空)'], ['店((案内))店', '店_((案内))_店'], ['「店(案内)」、', '「店_(案内)」、'], ['店 (案内) 店', '店 (案内) 店'],
    ['ABC Store(架空)', 'ABC Store_(架空)'], ['f(x)', 'f(x)'], ['f(x)\nnext', 'f(x)\nnext'], ['a(b\nc)', 'a(b\nc)'], ['say(x)…', 'say(x)…'], ['Store (24) Abc', 'Store ({24}) Abc'], ['店(案内', '店(案内'], ['店(案]内)', '店_(案]内)'], ['a)店', 'a)店'],
  ] as const) assert.equal(show(text), want);
});

test('exclamation and question marks stand after Japanese and after standing letters', () => {
  for (const [text, want] of [['架空!', '架空<!>'], ['架空!?', '架空{!?}'], ['架空!!!', '架空<!!!>'], ['JR!', '<JR><!>'], ['24?', '{24}<?>'], ['Hello!', 'Hello!'], ['100!', '100!']] as const)
    assert.equal(show(text), want);
});

test('everything else is left alone', () => {
  for (const text of ['ABC Store 24', 'JR EAST', 'ABCDE', 'iPhone', 'CAFÉ', 'ÉTAT', 'CAFE\u0301', '2026年', '100円', '100V', '12/20', '10:30', '1,000', '24.5', '24%', '¥24', '-5', 'Q&A', "DON'T", 'DON’T', 'No.5', 'ＪＲ２４'])
    assert.deepEqual(verticalRuns(text), [{ text, kind: 'plain' }]);
  assert.deepEqual(verticalRuns(''), []);
});

test('HTML: escaped once, nothing added between the runs', () => {
  assert.equal(verticalHtml('JR<b>&"24"\'店(案)店'), '<span class="agate-upright">JR</span>&lt;b&gt;&amp;&quot;<span class="agate-combine">24</span>&quot;&#39;店<span class="agate-open">(</span>案<span class="agate-close">)</span>店');
  assert.equal(verticalHtml(''), '');
});

test('length: a cell per standing letter, one for two digits, less on the side', () => {
  for (const [text, want] of [['', 0], ['JR架空24時間', 7], ['店(案内)店', 5.8], ['(案内)', 2.8], ['2026年', 3.4], ['ab c', 2.1], ['ｶﾞ', 1], ['が👨‍👩‍👧葛󠄀', 3]] as const) assert.equal(verticalLength(text), want, text);
});

test('a long text is cut in reasonable time', () => {
  const t = performance.now();
  for (const part of ['(', '(店', ')', '!', 'A!', "'"]) verticalRuns(part.repeat(100_000));
  verticalRuns('A '.repeat(100_000) + '\u3000' + ' '.repeat(100_000));
  assert.ok(performance.now() - t < 1000);
});

test('keycap emoji stay whole', () => {
  for (const [text, want] of [['第1\uFE0F\u20E3', '第1\uFE0F\u20E3'], ['1\u20E3と2', '1\u20E3と<2>'], ['番号12\uFE0F\u20E3', '番号<1>2\uFE0F\u20E3']] as const) assert.equal(show(text), want);
});

test('a mark after a closing bracket or quote lies when the Latin text before it lies', () => {
  for (const [text, want] of [
    ['Hello (world)!', 'Hello (world)!'], ['He said "no"!', 'He said "no"!'], ['Wait…!', 'Wait…!'], ['“Go”!', '“Go”!'],
    ['架空(案内)!', '架空_(案内)_<!>'], ['架空…!', '架空…<!>'], ['(JR)!', '(<JR>)<!>'], ['「ABC」!', '「<ABC>」<!>'], ['!', '<!>'],
  ] as const) assert.equal(show(text), want);
});
