import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, textWidth, toHalfWidth, truncate } from '../src/width.js';

test('toHalfWidth: letters, digits, symbols and the space', () => {
  assert.equal(toHalfWidth('ＡＢＣ　１２３！＠～'), 'ABC 123!@~');
});

test('toHalfWidth: katakana and Japanese marks', () => {
  assert.equal(toHalfWidth('カタカナ・ラベル。「テスト」、ー'), 'ｶﾀｶﾅ･ﾗﾍﾞﾙ｡｢ﾃｽﾄ｣､ｰ');
  assert.equal(toHalfWidth('ガパヴヷヺッャ'), 'ｶﾞﾊﾟｳﾞﾜﾞｦﾞｯｬ');
});

test('toHalfWidth: combining voicing marks are composed first', () => {
  assert.equal(toHalfWidth('カ\u3099'), 'ｶﾞ');
  assert.equal(toHalfWidth('ハ\u309A'), 'ﾊﾟ');
});

test('toHalfWidth: kanji, hiragana, half-width text and kana without a half-width form stay', () => {
  assert.equal(toHalfWidth('漢字ひらがなｶﾅabc'), '漢字ひらがなｶﾅabc');
  assert.equal(toHalfWidth('ヵヶヸヹヽ'), 'ヵヶヸヹヽ');
  assert.equal(toHalfWidth(''), '');
});

test('toHalfWidth: everything it does not narrow stays as it was written', () => {
  for (const text of ['\uFA19\uFA1A', 'e\u0301', 'あ\u3099', 'は\u309A']) assert.equal(toHalfWidth(text), text === 'は\u309A' ? 'ぱ' : text);
  assert.equal(toHalfWidth('ア\u3099'), 'ｱﾞ');
  for (const text of ['Ａ\u030C', 'あ\u3099', 'カ\u3099ア\u3099神']) assert.equal(toHalfWidth(toHalfWidth(text)), toHalfWidth(text));
});

test('textWidth: half width is 1, full width is 2', () => {
  assert.equal(textWidth(''), 0);
  assert.equal(textWidth('abc 123'), 7);
  assert.equal(textWidth('漢字かなカナ'), 12);
  assert.equal(textWidth('ＡＢＣ　'), 8);
  assert.equal(textWidth('한국어'), 6);
  assert.equal(textWidth('\u{20BB7}\u{2A700}'), 4);
});

test('textWidth: half-width kana, each voicing mark in a cell of its own', () => {
  assert.equal(textWidth('ｶﾀｶﾅ'), 4);
  assert.equal(textWidth('ｶﾞｲﾄﾞ'), 5);
  assert.equal(textWidth('ﾞ'), 1);
  assert.equal(textWidth('カ\u3099'), 2);
  assert.equal(textWidth('\u0E01\u0E33'), 2); // Thai: the vowel stands beside the letter
});

test('textWidth: marks, controls and joiners take no room', () => {
  assert.equal(textWidth('e\u0301'), 1);
  assert.equal(textWidth('\u0301'), 0);
  assert.equal(textWidth('a\u200Bb\r\n\u2028'), 2);
  assert.equal(textWidth('\u1112\u1161\u11AB'), 2); // Hangul written in parts
  assert.equal(textWidth('葛\u{E0100}'), 2); // a kanji with a variation selector
});

test('textWidth: an emoji is 2, however it is made', () => {
  for (const emoji of ['😀', '👍🏽', '✌🏽', '☝🏽', '👨‍👩‍👧', '🇯🇵', '1️⃣', '❤️', '❤️‍🔥', '🏳️‍🌈']) assert.equal(textWidth(emoji), 2, emoji);
  assert.equal(textWidth('❤'), 1);
  assert.equal(textWidth('1#*'), 3);
});

test('textWidth: ambiguous characters are 1, or 2 when asked', () => {
  assert.equal(textWidth('…①○→×α'), 6);
  assert.equal(textWidth('…①○→×α', { ambiguous: 'wide' }), 12);
  assert.equal(textWidth('aあｱe\u0301', { ambiguous: 'wide' }), 5);
});

test('truncate: text that fits stays as it is', () => {
  assert.equal(truncate('漢字', 4), '漢字');
  assert.equal(truncate('abc  ', 5), 'abc  ');
  assert.equal(truncate('', 3), '');
  assert.equal(truncate('長い文', Infinity), '長い文');
});

test('truncate: the ellipsis counts, and nothing gets wider than asked', () => {
  assert.equal(truncate('漢字かな', 7), '漢字か…');
  assert.equal(truncate('漢字かな', 6), '漢字…');
  assert.equal(truncate('漢字かな', 6, { ambiguous: 'wide' }), '漢字…');
  assert.equal(truncate('漢字かな', 7, { ambiguous: 'wide' }), '漢字…');
  assert.equal(truncate('漢字かな', 7, { ellipsis: '...' }), '漢字...');
  assert.equal(truncate('漢字かな', 5, { ellipsis: '' }), '漢字');
  assert.equal(truncate('hello world', 7), 'hello…');
  assert.equal(truncate('ab cd', 3, { ellipsis: '' }), 'ab ');
});

test('truncate: never splits a character', () => {
  assert.equal(truncate('ｶﾞｶﾞｶﾞ', 4), 'ｶﾞ…');
  assert.equal(truncate('👨‍👩‍👧👨‍👩‍👧', 3), '👨‍👩‍👧…');
  assert.equal(truncate('e\u0301e\u0301e\u0301', 2), 'e\u0301…');
});

test('truncate: places too small for the ellipsis, and widths that make no sense', () => {
  assert.equal(truncate('漢字', 1), '…');
  assert.equal(truncate('漢字', 1, { ambiguous: 'wide' }), '');
  assert.equal(truncate('abc', 2, { ellipsis: '...' }), 'ab');
  for (const max of [0, -1, NaN]) assert.equal(truncate('abc', max), '');
});

test('truncate: for any text and width, it fits and starts like the original', () => {
  const text = 'A4 漢字ｶﾞ👍🏽e\u0301①🇯🇵 かな…end';
  for (const ambiguous of ['narrow', 'wide'] as const) {
    for (let max = 0; max <= 40; max += 1) {
      const out = truncate(text, max, { ambiguous });
      assert.ok(textWidth(out, { ambiguous }) <= max, `${max}: ${out}`);
      assert.ok(out === text || text.startsWith(out.replace(/…$/, '')), `${max}: ${out}`);
    }
  }
});

test('clip: a limit in the unit asked for', () => {
  assert.equal(clip('漢字かな', 4), '漢字かな');
  assert.equal(clip('漢字かなカナ', 4), '漢字か…');
  assert.equal(clip('漢字かな', 9, { unit: 'byte' }), '漢字…');
  assert.equal(clip('漢字かな', 3, { ellipsis: '' }), '漢字か');
  assert.equal(clip('hello world', 7), 'hello…');
  assert.equal(clip('👍👍👍', 4), '👍…');
  assert.equal(clip('👍👍👍', 3, { unit: 'codepoint' }), '👍👍👍');
  assert.equal(clip('👨‍👩‍👧👨‍👩‍👧', 2, { unit: 'grapheme' }), '👨‍👩‍👧👨‍👩‍👧');
  assert.equal(clip('👨‍👩‍👧👨‍👩‍👧', 10), '👨‍👩‍👧…');
});

test('clip: small limits, limits that make no sense, and unknown units', () => {
  assert.equal(clip('👍👍', 1), '…');
  assert.equal(clip('漢字', 2, { unit: 'byte' }), '');
  assert.equal(clip('abc', 2, { ellipsis: '...' }), 'ab');
  assert.equal(clip('長い文', Infinity), '長い文');
  for (const max of [0, -1, NaN]) assert.equal(clip('abc', max), '');
  for (const unit of ['char', 'toString']) assert.throws(() => clip('abc', 1, { unit: unit as 'byte' }), RangeError);
});

test('clip: for any text and limit, it fits, starts like the original and breaks nothing', () => {
  const text = 'A4 漢字ｶﾞ👍🏽e\u0301①🇯🇵 かな👨‍👩‍👧…end';
  const sizes = {
    utf16: (t: string) => t.length,
    codepoint: (t: string) => [...t].length,
    byte: (t: string) => new TextEncoder().encode(t).length,
  };
  for (const unit of ['utf16', 'codepoint', 'byte'] as const) {
    for (let max = 0; max <= 90; max += 1) {
      const out = clip(text, max, { unit });
      assert.ok(sizes[unit](out) <= max, `${unit} ${max}: ${out}`);
      assert.ok(out === text || text.startsWith(out.replace(/…$/, '')), `${unit} ${max}: ${out}`);
      assert.equal(out, new TextDecoder().decode(new TextEncoder().encode(out)));
    }
    assert.equal(clip(text, sizes[unit](text), { unit }), text);
  }
});

test('clip: a very long text is read only as far as it is kept', () => {
  const start = performance.now();
  assert.equal(clip('漢'.repeat(5_000_000), 5), '漢漢漢漢…');
  assert.ok(performance.now() - start < 1000);
});
