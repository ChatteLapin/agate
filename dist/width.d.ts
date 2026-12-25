/**
 * Narrows text for a space of a fixed width. Full-width letters, digits and symbols (U+FF01–FF5E) become ASCII,
 * the full-width space a normal space, and katakana half-width with the long vowel mark, the middle dot and
 * the Japanese full stop, comma and corner brackets. Kanji, hiragana and what is already half-width stay;
 * so do katakana with no half-width form (ヵ, ヶ). A combining voicing mark goes with its kana.
 *
 * A voiced kana becomes two characters (ガ → ｶﾞ): narrower, but longer, so measure width, not length.
 * For display and print only: do not store the result in place of the original.
 */
export declare function toHalfWidth(text: string): string;
export interface WidthOptions {
    /**
     * Characters that are full width in most Japanese fonts and narrow elsewhere: … ① ○ → × α.
     * Some accented Latin letters are among them too (é, ü).
     * `'wide'` counts them as 2, `'narrow'` (the default) as 1.
     */
    ambiguous?: 'narrow' | 'wide';
}
export interface TruncateOptions extends WidthOptions {
    /** Put where the text was cut. `'…'` by default; `''` for none. Its width counts too. */
    ellipsis?: string;
}
/**
 * The width of one line of text in half-width cells: 1 for a letter or a half-width kana, 2 for kanji, kana and emoji,
 * 0 for combining marks and controls. It is for fixed-width places (labels, plain-text tables, terminals),
 * and an estimate anywhere else: in a proportional font, only the page can tell the real width.
 */
export declare function textWidth(text: string, options?: WidthOptions): number;
/**
 * Cuts text to fit `maxWidth` half-width cells, with "…" where it was cut. Text that fits comes back as it is.
 * A character is never split, and spaces before the ellipsis are dropped,
 * so the result can be narrower than `maxWidth`, never wider.
 * Where not even the ellipsis fits, the text is cut without it.
 */
export declare function truncate(text: string, maxWidth: number, options?: TruncateOptions): string;
export interface ClipOptions {
    /**
     * What the limit counts.
     * `'utf16'` (the default): as `text.length` and the `maxlength` of an input do.
     * `'codepoint'`: Unicode characters, as many databases count a text column.
     * `'byte'`: bytes of UTF-8.
     * `'grapheme'`: characters as people see them; one can be many of the others.
     */
    unit?: 'utf16' | 'codepoint' | 'byte' | 'grapheme';
    /** Put where the text was cut. `'…'` by default; `''` for none. It counts too. */
    ellipsis?: string;
}
/**
 * Cuts text to a length limit, such as that of a message or a field, with "…" where it was cut. Text that fits comes back as it is.
 * Unlike `slice`, it never splits a character: half an emoji is broken text, which some places refuse.
 * The result can be shorter than `max`, never longer. Where not even the ellipsis fits, the text is cut without it.
 */
export declare function clip(text: string, max: number, options?: ClipOptions): string;
