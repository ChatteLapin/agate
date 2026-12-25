import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMatches, foldForSearch, searchVariants } from '../src/match.js';

const marked = (text: string, query: string) => findMatches(text, query).map((r) => text.slice(r.start, r.end));

test('foldForSearch: width, kana, case and spaces are folded', () => {
  assert.equal(foldForSearch('ＡＢＣ　ｶﾀｶﾅ'), 'abc かたかな');
  assert.equal(foldForSearch('  Tokyo\t\n  タワー  '), 'tokyo たわー');
  assert.equal(foldForSearch('ｶﾞｷﾞ'), 'がぎ');
  assert.equal(foldForSearch('か\u3099'), 'が');
  assert.equal(foldForSearch('㌔'), 'きろ');
  assert.equal(foldForSearch(''), '');
  assert.equal(foldForSearch(' \u3000 '), '');
});

test('foldForSearch: kanji and the long vowel mark stay', () => {
  assert.equal(foldForSearch('東京ー'), '東京ー');
  assert.equal(foldForSearch('ヴァ'), 'ゔぁ');
});

test('searchVariants: as typed, in hiragana and in katakana, without duplicates', () => {
  assert.deepEqual(searchVariants('ｶﾀｶﾅ'), ['カタカナ', 'かたかな']);
  assert.deepEqual(searchVariants('ひらがな'), ['ひらがな', 'ヒラガナ']);
  assert.deepEqual(searchVariants('ABC'), ['ABC']);
  assert.deepEqual(searchVariants(' 東京　タワー '), ['東京 タワー', '東京 たわー']);
  assert.deepEqual(searchVariants('  '), []);
});

test('findMatches: ranges are in the original text', () => {
  assert.deepEqual(marked('ｶﾞｲﾄﾞとガイド', 'がいど'), ['ｶﾞｲﾄﾞ', 'ガイド']);
  assert.deepEqual(findMatches('xｶﾞy', 'が'), [{ start: 1, end: 3 }]);
  assert.deepEqual(marked('Office ｵﾌｨｽ', 'ＯＦＦＩＣＥ'), ['Office']);
  assert.deepEqual(marked('東京　　タワー', 'きょう'), []);
  assert.deepEqual(marked('東京　　タワー', '東京 たわ'), ['東京　　タワ']);
});

test('findMatches: case folding holds for a word-final sigma, and folded text finds itself', () => {
  assert.deepEqual(marked('ΟΔΟΣ', 'οδος'), ['ΟΔΟΣ']);
  assert.deepEqual(marked('οδος', 'ΟΔΟΣ'), ['οδος']);
  for (const t of ['J\u030C', 'İstanbul', 'ｶﾞｲﾄﾞ㌔ﬁ']) assert.equal(findMatches(t, foldForSearch(t)).length, 1, t);
});

test('findMatches: never splits a character', () => {
  assert.deepEqual(marked('10㌔先', 'き'), ['㌔']);
  assert.deepEqual(marked('ﬁle', 'i'), ['ﬁ']);
  assert.deepEqual(marked('cafe\u0301 café', 'café'), ['cafe\u0301', 'café']);
  assert.deepEqual(marked('a👍🏽b', '👍'), ['👍🏽']); // the modifier comes along
  assert.deepEqual(marked('a👍🏽b', '👍🏽'), ['👍🏽']);
});

test('findMatches: in order, without overlaps; empty query gives nothing', () => {
  assert.deepEqual(findMatches('aaaa', 'aa'), [{ start: 0, end: 2 }, { start: 2, end: 4 }]);
  assert.deepEqual(findMatches('ⅫⅫ', 'i'), [{ start: 0, end: 1 }, { start: 1, end: 2 }]);
  assert.deepEqual(findMatches('abc', ''), []);
  assert.deepEqual(findMatches('abc', '　'), []);
  assert.deepEqual(findMatches('', 'a'), []);
});

test('findMatches: long texts with many spaces take no longer than their length', () => {
  const started = performance.now();
  assert.equal(findMatches('あ い '.repeat(50_000), 'い').length, 50_000);
  assert.ok(performance.now() - started < 3_000);
});
