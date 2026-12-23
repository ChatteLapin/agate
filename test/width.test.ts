import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toHalfWidth } from '../src/width.js';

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
