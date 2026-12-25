"use strict";
// Which language to show: a choice the person saved, then the browser, then a default.
// The choosing itself needs no DOM and runs on a server too. Only `createLanguage` touches the page.
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchLanguage = matchLanguage;
exports.parseAcceptLanguage = parseAcceptLanguage;
exports.chooseLanguage = chooseLanguage;
exports.localLanguageStorage = localLanguageStorage;
exports.createLanguage = createLanguage;
function parse(tag) {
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
    }
    catch {
        return null;
    }
}
function parseAll(values) {
    return values.flatMap((value) => {
        const tag = parse(value);
        return tag ? [{ value, tag }] : [];
    });
}
/** In order. Browsers send `zh-TW, zh, en`: that `zh` is the same person's, so it does not mean the other script. */
function parseWanted(wanted) {
    const scripts = new Map();
    return parseAll(wanted).map(({ tag }) => {
        const known = scripts.has(tag.language);
        if (!known)
            scripts.set(tag.language, tag.script);
        return tag.bare && known ? { ...tag, script: scripts.get(tag.language), bare: false } : tag;
    });
}
function serve(want, candidates) {
    const same = candidates.filter(({ tag }) => tag.language === want.language);
    const readable = same.filter(({ tag }) => tag.script === want.script);
    return same.find(({ tag }) => tag.base === want.base)
        ?? readable.find(({ tag }) => tag.region === want.region)
        ?? readable.find(({ tag }) => tag.bare)
        ?? readable[0]
        ?? same.find(({ tag }) => tag.bare)
        ?? (want.bare ? same[0] : undefined);
}
function firstServed(wanted, candidates) {
    for (const want of parseWanted(wanted)) {
        const found = serve(want, candidates);
        if (found)
            return { want, found };
    }
    return undefined;
}
/**
 * The first of `wanted` that can be served from `available`, as written there; `undefined` when none can.
 * For each: the same tag, then the same language and script (the same region if there is one, else the language without
 * a region, else the first in the list). So `en-GB` gets `en`, and `zh-TW` gets `zh-Hant`, not `zh-Hans`.
 * A language alone (`zh`), on either side, goes with any script when there is nothing closer.
 */
function matchLanguage(wanted, available) {
    return firstServed(typeof wanted === 'string' ? [wanted] : wanted, parseAll(available))?.found.value;
}
/** The languages of an `Accept-Language` header, the most wanted first. `*` and those with `q=0` are left out. */
function parseAcceptLanguage(header) {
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
/** Picks the language to show: that of the page, a saved choice, the browser's, the default. */
function chooseLanguage(inputs) {
    const { available, page, saved, wanted = [], browser = 'use' } = inputs;
    const fallback = inputs.fallback ?? available[0];
    if (fallback === undefined)
        throw new RangeError('available: at least one language is needed');
    const candidates = parseAll(available);
    const match = (value) => (value ? firstServed([value], candidates)?.found.value : undefined);
    const chosen = match(saved);
    const asked = firstServed(wanted, candidates);
    /** What to offer to someone who is shown `language` without having chosen it. */
    function instead(language) {
        if (chosen !== undefined)
            return chosen === language ? null : chosen;
        if (!asked || asked.found.value === language)
            return null;
        // Someone who reads what is shown is left alone, unless their own region is there: en-GB for a British reader of en-US.
        const { want, found } = asked;
        const reads = serve(want, parseAll([language])) !== undefined;
        return reads && !(want.ownRegion && want.region === found.tag.region) ? null : found.value;
    }
    const here = match(page);
    if (here !== undefined)
        return { language: here, from: 'page', suggestion: instead(here) };
    if (chosen !== undefined)
        return { language: chosen, from: 'saved', suggestion: null };
    if (asked && browser === 'use')
        return { language: asked.found.value, from: 'browser', suggestion: null };
    return { language: fallback, from: 'default', suggestion: instead(fallback) };
}
/** Keeps the choice in `localStorage`, for all tabs. Where that is blocked nothing is kept, and nothing fails. */
function localLanguageStorage(key = 'language') {
    return {
        load() {
            try {
                return localStorage.getItem(key);
            }
            catch {
                return null;
            }
        },
        save(language) {
            try {
                localStorage.setItem(key, language);
            }
            catch {
                // Blocked or full: the choice holds until the page is left.
            }
        },
        watch(changed) {
            if (typeof window === 'undefined')
                return () => { };
            const listen = (event) => {
                // sessionStorage tells of its changes in the same way; they are not ours.
                if (event.storageArea === localStorage && event.key === key && event.newValue !== null)
                    changed(event.newValue);
            };
            window.addEventListener('storage', listen);
            return () => window.removeEventListener('storage', listen);
        },
    };
}
/**
 * The language of the page as it is used: reads the saved choice and the browser, and keeps `<html lang>` in step.
 * In React, read it with `useSyncExternalStore(language.subscribe, language.getSnapshot)`.
 */
function createLanguage(options) {
    const { storage = localLanguageStorage() } = options;
    const root = options.root === undefined && typeof document !== 'undefined' ? document.documentElement : options.root;
    const listeners = new Set();
    let saved = attempt(() => storage.load());
    let snapshot = choose();
    show();
    function choose() {
        const wanted = options.wanted ?? (typeof window === 'undefined' ? [] : navigator.languages);
        return chooseLanguage({ ...options, saved, wanted });
    }
    /** Storage of the caller's own may fail; the page still gets its language. */
    function attempt(work) {
        try {
            return work();
        }
        catch (error) {
            console.error(error);
            return undefined;
        }
    }
    function show() {
        // Only when it differs, so that nothing watching the attribute is woken for nothing.
        if (root && root.lang !== snapshot.language)
            root.lang = snapshot.language;
    }
    function update() {
        const next = choose();
        if (next.language === snapshot.language && next.from === snapshot.from && next.suggestion === snapshot.suggestion)
            return;
        snapshot = next;
        show();
        for (const listener of [...listeners]) {
            try {
                listener();
            }
            catch (error) {
                console.error(error); // a broken listener must not keep the others from hearing
            }
        }
    }
    const unwatch = storage.watch?.((language) => {
        saved = language;
        update();
    });
    const follow = typeof window !== 'undefined' && options.wanted === undefined;
    if (follow)
        window.addEventListener('languagechange', update);
    return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
        set(language) {
            if (!options.available.includes(language))
                return;
            saved = language;
            update();
            attempt(() => storage.save(language));
        },
        dispose() {
            unwatch?.();
            if (follow)
                window.removeEventListener('languagechange', update);
            listeners.clear();
        },
    };
}
