"use strict";
// Checking that the translations of a product match each other. No DOM needed, and no dictionary file is read:
// the caller loads its own, whatever the format, and passes plain objects.
Object.defineProperty(exports, "__esModule", { value: true });
exports.bracePlaceholders = bracePlaceholders;
exports.icuPlaceholders = icuPlaceholders;
exports.checkTranslations = checkTranslations;
// `{{- name}}` is i18next's way of saying that the value is not escaped.
const NAME = /\s*(?:-\s*)?([\p{L}\p{N}_$][\p{L}\p{N}_$.-]*)\s*([,}])/uy;
const CHOICE = /\s*(plural|select|selectordinal)\s*,/y;
/** Where the quoted part that starts at `at` ends: its last quote, or the end of the text when it is never closed. */
function quoteEnd(text, at) {
    for (let i = at + 1; i < text.length; i++) {
        if (text[i] !== "'")
            continue;
        if (text[i + 1] !== "'")
            return i;
        i++;
    }
    return text.length;
}
function namesInBraces(text, quotes) {
    const names = new Set();
    const open = [];
    for (let i = 0; i < text.length; i++) {
        const inside = open.at(-1) ?? 'text';
        if (quotes && text[i] === "'") {
            const next = text[i + 1];
            if (next === "'")
                i++;
            else if (next === '{' || next === '}' || inside === 'format' || (next === '#' && inside === 'pluralText'))
                i = quoteEnd(text, i);
            continue;
        }
        if (text[i] === '}')
            open.pop();
        if (text[i] !== '{')
            continue;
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
        names.add(name[1]);
        i = NAME.lastIndex - 1;
        if (name[2] === '}')
            continue;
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
function bracePlaceholders(text) {
    return namesInBraces(text, false);
}
/**
 * The same for libraries that show ICU messages (FormatJS, Lingui, next-intl …), where a quote before a brace turns the
 * brace into plain text: `'{name}'` is shown as {name}, never as the value. Pass it as `placeholders`.
 */
function icuPlaceholders(text) {
    return namesInBraces(text, true);
}
function placeholderReader(option) {
    if (option === false)
        return null;
    if (option === undefined)
        return bracePlaceholders;
    if (typeof option === 'function')
        return (text) => new Set(option(text));
    const pattern = new RegExp(option.source, option.flags.includes('g') ? option.flags : `${option.flags}g`);
    return (text) => new Set(Array.from(text.matchAll(pattern), (m) => m[1] ?? m[0]));
}
// A name does not end in a colon, so that `<https://example.com>` is not a tag.
const TAG = /<(\/?)([A-Za-z](?:[\w:.-]*\w)?|\d+)((?:[\s/](?:[^<>"']|"[^"]*"|'[^']*')*)?)>/g;
// Tags that never have a closing one in HTML.
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
function unpairedTags(text) {
    const open = [];
    const count = new Map();
    const found = [];
    const take = () => {
        const last = open.pop();
        count.set(last.name, count.get(last.name) - 1);
        return last;
    };
    for (const { 1: slash, 2: name = '', 3: rest = '', index: at } of text.matchAll(TAG)) {
        if (!slash) {
            if (rest.endsWith('/') || VOID.has(name.toLowerCase()))
                continue;
            open.push({ name, at });
            count.set(name, (count.get(name) ?? 0) + 1);
        }
        else if (count.get(name)) {
            // Whatever was opened inside and is still open was not closed in time.
            for (let last = take(); last.name !== name; last = take())
                found.push({ tag: `<${last.name}>`, at: last.at });
        }
        else {
            found.push({ tag: `</${name}>`, at });
        }
    }
    for (const { name, at } of open)
        found.push({ tag: `<${name}>`, at });
    return found.sort((a, b) => a.at - b.at).map(({ tag }) => tag);
}
const SCRIPTS = {
    Jpan: ['Han', 'Hiragana', 'Katakana'],
    Hans: ['Han'],
    Hant: ['Han'],
    Kore: ['Hangul'], // Chinese characters are allowed in Korean, but hardly found in a product
    Latn: [], // names, units and codes are written in it everywhere
};
/** The scripts a language is written in; null when its name says nothing. */
function scriptsOf(language) {
    try {
        const { script } = new Intl.Locale(language).maximize();
        if (script === undefined)
            return null;
        if (!SCRIPTS[script])
            new RegExp(`\\p{Script=${script}}`, 'u'); // throws on one without letters of its own, such as `Latf`
        return SCRIPTS[script] ?? [script];
    }
    catch {
        return null;
    }
}
/** For each language, a pattern for the letters that others of the languages use and it does not. */
function foreignLetters(languages) {
    const scripts = new Map(languages.map((language) => [language, scriptsOf(language)]));
    const used = new Set([...scripts.values()].flatMap((own) => own ?? []));
    const patterns = new Map();
    for (const [language, own] of scripts) {
        const others = own && [...used].filter((script) => !own.includes(script));
        if (!others?.length)
            continue;
        const letters = others.map((script) => `\\p{Script=${script}}`).join('');
        // The long vowel mark belongs to no script of its own.
        patterns.set(language, new RegExp(`[${letters}][${letters}\\p{M}ー]*`, 'gu'));
    }
    return patterns;
}
/** Not by comparing with `Object.prototype`: test runners hand over objects made in another realm. */
function isPlain(value) {
    const proto = Object.getPrototypeOf(value);
    return proto === null || Object.getPrototypeOf(proto) === null;
}
/** Every value by its path (`page.title`). null and undefined are the same as not being there. */
function flatten(value, path, into, inside) {
    if (value === null || value === undefined)
        return;
    const nested = typeof value === 'object' && (Array.isArray(value) || isPlain(value));
    if (!nested || inside.has(value)) {
        into.set(path, value);
        return;
    }
    inside.add(value);
    for (const [key, child] of Object.entries(value))
        flatten(child, path === '' ? key : `${path}.${key}`, into, inside);
    inside.delete(value);
}
/**
 * Compares the texts of every language and returns what does not match, by key and then by language; `[]` when all is well.
 * `languages` holds one object per language: `{ ja, en }`. The first language that has a text for a key is the one the
 * placeholders of the others are compared to, so put the language you write in first.
 * Values that are not text (numbers, functions) only have to be there.
 */
function checkTranslations(languages, options = {}) {
    const placeholdersOf = placeholderReader(options.placeholders);
    const all = Object.entries(languages).map(([language, texts]) => {
        const values = new Map();
        flatten(texts, '', values, new Set());
        return { language, values };
    });
    const foreign = options.letters === false ? new Map() : foreignLetters(Object.keys(languages));
    const keys = new Set(all.flatMap(({ values }) => [...values.keys()]));
    const problems = [];
    const isEmpty = (value) => typeof value === 'string' && value.trim() === '';
    for (const key of keys) {
        const filled = all.some(({ values }) => values.has(key) && !isEmpty(values.get(key)));
        let first;
        for (const { language, values } of all) {
            const value = values.get(key);
            if (value === undefined) {
                problems.push({ kind: 'missing', language, key });
                continue;
            }
            if (typeof value !== 'string')
                continue;
            if (isEmpty(value)) {
                if (filled)
                    problems.push({ kind: 'empty', language, key });
                continue;
            }
            const names = placeholdersOf?.(value);
            if (names) {
                if (!first) {
                    first = { language, names };
                }
                else {
                    const { names: expected, language: comparedTo } = first;
                    const missing = [...expected].filter((name) => !names.has(name));
                    const extra = [...names].filter((name) => !expected.has(name));
                    if (missing.length || extra.length)
                        problems.push({ kind: 'placeholders', language, key, comparedTo, missing, extra });
                }
            }
            if (options.markup !== false) {
                const tags = unpairedTags(value);
                if (tags.length)
                    problems.push({ kind: 'markup', language, key, tags });
            }
            const pattern = foreign.get(language);
            if (pattern) {
                // The name of a placeholder is never shown.
                const letters = [...new Set(value.match(pattern))].filter((run) => !names?.has(run));
                if (letters.length)
                    problems.push({ kind: 'letters', language, key, letters });
            }
        }
    }
    return problems;
}
