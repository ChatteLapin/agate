import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roomHtml, roomTexts } from '../src/room.js';

test('texts: a list or by language, each once, without the empty ones', () => {
  assert.deepEqual(roomTexts(['Save', 'Saving…', 'Save', '', ' ']), [{ text: 'Save', lang: null }, { text: 'Saving…', lang: null }]);
  // The same word in another language can have another font, so it stays.
  assert.deepEqual(roomTexts({ en: 'OK', ja: ['OK', '保存中…'] }), [
    { text: 'OK', lang: 'en' }, { text: 'OK', lang: 'ja' }, { text: '保存中…', lang: 'ja' },
  ]);
  assert.deepEqual(roomTexts({}), []);
});

test('html: the shown text comes first, the others only as attributes, all escaped', () => {
  assert.equal(
    roomHtml('保存', { en: 'Save', ja: '保存' }, { lang: 'ja' }),
    '<span class="agate-room"><span lang="ja">保存</span><span lang="en" data-agate-room="Save" aria-hidden="true"></span>' +
    '<span lang="ja" data-agate-room="保存" aria-hidden="true"></span></span>',
  );
  assert.equal(
    roomHtml('<b>&', ['"><i>']),
    '<span class="agate-room"><span>&lt;b&gt;&amp;</span><span data-agate-room="&quot;&gt;&lt;i&gt;" aria-hidden="true"></span></span>',
  );
  // A list is all in the language of the shown text.
  assert.ok(roomHtml('a', ['b'], { lang: 'ja' }).endsWith('<span lang="ja" data-agate-room="b" aria-hidden="true"></span></span>'));
  assert.ok(roomHtml('a', { '"x': 'b' }, { lang: '"y' }).includes('<span lang="&quot;y">a</span><span lang="&quot;x"'));
});
