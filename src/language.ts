// Which language to show: a choice the person saved, then the browser, then a default.
// The choosing itself needs no DOM and runs on a server too. Only `createLanguage` touches the page.

interface Tag {
  /** As written by the caller, without extensions. */
  base: string;
  language: string;
  /** The script, filled in when it is left out: `zh-TW` is written in `Hant`. */
  script: string | undefined;
  region: string | undefined;
  /** The region was written, not filled in. */
  ownRegion: boolean;
  /** A language alone, such as `zh`: it stands for all of its forms. */
  bare: boolean;
}

function parse(tag: string): Tag | null {
  try {
    // Also `ja_JP.UTF-8`, as operating systems write it.
    const locale = new Intl.Locale(tag.trim().replace(/[.@].*$/s, '').replaceAll('_', '-'));
    const full = locale.maximize();
    return {
      base: locale.baseName,
      // `no` is the old way to say Norwegian Bokmål, and still common.
      language: full.language === 'no' ? 'nb' : full.language,
      script: full.script,
      region: full.region,
      ownRegion: locale.region !== undefined,
      bare: locale.baseName === locale.language,
    };
  } catch {
    return null;
  }
}

interface Candidate<T extends string> {
  value: T;
  tag: Tag;
}

function parseAll<T extends string>(values: readonly T[]): Candidate<T>[] {
  return values.flatMap((value) => {
    const tag = parse(value);
    return tag ? [{ value, tag }] : [];
  });
}

/** In order. Browsers send `zh-TW, zh, en`: that `zh` is the same person's, so it does not mean the other script. */
function parseWanted(wanted: readonly string[]): Tag[] {
  const scripts = new Map<string, string | undefined>();
  return parseAll(wanted).map(({ tag }) => {
    const known = scripts.has(tag.language);
    if (!known) scripts.set(tag.language, tag.script);
    return tag.bare && known ? { ...tag, script: scripts.get(tag.language), bare: false } : tag;
  });
}

function serve<T extends string>(want: Tag, candidates: readonly Candidate<T>[]): Candidate<T> | undefined {
  const same = candidates.filter(({ tag }) => tag.language === want.language);
  const readable = same.filter(({ tag }) => tag.script === want.script);
  return same.find(({ tag }) => tag.base === want.base)
    ?? readable.find(({ tag }) => tag.region === want.region)
    ?? readable.find(({ tag }) => tag.bare)
    ?? readable[0]
    ?? same.find(({ tag }) => tag.bare)
    ?? (want.bare ? same[0] : undefined);
}

function firstServed<T extends string>(wanted: readonly string[], candidates: readonly Candidate<T>[]): { want: Tag; found: Candidate<T> } | undefined {
  for (const want of parseWanted(wanted)) {
    const found = serve(want, candidates);
    if (found) return { want, found };
  }
  return undefined;
}

/**
 * The first of `wanted` that can be served from `available`, as written there; `undefined` when none can.
 * For each: the same tag, then the same language and script (the same region if there is one, else the language without
 * a region, else the first in the list). So `en-GB` gets `en`, and `zh-TW` gets `zh-Hant`, not `zh-Hans`.
 * A language alone (`zh`), on either side, goes with any script when there is nothing closer.
 */
export function matchLanguage<T extends string>(wanted: string | readonly string[], available: readonly T[]): T | undefined {
  return firstServed(typeof wanted === 'string' ? [wanted] : wanted, parseAll(available))?.found.value;
}

/** The languages of an `Accept-Language` header, the most wanted first. `*` and those with `q=0` are left out. */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  return (header ?? '').split(',')
    .map((part) => {
      const [tag = '', ...params] = part.split(';').map((text) => text.trim());
      const q = params.find((param) => /^q\s*=/i.test(param));
      const weight = q === undefined ? 1 : Number(q.slice(q.indexOf('=') + 1));
      return { tag, weight: Number.isNaN(weight) ? 1 : weight };
    })
    .filter(({ tag, weight }) => tag !== '' && tag !== '*' && weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map(({ tag }) => tag);
}

export interface LanguageRules<T extends string> {
  /** The languages there are, as BCP 47 tags (`ja`, `en`, `zh-Hant`). Throws a RangeError when empty. */
  available: readonly T[];
  /** The default. Default: the first of `available`. */
  fallback?: NoInfer<T> | undefined;
  /**
   * The language this page is in, when each language has its own address. It is always kept: the person followed a link to it.
   * What they would rather have comes as `suggestion`.
   */
  page?: string | null | undefined;
  /** `use`: show the browser's language. `suggest`: show the default, and give the browser's as `suggestion`. Default `use`. */
  browser?: 'use' | 'suggest' | undefined;
}

export interface LanguageInputs<T extends string> extends LanguageRules<T> {
  /** What the person chose before. One that is no longer available is passed over. */
  saved?: string | null | undefined;
  /** What the browser asks for, the most wanted first: `navigator.languages`, or `parseAcceptLanguage(header)`. */
  wanted?: readonly string[] | undefined;
}

export interface LanguageChoice<T extends string> {
  /** The language to show. */
  language: T;
  /** What decided it. */
  from: 'page' | 'saved' | 'browser' | 'default';
  /** Another language this person would probably rather read, to offer and not to impose. null when there is none. */
  suggestion: T | null;
}

/** Picks the language to show: that of the page, a saved choice, the browser's, the default. */
export function chooseLanguage<T extends string>(inputs: LanguageInputs<T>): LanguageChoice<T> {
  const { available, page, saved, wanted = [], browser = 'use' } = inputs;
  const fallback = inputs.fallback ?? available[0];
  if (fallback === undefined) throw new RangeError('available: at least one language is needed');
  const candidates = parseAll(available);
  const match = (value: string | null | undefined) => (value ? firstServed([value], candidates)?.found.value : undefined);
  const chosen = match(saved);
  const asked = firstServed(wanted, candidates);

  /** What to offer to someone who is shown `language` without having chosen it. */
  function instead(language: T): T | null {
    if (chosen !== undefined) return chosen === language ? null : chosen;
    if (!asked || asked.found.value === language) return null;
    // Someone who reads what is shown is left alone, unless their own region is there: en-GB for a British reader of en-US.
    const { want, found } = asked;
    const reads = serve(want, parseAll([language])) !== undefined;
    return reads && !(want.ownRegion && want.region === found.tag.region) ? null : found.value;
  }

  const here = match(page);
  if (here !== undefined) return { language: here, from: 'page', suggestion: instead(here) };
  if (chosen !== undefined) return { language: chosen, from: 'saved', suggestion: null };
  if (asked && browser === 'use') return { language: asked.found.value, from: 'browser', suggestion: null };
  return { language: fallback, from: 'default', suggestion: instead(fallback) };
}

/** Where the choice is kept. */
export interface LanguageStorage {
  load(): string | null | undefined;
  save(language: string): void;
  /** Tells when the choice was changed elsewhere, such as in another tab. Returns the way to stop. */
  watch?(changed: (language: string) => void): () => void;
}

/** Keeps the choice in `localStorage`, for all tabs. Where that is blocked nothing is kept, and nothing fails. */
export function localLanguageStorage(key = 'language'): LanguageStorage {
  return {
    load() {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    save(language) {
      try {
        localStorage.setItem(key, language);
      } catch {
        // Blocked or full: the choice holds until the page is left.
      }
    },
    watch(changed) {
      if (typeof window === 'undefined') return () => {};
      const listen = (event: StorageEvent) => {
        // sessionStorage tells of its changes in the same way; they are not ours.
        if (event.storageArea === localStorage && event.key === key && event.newValue !== null) changed(event.newValue);
      };
      window.addEventListener('storage', listen);
      return () => window.removeEventListener('storage', listen);
    },
  };
}

export interface LanguageOptions<T extends string> extends LanguageRules<T> {
  /** Default: `navigator.languages`, followed when the person changes it. On a server: none, as `navigator` there tells of the machine. */
  wanted?: readonly string[] | undefined;
  /** Default: `localLanguageStorage()`. */
  storage?: LanguageStorage | undefined;
  /** The element whose `lang` is kept in step. Default: `<html>`. null for none. */
  root?: HTMLElement | null | undefined;
}

export interface Language<T extends string> {
  /** The same object until something changes. */
  getSnapshot(): LanguageChoice<T>;
  subscribe(listener: () => void): () => void;
  /**
   * The person chose this one: saves it and shows it. Calling it with the language already shown turns a suggestion down for good.
   * With `page` it only saves; going to the other address is yours.
   */
  set(language: T): void;
  /** Stops following the browser and other tabs, and stops telling listeners. It cannot be started again. */
  dispose(): void;
}

/**
 * The language of the page as it is used: reads the saved choice and the browser, and keeps `<html lang>` in step.
 * In React, read it with `useSyncExternalStore(language.subscribe, language.getSnapshot)`.
 */
export function createLanguage<T extends string>(options: LanguageOptions<T>): Language<T> {
  const { storage = localLanguageStorage() } = options;
  const root = options.root === undefined && typeof document !== 'undefined' ? document.documentElement : options.root;
  const listeners = new Set<() => void>();
  let saved = attempt(() => storage.load());
  let snapshot = choose();
  show();

  function choose(): LanguageChoice<T> {
    const wanted = options.wanted ?? (typeof window === 'undefined' ? [] : navigator.languages);
    return chooseLanguage({ ...options, saved, wanted });
  }

  /** Storage of the caller's own may fail; the page still gets its language. */
  function attempt<R>(work: () => R): R | undefined {
    try {
      return work();
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }

  function show() {
    // Only when it differs, so that nothing watching the attribute is woken for nothing.
    if (root && root.lang !== snapshot.language) root.lang = snapshot.language;
  }

  function update() {
    const next = choose();
    if (next.language === snapshot.language && next.from === snapshot.from && next.suggestion === snapshot.suggestion) return;
    snapshot = next;
    show();
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        console.error(error); // a broken listener must not keep the others from hearing
      }
    }
  }

  const unwatch = storage.watch?.((language) => {
    saved = language;
    update();
  });
  const follow = typeof window !== 'undefined' && options.wanted === undefined;
  if (follow) window.addEventListener('languagechange', update);

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set(language) {
      if (!options.available.includes(language)) return;
      saved = language;
      update();
      attempt(() => storage.save(language));
    },
    dispose() {
      unwatch?.();
      if (follow) window.removeEventListener('languagechange', update);
      listeners.clear();
    },
  };
}
