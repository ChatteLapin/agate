/**
 * The first of `wanted` that can be served from `available`, as written there; `undefined` when none can.
 * For each: the same tag, then the same language and script (the same region if there is one, else the language without
 * a region, else the first in the list). So `en-GB` gets `en`, and `zh-TW` gets `zh-Hant`, not `zh-Hans`.
 * A language alone (`zh`), on either side, goes with any script when there is nothing closer.
 */
export declare function matchLanguage<T extends string>(wanted: string | readonly string[], available: readonly T[]): T | undefined;
/** The languages of an `Accept-Language` header, the most wanted first. `*` and those with `q=0` are left out. */
export declare function parseAcceptLanguage(header: string | null | undefined): string[];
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
export declare function chooseLanguage<T extends string>(inputs: LanguageInputs<T>): LanguageChoice<T>;
/** Where the choice is kept. */
export interface LanguageStorage {
    load(): string | null | undefined;
    save(language: string): void;
    /** Tells when the choice was changed elsewhere, such as in another tab. Returns the way to stop. */
    watch?(changed: (language: string) => void): () => void;
}
/** Keeps the choice in `localStorage`, for all tabs. Where that is blocked nothing is kept, and nothing fails. */
export declare function localLanguageStorage(key?: string): LanguageStorage;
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
export declare function createLanguage<T extends string>(options: LanguageOptions<T>): Language<T>;
