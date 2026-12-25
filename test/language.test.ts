import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseLanguage, createLanguage, localLanguageStorage, matchLanguage, parseAcceptLanguage, type LanguageStorage } from '../src/language.js';

test('match: the same tag, then the same language and script', () => {
  const cases: [string | string[], string[], string | undefined][] = [
    ['ja', ['en', 'ja'], 'ja'],
    ['ja-JP', ['en', 'ja'], 'ja'],
    ['JA_jp.UTF-8', ['en', 'ja'], 'ja'],
    ['ja', ['en-US', 'ja-JP'], 'ja-JP'],
    ['en-GB', ['en-US', 'en', 'en-GB'], 'en-GB'],
    ['en-GB', ['en-US', 'en'], 'en'],
    ['en-US', ['en-GB', 'en'], 'en'],
    ['en-NZ', ['en-GB', 'en-US'], 'en-GB'],
    ['pt-PT', ['pt-BR'], 'pt-BR'],
    ['zh-HK', ['zh-Hant-TW', 'zh-Hant-HK'], 'zh-Hant-HK'],
    // In order of what is wanted, not of what there is.
    [['fr', 'ja', 'en'], ['en', 'ja'], 'ja'],
    [['fr-CA', 'de'], ['en', 'ja'], undefined],
    // Old codes.
    ['no', ['en', 'nb'], 'nb'],
    ['nb-NO', ['en', 'no'], 'no'],
    ['iw', ['he'], 'he'],
    // Not tags at all.
    [['*', '', 'C', '???', 'ja'], ['ja'], 'ja'],
    ['ja', ['???', 'ja'], 'ja'],
    [[], ['ja'], undefined],
  ];
  for (const [wanted, available, expected] of cases) assert.equal(matchLanguage(wanted, available), expected, `${wanted} from ${available}`);
});

test('match: a script the person cannot be expected to read is not a match', () => {
  assert.equal(matchLanguage('zh-TW', ['zh-Hans', 'zh-Hant']), 'zh-Hant');
  assert.equal(matchLanguage('zh-HK', ['zh-CN', 'zh-TW']), 'zh-TW');
  assert.equal(matchLanguage('zh-CN', ['zh-Hant', 'zh-Hans']), 'zh-Hans');
  assert.equal(matchLanguage(['zh-TW', 'ja'], ['zh-CN', 'ja']), 'ja');
  // What browsers really send: the plain `zh` is the same person's.
  assert.equal(matchLanguage(['zh-TW', 'zh', 'en-US', 'en'], ['en', 'zh-Hans']), 'en');
  assert.equal(matchLanguage(['zh-TW', 'zh', 'en'], ['zh-Hans', 'zh-Hant']), 'zh-Hant');
  assert.equal(matchLanguage(['sr-Latn-RS', 'sr', 'en'], ['sr-Cyrl', 'en']), 'en');
  assert.equal(matchLanguage(['zh-TW', 'zh-CN'], ['en', 'zh-Hans']), 'zh-Hans');
  // A language alone stands for all of its forms.
  assert.equal(matchLanguage('zh', ['en', 'zh-Hant']), 'zh-Hant');
  assert.equal(matchLanguage('zh-TW', ['en', 'zh']), 'zh');
  assert.equal(matchLanguage('zh', ['zh-Hant', 'zh-Hans']), 'zh-Hans');
});

test('Accept-Language: by weight, and in the order written when equal', () => {
  assert.deepEqual(parseAcceptLanguage('en;q=0.8, ja-JP, ja; q=0.9,fr;q=0,*;q=0.1'), ['ja-JP', 'ja', 'en']);
  assert.deepEqual(parseAcceptLanguage('de,en;q=1.0,ja;Q=x'), ['de', 'en', 'ja']);
  for (const nothing of [undefined, null, '', ' , ;q=1']) assert.deepEqual(parseAcceptLanguage(nothing), []);
});

const available = ['en', 'ja', 'zh-Hant'] as const;

test('choose: saved, then the browser, then the default', () => {
  assert.deepEqual(chooseLanguage({ available, saved: 'ja', wanted: ['zh-TW'] }), { language: 'ja', from: 'saved', suggestion: null });
  assert.deepEqual(chooseLanguage({ available, saved: 'fr', wanted: ['zh-TW'] }), { language: 'zh-Hant', from: 'browser', suggestion: null });
  assert.deepEqual(chooseLanguage({ available, wanted: ['fr'] }), { language: 'en', from: 'default', suggestion: null });
  assert.deepEqual(chooseLanguage({ available, fallback: 'ja' }), { language: 'ja', from: 'default', suggestion: null });
  assert.throws(() => chooseLanguage({ available: [] }), RangeError);
});

test('choose: a page with its own address stays, and the other language is only suggested', () => {
  assert.deepEqual(chooseLanguage({ available, page: 'en', wanted: ['ja-JP', 'en'] }), { language: 'en', from: 'page', suggestion: 'ja' });
  assert.deepEqual(chooseLanguage({ available, page: 'en', saved: 'en', wanted: ['ja'] }), { language: 'en', from: 'page', suggestion: null });
  assert.deepEqual(chooseLanguage({ available, page: 'en', saved: 'zh-Hant', wanted: ['ja'] }).suggestion, 'zh-Hant');
  assert.deepEqual(chooseLanguage({ available, page: 'en', wanted: ['fr'] }).suggestion, null);
  assert.deepEqual(chooseLanguage({ available, page: 'fr', wanted: ['ja'] }), { language: 'ja', from: 'browser', suggestion: null });
});

test('choose: suggesting the language of the browser instead of using it', () => {
  assert.deepEqual(chooseLanguage({ available, browser: 'suggest', wanted: ['ja'] }), { language: 'en', from: 'default', suggestion: 'ja' });
  assert.deepEqual(chooseLanguage({ available, browser: 'suggest', saved: 'ja', wanted: ['zh-TW'] }), { language: 'ja', from: 'saved', suggestion: null });
});

test('choose: nothing is suggested to someone who can read what is shown', () => {
  const suggested = (page: string, languages: string[], wanted: string[]) => chooseLanguage({ available: languages, page, wanted }).suggestion;
  assert.equal(suggested('en-GB', ['en-US', 'en-GB'], ['en-AU', 'en']), null);
  assert.equal(suggested('en-GB', ['en-US', 'en-GB'], ['en']), null);
  assert.equal(suggested('zh-Hant', ['zh-Hant', 'zh-Hans'], ['zh']), null);
  // Their own region, or a script they do read, is worth offering.
  assert.equal(suggested('en-US', ['en-US', 'en-GB'], ['en-GB', 'en']), 'en-GB');
  assert.equal(suggested('zh-Hans', ['zh-Hant', 'zh-Hans'], ['zh-TW', 'zh']), 'zh-Hant');
  assert.equal(chooseLanguage({ available: ['en-US', 'en-GB'], browser: 'suggest', wanted: ['en-AU'] }).suggestion, null);
});

function memory(first: string | null = null) {
  const kept = { value: first, elsewhere: (_: string) => {}, watching: false };
  const storage: LanguageStorage = {
    load: () => kept.value,
    save: (language) => { kept.value = language; },
    watch(changed) {
      kept.elsewhere = changed;
      kept.watching = true;
      return () => { kept.watching = false; };
    },
  };
  return { kept, storage };
}

test('live: set saves, shows, and tells once', () => {
  const { kept, storage } = memory();
  const root = { lang: '' } as HTMLElement;
  const language = createLanguage({ available, browser: 'suggest', wanted: ['ja'], storage, root });
  assert.equal(root.lang, 'en');
  const first = language.getSnapshot();
  assert.equal(language.getSnapshot(), first);
  let told = 0;
  language.subscribe(() => { told++; });

  language.set('ja');
  assert.deepEqual([root.lang, kept.value, told], ['ja', 'ja', 1]);
  assert.deepEqual(language.getSnapshot(), { language: 'ja', from: 'saved', suggestion: null });
  language.set('ja');
  assert.equal(told, 1);
  language.set('xx' as 'ja');
  assert.deepEqual([root.lang, kept.value, told], ['ja', 'ja', 1]);

  // Chosen in another tab.
  kept.elsewhere('zh-Hant');
  assert.deepEqual([root.lang, told], ['zh-Hant', 2]);
  language.dispose();
  assert.equal(kept.watching, false);
});

test('live: staying with the language shown turns the suggestion down', () => {
  const { kept, storage } = memory();
  const options = { available, page: 'en', wanted: ['ja'], storage, root: null };
  const language = createLanguage(options);
  assert.equal(language.getSnapshot().suggestion, 'ja');
  language.set('en');
  assert.equal(language.getSnapshot().suggestion, null);
  assert.equal(createLanguage(options).getSnapshot().suggestion, null);
  // With an address of its own the page does not change under the reader.
  language.set('ja');
  assert.deepEqual([language.getSnapshot().language, kept.value], ['en', 'ja']);
});

/** Runs with a window, a navigator and a localStorage of our own. */
function inWindow(languages: string[], work: (env: { window: EventTarget; navigator: { languages: string[] }; area: Map<string, string> }) => void) {
  const area = new Map<string, string>();
  const localStorage = { getItem: (k: string) => area.get(k) ?? null, setItem: (k: string, v: string) => void area.set(k, v) };
  const env = { window: new EventTarget(), navigator: { languages }, localStorage };
  const before = Object.keys(env).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  for (const [name, value] of Object.entries(env)) Object.defineProperty(globalThis, name, { configurable: true, value });
  try {
    work({ ...env, area });
  } finally {
    for (const [name, descriptor] of before) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}

test('live: follows the browser and other tabs until disposed', () => {
  inWindow(['ja'], ({ window, navigator, area }) => {
    const language = createLanguage({ available });
    let told = 0;
    const off = language.subscribe(() => { told++; });
    const shown = () => [language.getSnapshot().language, told];
    navigator.languages = ['zh-TW', 'zh'];
    window.dispatchEvent(new Event('languagechange'));
    assert.deepEqual(shown(), ['zh-Hant', 1]);

    const change = (key: string | null, newValue: string | null, storageArea: unknown = localStorage) =>
      window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue, storageArea }));
    change('other', 'en');
    change('language', 'en', {});
    change('language', null);
    change(null, null);
    assert.deepEqual(shown(), ['zh-Hant', 1]);
    change('language', 'en');
    assert.deepEqual(shown(), ['en', 2]);

    language.set('ja');
    assert.deepEqual([shown(), area.get('language')], [['ja', 3], 'ja']);
    assert.equal(createLanguage({ available }).getSnapshot().from, 'saved');
    off();
    language.set('en');
    assert.deepEqual(shown(), ['en', 3]);

    language.subscribe(() => { told++; });
    language.dispose();
    change('language', 'ja');
    navigator.languages = ['ja'];
    window.dispatchEvent(new Event('languagechange'));
    language.set('ja');
    assert.equal(told, 3);

    area.clear();
    const other = createLanguage({ available });
    other.dispose();
    navigator.languages = ['en'];
    window.dispatchEvent(new Event('languagechange'));
    assert.equal(other.getSnapshot().language, 'ja');
  });
});

test('live: a listener or a storage that fails stops nothing', (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const fail = () => { throw new Error('no'); };
  const root = { lang: '' } as HTMLElement;
  const language = createLanguage({ available, wanted: [], root, storage: { load: fail, save: fail } });
  let told = 0;
  language.subscribe(fail);
  language.subscribe(() => { told++; });
  language.set('ja');
  assert.deepEqual([language.getSnapshot().language, root.lang, told], ['ja', 'ja', 1]);
  assert.equal(errors.mock.callCount(), 3);
});

test('live: <html lang> is written only when it differs', () => {
  let writes = 0;
  const root = { get lang() { return 'ja'; }, set lang(_: string) { writes++; } } as HTMLElement;
  createLanguage({ available, wanted: ['ja'], root, storage: memory().storage });
  assert.equal(writes, 0);
});

test('live: on a server the language of the machine is not that of a person', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { languages: ['ja'] } });
  try {
    assert.equal(createLanguage({ available }).getSnapshot().from, 'default');
  } finally {
    if (before) Object.defineProperty(globalThis, 'navigator', before);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
});

test('live: without a page, as on a server, and with storage that is blocked', () => {
  const language = createLanguage({ available, wanted: ['ja'] });
  assert.equal(language.getSnapshot().language, 'ja');
  language.dispose();
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  try {
    const storage = localLanguageStorage();
    assert.equal(storage.load(), null);
    const blocked = createLanguage({ available, wanted: ['ja'], storage });
    blocked.set('en');
    assert.equal(blocked.getSnapshot().language, 'en');
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
