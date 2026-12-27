// Checking that the translations of a product match each other. No DOM needed, and no dictionary file is read:
// the caller loads its own, whatever the format, and passes plain objects.

/** The texts of one language: a flat or nested object. Arrays count too, by position. */
export type Translations = object;

export type TranslationProblem =
  /** Another language has this key; this one does not. */
  | { kind: 'missing'; language: string; key: string }
  /** The key is there with nothing in it, while another language has a text. */
  | { kind: 'empty'; language: string; key: string }
  /** The placeholders are not those of `comparedTo`: some are left out (`missing`), some are not known there (`extra`). */
  | { kind: 'placeholders'; language: string; key: string; comparedTo: string; missing: string[]; extra: string[] }
  /** Tags without a partner, as `<b>` (never closed) or `</b>` (never opened). */
  | { kind: 'markup'; language: string; key: string; tags: string[] }
  /** Letters that belong to another of the languages, as `保存` in an English text: probably never translated. */
  | { kind: 'letters'; language: string; key: string; letters: string[] };

export interface TranslationCheckOptions {
  /**
   * How placeholders are written, when it is not with braces: a pattern (its first group is the name, or the whole match
   * without one), or a function that returns the names in a text. It takes the place of the default. `false` skips the check.
   * Default: `{name}`, `{{name}}`, `%{name}`, `${name}` and ICU messages (`{count, plural, other {# files}}`).
   * With an ICU library pass `icuPlaceholders`, which also knows that a name in quotes (`'{name}'`) is not filled in.
   */
  placeholders?: RegExp | ((text: string) => Iterable<string>) | false;
  /** Looks for tags that are not closed. Turn it off when the texts are shown as plain text. Default true. */
  markup?: boolean;
  /**
   * Looks for letters of the other languages. Latin letters are fine everywhere, and so are letters that none of the other
   * languages uses. A language whose name is not a BCP 47 tag (`ja`, `zh-Hant`) is left out. Default true.
   */
  letters?: boolean;
}

// `{{- name}}` is i18next's way of saying that the value is not escaped.
const NAME = /\s*(?:-\s*)?([\p{L}\p{N}_$][\p{L}\p{N}_$.-]*)\s*([,}])/uy;
const CHOICE = /\s*(plural|select|selectordinal)\s*,/y;

// What an open brace holds: a text, the branches of a choice, or a format such as `{day, date, short}`.
// A plural is apart from the other choices because `#` stands for the number in its branches.
type Inside = 'text' | 'pluralText' | 'choice' | 'plural' | 'format';

/** Where the quoted part that starts at `at` ends: its last quote, or the end of the text when it is never closed. */
function quoteEnd(text: string, at: number): number {
  for (let i = at + 1; i < text.length; i++) {
    if (text[i] !== "'") continue;
    if (text[i + 1] !== "'") return i;
    i++;
  }
  return text.length;
}

function namesInBraces(text: string, quotes: boolean): Set<string> {
  const names = new Set<string>();
  const open: Inside[] = [];
  for (let i = 0; i < text.length; i++) {
    const inside = open.at(-1) ?? 'text';
    if (quotes && text[i] === "'") {
      const next = text[i + 1];
      if (next === "'") i++;
      else if (next === '{' || next === '}' || inside === 'format' || (next === '#' && inside === 'pluralText')) i = quoteEnd(text, i);
      continue;
    }
    if (text[i] === '}') open.pop();
    if (text[i] !== '{') continue;
    if (inside !== 'text' && inside !== 'pluralText') {
      open.push(inside === 'choice' ? 'text' : inside === 'plural' ? 'pluralText' : 'format');
      continue;
    }
    NAME.lastIndex = i + 1;
    const name = NAME.exec(text);
    if (!name) {
      open.push('text');
      continue;
    }
    names.add(name[1]!);
    i = NAME.lastIndex - 1;
    if (name[2] === '}') continue;
    CHOICE.lastIndex = NAME.lastIndex;
    const choice = CHOICE.exec(text)?.[1];
    open.push(choice === undefined ? 'format' : choice === 'select' ? 'choice' : 'plural');
  }
  return names;
}

/**
 * The names in braces, as `checkTranslations` reads them by default; for adding to them in a reader of your own.
 * In an ICU choice the branches are texts of their own: in `one {item}`, `item` is not a name.
 * Quotes mean nothing here: `'{name}'` has a name. For ICU messages see `icuPlaceholders`.
 */
export function bracePlaceholders(text: string): Set<string> {
  return namesInBraces(text, false);
}

/**
 * The same for libraries that show ICU messages (FormatJS, Lingui, next-intl …), where a quote before a brace turns the
 * brace into plain text: `'{name}'` is shown as {name}, never as the value. Pass it as `placeholders`.
 */
export function icuPlaceholders(text: string): Set<string> {
  return namesInBraces(text, true);
}

function placeholderReader(option: TranslationCheckOptions['placeholders']): ((text: string) => Set<string>) | null {
  if (option === false) return null;
  if (option === undefined) return bracePlaceholders;
  if (typeof option === 'function') return (text) => new Set(option(text));
  const pattern = new RegExp(option.source, option.flags.includes('g') ? option.flags : `${option.flags}g`);
  return (text) => new Set(Array.from(text.matchAll(pattern), (m) => m[1] ?? m[0]));
}

// A name does not end in a colon, so that `<https://example.com>` is not a tag.
const TAG = /<(\/?)([A-Za-z](?:[\w:.-]*\w)?|\d+)((?:[\s/](?:[^<>"']|"[^"]*"|'[^']*')*)?)>/g;
// Tags that never have a closing one in HTML.
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));

function unpairedTags(text: string): string[] {
  const open: { name: string; at: number }[] = [];
  const count = new Map<string, number>();
  const found: { tag: string; at: number }[] = [];
  const take = () => {
    const last = open.pop()!;
    count.set(last.name, count.get(last.name)! - 1);
    return last;
  };
  for (const { 1: slash, 2: name = '', 3: rest = '', index: at } of text.matchAll(TAG)) {
    if (!slash) {
      if (rest.endsWith('/') || VOID.has(name.toLowerCase())) continue;
      open.push({ name, at });
      count.set(name, (count.get(name) ?? 0) + 1);
    } else if (count.get(name)) {
      // Whatever was opened inside and is still open was not closed in time.
      for (let last = take(); last.name !== name; last = take()) found.push({ tag: `<${last.name}>`, at: last.at });
    } else {
      found.push({ tag: `</${name}>`, at });
    }
  }
  for (const { name, at } of open) found.push({ tag: `<${name}>`, at });
  return found.sort((a, b) => a.at - b.at).map(({ tag }) => tag);
}

const SCRIPTS: Readonly<Record<string, readonly string[]>> = {
  Jpan: ['Han', 'Hiragana', 'Katakana'],
  Hans: ['Han'],
  Hant: ['Han'],
  Kore: ['Hangul'], // Chinese characters are allowed in Korean, but hardly found in a product
  Latn: [], // names, units and codes are written in it everywhere
};

/** The scripts a language is written in; null when its name says nothing. */
function scriptsOf(language: string): readonly string[] | null {
  try {
    const { script } = new Intl.Locale(language).maximize();
    if (script === undefined) return null;
    if (!SCRIPTS[script]) new RegExp(`\\p{Script=${script}}`, 'u'); // throws on one without letters of its own, such as `Latf`
    return SCRIPTS[script] ?? [script];
  } catch {
    return null;
  }
}

/** For each language, a pattern for the letters that others of the languages use and it does not. */
function foreignLetters(languages: readonly string[]): Map<string, RegExp> {
  const scripts = new Map(languages.map((language) => [language, scriptsOf(language)]));
  const used = new Set([...scripts.values()].flatMap((own) => own ?? []));
  const patterns = new Map<string, RegExp>();
  for (const [language, own] of scripts) {
    const others = own && [...used].filter((script) => !own.includes(script));
    if (!others?.length) continue;
    const letters = others.map((script) => `\\p{Script=${script}}`).join('');
    // The long vowel mark belongs to no script of its own.
    patterns.set(language, new RegExp(`[${letters}][${letters}\\p{M}ー]*`, 'gu'));
  }
  return patterns;
}

/** Not by comparing with `Object.prototype`: test runners hand over objects made in another realm. */
function isPlain(value: object): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === null || Object.getPrototypeOf(proto) === null;
}

/** Every value by its path (`page.title`). null and undefined are the same as not being there. */
function flatten(value: unknown, path: string, into: Map<string, unknown>, inside: Set<object>): void {
  if (value === null || value === undefined) return;
  const nested = typeof value === 'object' && (Array.isArray(value) || isPlain(value));
  if (!nested || inside.has(value)) {
    into.set(path, value);
    return;
  }
  inside.add(value);
  for (const [key, child] of Object.entries(value)) flatten(child, path === '' ? key : `${path}.${key}`, into, inside);
  inside.delete(value);
}

/**
 * Compares the texts of every language and returns what does not match, by key and then by language; `[]` when all is well.
 * `languages` holds one object per language: `{ ja, en }`. The first language that has a text for a key is the one the
 * placeholders of the others are compared to, so put the language you write in first.
 * Values that are not text (numbers, functions) only have to be there.
 */
export function checkTranslations(
  languages: Readonly<Record<string, Translations>>,
  options: TranslationCheckOptions = {},
): TranslationProblem[] {
  const placeholdersOf = placeholderReader(options.placeholders);
  const all = Object.entries(languages).map(([language, texts]) => {
    const values = new Map<string, unknown>();
    flatten(texts, '', values, new Set());
    return { language, values };
  });
  const foreign = options.letters === false ? new Map<string, RegExp>() : foreignLetters(Object.keys(languages));
  const keys = new Set(all.flatMap(({ values }) => [...values.keys()]));
  const problems: TranslationProblem[] = [];
  const isEmpty = (value: unknown) => typeof value === 'string' && value.trim() === '';

  for (const key of keys) {
    const filled = all.some(({ values }) => values.has(key) && !isEmpty(values.get(key)));
    let first: { language: string; names: Set<string> } | undefined;
    for (const { language, values } of all) {
      const value = values.get(key);
      if (value === undefined) {
        problems.push({ kind: 'missing', language, key });
        continue;
      }
      if (typeof value !== 'string') continue;
      if (isEmpty(value)) {
        if (filled) problems.push({ kind: 'empty', language, key });
        continue;
      }
      const names = placeholdersOf?.(value);
      if (names) {
        if (!first) {
          first = { language, names };
        } else {
          const { names: expected, language: comparedTo } = first;
          const missing = [...expected].filter((name) => !names.has(name));
          const extra = [...names].filter((name) => !expected.has(name));
          if (missing.length || extra.length) problems.push({ kind: 'placeholders', language, key, comparedTo, missing, extra });
        }
      }
      if (options.markup !== false) {
        const tags = unpairedTags(value);
        if (tags.length) problems.push({ kind: 'markup', language, key, tags });
      }
      const pattern = foreign.get(language);
      if (pattern) {
        // The name of a placeholder is never shown.
        const letters = [...new Set(value.match(pattern))].filter((run) => !names?.has(run));
        if (letters.length) problems.push({ kind: 'letters', language, key, letters });
      }
    }
  }
  return problems;
}
