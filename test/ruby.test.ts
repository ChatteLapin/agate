import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rubyHtml, rubyRuns, rubyText, type RubyRun } from '../src/ruby.js';
import { verticalHtml } from '../src/vertical.js';

const BRACES = /\{([^{}|]+)\|([^{}]+)\}/;
/** One for each character: {漢字|かん|じ}. */
const each = (text: string): RubyRun[] => rubyRuns(text, BRACES).map((run) => (
  typeof run.ruby === 'string' && run.ruby.includes('|') ? { ...run, ruby: run.ruby.split('|') } : run));

test('runs: with and without a reading, in order', () => {
  assert.deepEqual(rubyRuns('古い{活字|かつじ}を{組|く}む', BRACES), [
    { text: '古い', ruby: null }, { text: '活字', ruby: 'かつじ' }, { text: 'を', ruby: null }, { text: '組', ruby: 'く' }, { text: 'む', ruby: null },
  ]);
  assert.deepEqual(rubyRuns('', BRACES), []);
  assert.deepEqual(rubyRuns('なし', /(な)(x)/g), [{ text: 'なし', ruby: null }]);
});

test('runs: a pattern with more than one way of marking', () => {
  // A bar where the text starts, or the kanji right before the reading.
  const pattern = /｜([^《》]+)《([^《》]+)》|((?:[\p{Script=Han}々〆ヶ]\p{Variation_Selector}*)+)《([^《》]+)》/u;
  assert.deepEqual(rubyRuns('｜お茶《おちゃ》と佐々木《ささき》', pattern), [
    { text: 'お茶', ruby: 'おちゃ' }, { text: 'と', ruby: null }, { text: '佐々木', ruby: 'ささき' },
  ]);
  for (const name of ['葛\u{E0100}城', '三ヶ日']) assert.deepEqual(rubyRuns(`${name}《x》`, pattern), [{ text: name, ruby: 'x' }]);
});

test('runs: marks without a text or a reading', () => {
  const loose = /\{([^|}]*)\|([^}]*)\}/;
  assert.deepEqual(rubyRuns('あ{字|}い{字| }', loose), [{ text: 'あ字い字', ruby: null }]);
  assert.deepEqual(rubyRuns('あ{|じ}い', loose), [{ text: 'あ{|じ}い', ruby: null }]);
  assert.deepEqual(rubyRuns('漢字', /漢/), [{ text: '漢字', ruby: null }]);
  assert.deepEqual(rubyRuns('ab', /(?:)/), [{ text: 'ab', ruby: null }]);
  // A text from outside the match would be there twice.
  assert.equal(rubyText('漢字《かんじ》', /(?<=([\p{Script=Han}]+))《([^》]+)》/u), '漢字《かんじ》');
  // The same from a function.
  assert.deepEqual(rubyRuns('', () => [{ text: '字', ruby: ' ' }, { text: '組', ruby: ['', ' '] }]), [{ text: '字', ruby: null }, { text: '組', ruby: null }]);
});

test('runs: the flags of the pattern count', () => {
  assert.deepEqual(rubyRuns('A(x)', /([a-z])\((x)\)/i), [{ text: 'A', ruby: 'x' }]);
});

test('text: without the marks and the readings', () => {
  assert.equal(rubyText('古い{活字|かつ|じ}を{組|く}む', each), '古い活字を組む');
  assert.equal(rubyText('{a|b', BRACES), '{a|b');
});

test('html: escaped, with brackets for where ruby is not supported', () => {
  assert.equal(rubyHtml('{活字|かつじ}<b>', BRACES), '<ruby class="agate-ruby">活字<rp>（</rp><rt>かつじ</rt><rp>）</rp></ruby>&lt;b&gt;');
  assert.equal(rubyHtml('{<i>|"&}', BRACES), '<ruby class="agate-ruby">&lt;i&gt;<rp>（</rp><rt>&quot;&amp;</rt><rp>）</rp></ruby>');
});

test('html: one reading for each character', () => {
  const inside = (text: string) => rubyHtml(text, each).replace(/<rp>.<\/rp>/g, '').replace(/^<ruby class="agate-ruby">|<\/ruby>$/g, '');
  assert.equal(inside('{活字|かつ|じ}'), '活<rt>かつ</rt>字<rt>じ</rt>');
  // A character without one, and a variant that is written with a selector.
  assert.equal(inside('{買い物|か||もの}'), '買<rt>か</rt>い<rt></rt>物<rt>もの</rt>');
  assert.equal(inside('{葛\u{E0100}城|かつら|ぎ}'), '葛\u{E0100}<rt>かつら</rt>城<rt>ぎ</rt>');
  assert.equal(inside('{𠮟責|しっ|せき}'), '𠮟<rt>しっ</rt>責<rt>せき</rt>');
  // Half-width kana with its mark is one, and nothing of the text is lost when it starts with a mark.
  assert.equal(inside('{ﾊﾞﾗ|ば|ら}'), 'ﾊﾞ<rt>ば</rt>ﾗ<rt>ら</rt>');
  assert.ok(rubyHtml('', () => [{ text: '\u3099か', ruby: ['a'] }]).includes('\u3099か'));
  // No empty brackets where there is no reading.
  assert.equal(rubyHtml('{買い|か| }', each), '<ruby class="agate-ruby">買<rp>（</rp><rt>か</rt><rp>）</rp>い<rt></rt></ruby>');
  // Not one each: the reading of the whole.
  assert.equal(inside('{今日中|きょう|じゅう}'), '今日中<rt>きょうじゅう</rt>');
});

test('html: the text can be set by another part', () => {
  const html = rubyHtml('24日の{A4判|えーよんばん}', BRACES, { html: verticalHtml });
  assert.equal(html, `${verticalHtml('24日の')}<ruby class="agate-ruby">${verticalHtml('A4判')}<rp>（</rp><rt>えーよんばん</rt><rp>）</rp></ruby>`);
});
