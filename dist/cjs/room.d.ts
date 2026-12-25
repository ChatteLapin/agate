/** Every text a place can show: a list, or by language, `{ en: ['Save', 'Saving…'], ja: ['保存', '保存中…'] }`. */
export type RoomTexts = readonly string[] | Readonly<Record<string, string | readonly string[]>>;
export interface RoomText {
    text: string;
    /** null when the texts were given as a list. */
    lang: string | null;
}
/**
 * Styles for `roomHtml`. The unseen texts are written by the style sheet, so `textContent`, searching and screen readers
 * get only the text that is shown. They share a baseline, so that fonts of other languages do not move it.
 */
export declare const roomCss: string;
/** Each text once per language, for building the elements yourself. Empty ones take no room and are left out. */
export declare function roomTexts(texts: RoomTexts): RoomText[];
/**
 * `shown` as HTML, with room for all of `texts`. Takes plain text and escapes it. Needs `roomCss`.
 * `lang` is the language of `shown`, and of all of them when `texts` is a list.
 * To show another text later, change the text of the first element inside, and its `lang` with the language; the rest stays.
 */
export declare function roomHtml(shown: string, texts: RoomTexts, options?: {
    lang?: string | undefined;
}): string;
