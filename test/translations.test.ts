import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { bracePlaceholders, checkTranslations, icuPlaceholders, type TranslationCheckOptions } from '../src/translations.js';

/** The problems of one text and its translation, without the parts that are always the same. */
const pair = (ja: string, en: string, options?: TranslationCheckOptions) =>
  checkTranslations({ ja: { text: ja }, en: { text: en } }, options).map((p) =>
    p.kind === 'placeholders' ? { missing: p.missing, extra: p.extra } : p.kind === 'markup' ? { [p.language]: p.tags } : p.kind === 'letters' ? { [p.language]: p.letters } : p.kind);

test('the example in the README', () => {
  const problems = checkTranslations({
    ja: { save: '保存', hello: '{name}さん、こんにちは', terms: '<a>規約</a>を読む' },
    en: { hello: 'Hello, {nmae}', terms: 'Read the <a>terms' },
  });
  assert.deepEqual(problems, [
    { kind: 'missing', language: 'en', key: 'save' },
    { kind: 'placeholders', language: 'en', key: 'hello', comparedTo: 'ja', missing: ['name'], extra: ['nmae'] },
    { kind: 'markup', language: 'en', key: 'terms', tags: ['<a>'] },
  ]);
});

test('nothing to report when the languages match', () => {
  const ja = { title: '設定', page: { hello: 'こんにちは、{name}さん', steps: ['開く', '選ぶ'] }, max: 10 };
  const en = { page: { steps: ['Open', 'Choose'], hello: 'Hello, {name}' }, title: 'Settings', max: 10 };
  assert.deepEqual(checkTranslations({ ja, en }), []);
  assert.deepEqual(checkTranslations({}), []);
  assert.deepEqual(checkTranslations({ ja }), []);
});

test('keys missing on either side, in nested objects and arrays', () => {
  const ja = { save: '保存', page: { title: '題', note: '注' }, steps: ['開く', '選ぶ'] };
  const en = { save: 'Save', page: { title: 'Title' }, steps: ['Open'], cancel: 'Cancel', gone: null };
  assert.deepEqual(checkTranslations({ ja, en }), [
    { kind: 'missing', language: 'en', key: 'page.note' },
    { kind: 'missing', language: 'en', key: 'steps.1' },
    { kind: 'missing', language: 'ja', key: 'cancel' },
  ]);
  // A flat dictionary and a nested one are the same thing.
  assert.deepEqual(checkTranslations({ ja: { 'page.title': '題' }, en: { page: { title: 'Title' } } }), []);
  // A text on one side, a group on the other.
  assert.deepEqual(checkTranslations({ ja: { a: '題' }, en: { a: { b: 'Title' } } }).map((p) => `${p.language} ${p.key}`), ['en a', 'ja a.b']);
});

test('more than two languages: a key is reported for each one that lacks it', () => {
  const problems = checkTranslations({ ja: { a: 'あ' }, en: { a: 'a', b: 'b {n}' }, fr: { b: 'b' } });
  assert.deepEqual(problems, [
    { kind: 'missing', language: 'fr', key: 'a' },
    { kind: 'missing', language: 'ja', key: 'b' },
    // Japanese has no text here, so English is what French is compared to.
    { kind: 'placeholders', language: 'fr', key: 'b', comparedTo: 'en', missing: ['n'], extra: [] },
  ]);
});

test('empty texts, unless they are empty everywhere', () => {
  assert.deepEqual(pair('保存', ''), ['empty']);
  assert.deepEqual(pair('', ' '), []);
  assert.deepEqual(pair('{n}件', ''), ['empty']);
});

test('placeholders: order and repeats are free, names are not', () => {
  assert.deepEqual(pair('{to}に{file}を送る', 'Send {file} to {to} ({file})'), []);
  assert.deepEqual(pair('{name}さん', 'Hello, {nmae}'), [{ missing: ['name'], extra: ['nmae'] }]);
  assert.deepEqual(pair('{{ name }}さん、{0}、{{n, number}}', '{{name}} {0} {{n}}'), []);
  assert.deepEqual(pair('{{- name}}さん', 'Hello, {{-nmae}}'), [{ missing: ['name'], extra: ['nmae'] }]);
  assert.deepEqual(pair('{{- name}}さん', 'Hello, {{name}}'), []);
  assert.deepEqual(pair('%{count}件', '${count} files'), []);
  assert.deepEqual(pair('{名前}さん', 'Hello'), [{ missing: ['名前'], extra: [] }]);
  assert.deepEqual(pair('{ } {、} {{', 'braces }'), []);
});

test('ICU messages: the branches are texts, not names', () => {
  const en = '{count, plural, =0 {none} one {item} other {# of {total}}}';
  assert.deepEqual(pair('{total}件中{count}件', en), []);
  assert.deepEqual(pair('{count}件', en), [{ missing: [], extra: ['total'] }]);
  assert.deepEqual(pair('{who}: {day}', '{who, select, me {You} other {{who}}}: {day, date, ::yyyy{x}} '), []);
  assert.deepEqual(pair('{a}{b}', '{a, plural, other {x {b, select, y {z} other {}}}}'), []);
});

test('placeholders written in another way', () => {
  assert.deepEqual(pair('%1$s と %2$s', '%1$s', { placeholders: /%\d\$s/ }), [{ missing: ['%2$s'], extra: [] }]);
  assert.deepEqual(pair(':name さん', 'Hello :nam', { placeholders: /:(\w+)/g }), [{ missing: ['name'], extra: ['nam'] }]);
  assert.deepEqual(pair('@a', 'b', { placeholders: (text) => text.match(/@\w/g) ?? [] }), [{ missing: ['@a'], extra: [] }]);
  assert.deepEqual(pair('{a}', '{b}', { placeholders: false }), []);
  const withTags = (text: string) => [...bracePlaceholders(text), ...(text.match(/<\w+/g) ?? [])];
  assert.deepEqual(pair('{a}<0>規約</0>', '{b}Terms', { placeholders: withTags }), [{ missing: ['a', '<0'], extra: ['b'] }]);
});

test('markup that is not closed, in any language', () => {
  assert.deepEqual(pair('<b>重要</b><br>次', '<b>Important<br/>Next'), [{ en: ['<b>'] }]);
  assert.deepEqual(pair('規約</a>', '<a href="/a>b">Terms</a>'), [{ ja: ['</a>'] }]);
  assert.deepEqual(pair('<0>規約</0>と<1/>', '<0>Terms and <1/>'), [{ en: ['<0>'] }]);
  assert.deepEqual(pair('<b><i>重</b>要</i>', '<Link to="/x" />'), [{ ja: ['<i>', '</i>'] }]);
  assert.deepEqual(pair('<b>重要', '<b>x', { markup: false }), []);
});

test('signs that are not tags', () => {
  assert.deepEqual(pair('<https://example.com/docs> と <mailto:a@example.com>', '<https://example.com>'), []);
  assert.deepEqual(pair('a < b、<3、x<y、1 <2> でない', '3 < 5 && 5 > 4 <- <= <!-- <b> - <>'), [{ ja: ['<2>'] }, { en: ['<b>'] }]);
});

test('values that are not text only have to be there', () => {
  const files = (n: number) => `${n}`;
  assert.deepEqual(checkTranslations({ ja: { files, at: new Date(0) }, en: { files } }), [{ kind: 'missing', language: 'en', key: 'at' }]);
  // Objects from another realm, as some test runners give, are looked into as well.
  const other: object = runInNewContext("({ page: { title: 'Title' } })");
  assert.deepEqual(checkTranslations({ ja: { page: { title: '題', note: '注' } }, en: other }), [{ kind: 'missing', language: 'en', key: 'page.note' }]);
  const loop: Record<string, unknown> = { a: 'a' };
  loop['self'] = loop;
  assert.deepEqual(checkTranslations({ ja: loop, en: loop }), []);
});

test('quotes hide a name from ICU, and only there', () => {
  const names = (text: string) => [...icuPlaceholders(text)].join(' ');
  assert.equal(names("Delete '{title}'?"), '');
  assert.equal(names("Delete ''{title}''?"), 'title'); // two quotes are one quote as text
  assert.equal(names("'{'{title}'}'"), 'title');
  assert.equal(names("It's {a} and that's {b}"), 'a b'); // a quote not before a brace is an apostrophe
  assert.equal(names("'{a} it''s {b}' {c}"), 'c');
  assert.equal(names("'{a} and {b}"), ''); // never closed: to the end
  assert.equal(names("{n, plural, one {'{x}' {y}} other {'#{z}' {w}}} {v}"), 'n y w v');
  assert.equal(names("{k, select, a {'#{z}'} other {}}"), 'k z'); // # is only special in a plural
  assert.equal(names("{n, plural, other {{k, select, other {'#{z}'}}}}"), 'n k z');
  assert.equal(names("{day, date, d '}' MMM} {b}"), 'day b');
  assert.equal([...bracePlaceholders("Delete '{title}'?")].join(' '), 'title');

  const texts = { ja: { ask: '「{title}」を削除しますか？' }, en: { ask: "Delete '{title}'?" } };
  assert.deepEqual(checkTranslations(texts), []);
  assert.deepEqual(checkTranslations(texts, { placeholders: icuPlaceholders }), [
    { kind: 'placeholders', language: 'en', key: 'ask', comparedTo: 'ja', missing: ['title'], extra: [] },
  ]);
});

test('long texts take no longer than their length', () => {
  const n = 50_000;
  const started = performance.now();
  for (const text of ['{', '{a, ', '{a,plural,', '<a ', '<a "', `<a '"`, '<b>', '</b>', '<b></i>', '{ '.repeat(3)]) pair(text.repeat(n), '');
  for (const text of ["'", "'{", "'{'", "{a,b,'"]) icuPlaceholders(text.repeat(n));
  assert.ok(performance.now() - started < 5_000);
});

test('letters of another language: a text that was not translated', () => {
  const problems = checkTranslations({
    ja: { save: '保存', open: 'ファイルを開く', menu: 'メニュー', ok: 'OK', hello: '{名前}さん、AI とチャット', tab: 'タブ' },
    en: { save: '保存', open: 'Open the ファイル or ファイル', menu: 'Menu', ok: 'OK', hello: 'Hello {名前}, chat with AI (α, 100 µm, é, 「」)', tab: 'Tab' },
    ko: { save: '저장', open: '파일 열기', menu: 'メニュー', ok: 'OK', hello: '{名前}님, AI와 채팅', tab: '保存 탭' },
    'zh-Hans': { save: '保存', open: '打开文件', menu: '메뉴', ok: 'OK', hello: '{名前}，与 AI 聊天', tab: 'タブ' },
  });
  assert.deepEqual(problems, [
    { kind: 'letters', language: 'en', key: 'save', letters: ['保存'] },
    { kind: 'letters', language: 'en', key: 'open', letters: ['ファイル'] },
    { kind: 'letters', language: 'ko', key: 'menu', letters: ['メニュー'] },
    { kind: 'letters', language: 'zh-Hans', key: 'menu', letters: ['메뉴'] },
    { kind: 'letters', language: 'ko', key: 'tab', letters: ['保存'] },
    { kind: 'letters', language: 'zh-Hans', key: 'tab', letters: ['タブ'] },
  ]);
  assert.deepEqual(pair('保存', '保存', { letters: false }), []);
  // Only letters of the languages that are there, and only when their names tell which they are.
  assert.deepEqual(checkTranslations({ en: { a: 'a 保存' }, fr: { a: 'a' } }), []);
  assert.deepEqual(checkTranslations({ japanese: { a: '保存' }, english: { a: '保存' } }), []);
  assert.deepEqual(checkTranslations({ ja: { a: '保存' }, 'de-Latf': { a: '保存' } }), []);
  assert.deepEqual(checkTranslations({ ru: { a: 'Сохранить' }, 'sr-Latn': { a: 'Сачувај' }, sr: { a: 'Сачувај' } }).map((p) => p.language), ['sr-Latn']);
});
