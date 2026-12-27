/** The texts of one language: a flat or nested object. Arrays count too, by position. */
export type Translations = object;
export type TranslationProblem = 
/** Another language has this key; this one does not. */
{
    kind: 'missing';
    language: string;
    key: string;
}
/** The key is there with nothing in it, while another language has a text. */
 | {
    kind: 'empty';
    language: string;
    key: string;
}
/** The placeholders are not those of `comparedTo`: some are left out (`missing`), some are not known there (`extra`). */
 | {
    kind: 'placeholders';
    language: string;
    key: string;
    comparedTo: string;
    missing: string[];
    extra: string[];
}
/** Tags without a partner, as `<b>` (never closed) or `</b>` (never opened). */
 | {
    kind: 'markup';
    language: string;
    key: string;
    tags: string[];
}
/** Letters that belong to another of the languages, as `保存` in an English text: probably never translated. */
 | {
    kind: 'letters';
    language: string;
    key: string;
    letters: string[];
};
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
/**
 * The names in braces, as `checkTranslations` reads them by default; for adding to them in a reader of your own.
 * In an ICU choice the branches are texts of their own: in `one {item}`, `item` is not a name.
 * Quotes mean nothing here: `'{name}'` has a name. For ICU messages see `icuPlaceholders`.
 */
export declare function bracePlaceholders(text: string): Set<string>;
/**
 * The same for libraries that show ICU messages (FormatJS, Lingui, next-intl …), where a quote before a brace turns the
 * brace into plain text: `'{name}'` is shown as {name}, never as the value. Pass it as `placeholders`.
 */
export declare function icuPlaceholders(text: string): Set<string>;
/**
 * Compares the texts of every language and returns what does not match, by key and then by language; `[]` when all is well.
 * `languages` holds one object per language: `{ ja, en }`. The first language that has a text for a key is the one the
 * placeholders of the others are compared to, so put the language you write in first.
 * Values that are not text (numbers, functions) only have to be there.
 */
export declare function checkTranslations(languages: Readonly<Record<string, Translations>>, options?: TranslationCheckOptions): TranslationProblem[];
