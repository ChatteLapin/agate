import assert from 'node:assert/strict';
import { test } from 'node:test';

// A browser without Intl.Segmenter. The parts look for it when they are loaded, so they are loaded after this.
Reflect.deleteProperty(Intl, 'Segmenter');
const { textWidth, truncate } = await import('../src/width.js');
const { findMatches } = await import('../src/match.js');

test('without Intl.Segmenter: the same width', () => {
  assert.equal('Segmenter' in Intl, false);
  for (const emoji of ['😀', '👍🏽', '✌🏽', '👨‍👩‍👧', '🇯🇵', '1️⃣', '❤️‍🔥', '🏳️‍🌈']) assert.equal(textWidth(emoji), 2, emoji);
  assert.equal(textWidth('漢字ｶﾞe\u0301'), 7);
  assert.equal(textWidth('\u1112\u1161\u11AB'), 2);
});

test('without Intl.Segmenter: characters stay whole', () => {
  assert.equal(truncate('👨‍👩‍👧👨‍👩‍👧', 3), '👨‍👩‍👧…');
  assert.equal(truncate('🇯🇵🇫🇷🇩🇪', 5), '🇯🇵🇫🇷…');
  assert.equal(truncate('ｶﾞｶﾞｶﾞ', 4), 'ｶﾞ…');
  assert.deepEqual(findMatches('ｶﾞｲﾄﾞ', 'がいど'), [{ start: 0, end: 5 }]);
});
