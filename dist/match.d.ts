/** A match in the original text, in UTF-16 code units: `text.slice(start, end)` is the matched part. */
export interface MatchRange {
    start: number;
    end: number;
}
/**
 * Folds text for comparing: NFKC, katakana to hiragana, lower case, runs of spaces to one space, trimmed.
 * Fold both the query and the text, then compare. Never show or store the result in place of the original.
 */
export declare function foldForSearch(text: string): string;
/**
 * For a search that can only match the literal text (a database, an API): the query as typed (NFKC, spaces
 * folded), in hiragana and in katakana, without duplicates. An empty query gives an empty list.
 */
export declare function searchVariants(query: string): string[];
/**
 * Where `query` matches in `text`, compared as `foldForSearch` does. The ranges are in the original text
 * (UTF-16 code units, for `slice`), from the start, in order and without overlaps. A range always covers
 * whole characters: when a match covers part of one that folds to several (㌔ → きろ), all of it is included.
 * An empty query gives an empty list. Drawing the marks is the caller's.
 */
export declare function findMatches(text: string, query: string): MatchRange[];
