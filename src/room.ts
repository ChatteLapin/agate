// Room for every version of a text: a label keeps the size of its longest one, so nothing jumps when the language or
// the state changes. No DOM needed, and nothing is measured: every version is laid out in one grid cell, unseen, in the
// font of its own language. So it is right on the first paint, and stays right when a web font arrives or the width changes.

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
export const roomCss =
  // Never wider than its place, so that a short text in the middle or at the end does not go out of sight with a long one.
  // Class names twice: ordinary rules like `.button span { display: block }` and `[aria-hidden] { display: none }` must not win.
  '.agate-room.agate-room:not([hidden]){display:inline-grid;grid-template-columns:minmax(auto,100%);align-items:baseline;max-inline-size:100%}' +
  // Lines under and through the text stop at a grid, and an indent would count twice.
  '.agate-room,.agate-room>*{text-decoration:inherit}.agate-room.agate-room>:not([hidden]){display:block;grid-area:1/1;text-indent:0}' +
  '.agate-room.agate-room>[data-agate-room]{visibility:hidden}.agate-room>[data-agate-room]::before{content:attr(data-agate-room)}';

/** Each text once per language, for building the elements yourself. Empty ones take no room and are left out. */
export function roomTexts(texts: RoomTexts): RoomText[] {
  const isList = (value: RoomTexts | string | readonly string[]): value is readonly string[] => Array.isArray(value);
  const groups: [string | null, readonly string[]][] = isList(texts)
    ? [[null, texts]]
    : Object.entries(texts).map(([lang, value]) => [lang, typeof value === 'string' ? [value] : value]);
  return groups.flatMap(([lang, list]) => [...new Set(list)].filter((text) => text.trim() !== '').map((text) => ({ text, lang })));
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ESCAPES[c]!);

/**
 * `shown` as HTML, with room for all of `texts`. Takes plain text and escapes it. Needs `roomCss`.
 * `lang` is the language of `shown`, and of all of them when `texts` is a list.
 * To show another text later, change the text of the first element inside, and its `lang` with the language; the rest stays.
 */
export function roomHtml(shown: string, texts: RoomTexts, options: { lang?: string | undefined } = {}): string {
  const lang = (value: string | null | undefined) => (value ? ` lang="${escape(value)}"` : '');
  const unseen = roomTexts(texts).map((one) => `<span${lang(one.lang ?? options.lang)} data-agate-room="${escape(one.text)}" aria-hidden="true"></span>`);
  return `<span class="agate-room"><span${lang(options.lang)}>${escape(shown)}</span>${unseen.join('')}</span>`;
}
