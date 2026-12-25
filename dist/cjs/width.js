"use strict";
// Width of text. No DOM needed.
// For a space of a fixed width, such as a printed label: use half-width forms before cutting anything.
Object.defineProperty(exports, "__esModule", { value: true });
exports.toHalfWidth = toHalfWidth;
exports.textWidth = textWidth;
exports.truncate = truncate;
exports.clip = clip;
const east_asian_width_js_1 = require("./east-asian-width.js");
const graphemes_js_1 = require("./graphemes.js");
// Full-width katakana and Japanese marks → half-width, built from the half-width block itself (U+FF61–FF9F).
// NFKC only goes the other way: it widens half-width katakana.
const HALF = new Map();
for (let code = 0xff61; code <= 0xff9f; code += 1) {
    const half = String.fromCharCode(code);
    const full = half.normalize('NFKC');
    if (full !== half && full.length === 1 && !HALF.has(full))
        HALF.set(full, half);
}
// The voicing marks: combining (from NFKC above) and spacing.
HALF.set('\u309B', '\uFF9E');
HALF.set('\u309C', '\uFF9F');
function kanaToHalf(c) {
    const direct = HALF.get(c);
    if (direct)
        return direct;
    // A voiced kana is a base and a mark: ガ → ｶﾞ. Ones whose base has no half-width form (ヸ, ヹ) stay.
    const [base, mark, ...rest] = c.normalize('NFD');
    if (base && mark && rest.length === 0) {
        const b = HALF.get(base);
        const m = HALF.get(mark);
        if (b && m)
            return b + m;
    }
    return c;
}
/**
 * Narrows text for a space of a fixed width. Full-width letters, digits and symbols (U+FF01–FF5E) become ASCII,
 * the full-width space a normal space, and katakana half-width with the long vowel mark, the middle dot and
 * the Japanese full stop, comma and corner brackets. Kanji, hiragana and what is already half-width stay;
 * so do katakana with no half-width form (ヵ, ヶ). A combining voicing mark goes with its kana.
 *
 * A voiced kana becomes two characters (ガ → ｶﾞ): narrower, but longer, so measure width, not length.
 * For display and print only: do not store the result in place of the original.
 */
function toHalfWidth(text) {
    let out = '';
    // Only kana and their marks are composed. NFC for the whole text would also swap some kanji for another form (U+FA19 → U+795E).
    for (const c of text.replace(/[\u3040-\u30ff][\u3099\u309a]/g, (kana) => kana.normalize('NFC'))) {
        const code = c.codePointAt(0);
        if ((code === 0x3099 || code === 0x309a) && !/[\uff66-\uff9d]$/.test(out)) {
            out += c; // the mark of something that stays as it is (hiragana)
            continue;
        }
        if (code >= 0xff01 && code <= 0xff5e)
            out += String.fromCharCode(code - 0xfee0);
        else if (code === 0x3000)
            out += ' ';
        else if ((code >= 0x3000 && code <= 0x30ff) || code === 0x309b || code === 0x309c)
            out += kanaToHalf(c);
        else
            out += c;
    }
    return out;
}
function parseRanges(table) {
    return table.split(' ').map((range) => {
        const [from = '', to = from] = range.split('-');
        return [parseInt(from, 16), parseInt(to, 16)];
    });
}
function inRanges(ranges, code) {
    let low = 0;
    let high = ranges.length - 1;
    while (low <= high) {
        const mid = (low + high) >> 1;
        const [from, to] = ranges[mid];
        if (code < from)
            high = mid - 1;
        else if (code > to)
            low = mid + 1;
        else
            return true;
    }
    return false;
}
// Read on first use: a page that only narrows text does not pay for the tables.
let wide;
let ambiguous;
// Shown as an emoji: an emoji with U+FE0F, a keycap, a flag, one with a skin tone, a sequence joined by U+200D.
const EMOJI = /^(?:\p{RI}{2}|(?![0-9#*])\p{Emoji}\uFE0F|[0-9#*]\uFE0F?\u20E3|\p{Emoji_Modifier_Base}\uFE0F?\p{Emoji_Modifier}|\p{Extended_Pictographic}.*\u200D)/su;
// Marks, controls, joiners and other characters that take no room of their own.
const NO_WIDTH = /^[\p{M}\p{Cc}\p{Cf}\u2028\u2029]$/u;
function graphemeWidth(grapheme, wideAmbiguous) {
    const first = grapheme.codePointAt(0);
    if (first >= 0x20 && first < 0x7f && grapheme.length === 1)
        return 1;
    if (EMOJI.test(grapheme))
        return 2;
    let width = 0;
    for (const c of grapheme) {
        const code = c.codePointAt(0);
        // A cell of its own, though it belongs to the character before: a half-width voicing mark, and the vowel am in Thai and Lao.
        if (code === 0xff9e || code === 0xff9f || code === 0x0e33 || code === 0x0eb3)
            width += 1;
        else if (width === 0 && !NO_WIDTH.test(c)) {
            const isWide = inRanges((wide ??= parseRanges(east_asian_width_js_1.WIDE)), code)
                || (wideAmbiguous && inRanges((ambiguous ??= parseRanges(east_asian_width_js_1.AMBIGUOUS)), code));
            width = isWide ? 2 : 1;
        }
    }
    return width;
}
/**
 * The width of one line of text in half-width cells: 1 for a letter or a half-width kana, 2 for kanji, kana and emoji,
 * 0 for combining marks and controls. It is for fixed-width places (labels, plain-text tables, terminals),
 * and an estimate anywhere else: in a proportional font, only the page can tell the real width.
 */
function textWidth(text, options = {}) {
    let width = 0;
    for (const g of (0, graphemes_js_1.graphemes)(text))
        width += graphemeWidth(g, options.ambiguous === 'wide');
    return width;
}
/** Cuts at the end of a character, so that the text and the ellipsis measure no more than `max`. Stops reading where the text no longer fits. */
function cutToFit(text, max, wanted, measure) {
    if (!(max > 0))
        return '';
    let wantedSize = 0;
    for (const g of (0, graphemes_js_1.graphemes)(wanted))
        wantedSize += measure(g);
    const ellipsis = wantedSize <= max ? wanted : '';
    const room = ellipsis ? max - wantedSize : max;
    let size = 0;
    let end = 0;
    let cut = 0; // the end of what fits beside the ellipsis
    for (const g of (0, graphemes_js_1.graphemes)(text)) {
        size += measure(g);
        if (size > max)
            return ellipsis ? text.slice(0, cut).trimEnd() + ellipsis : text.slice(0, cut);
        end += g.length;
        if (size <= room)
            cut = end;
    }
    return text;
}
/**
 * Cuts text to fit `maxWidth` half-width cells, with "…" where it was cut. Text that fits comes back as it is.
 * A character is never split, and spaces before the ellipsis are dropped,
 * so the result can be narrower than `maxWidth`, never wider.
 * Where not even the ellipsis fits, the text is cut without it.
 */
function truncate(text, maxWidth, options = {}) {
    const wideAmbiguous = options.ambiguous === 'wide';
    return cutToFit(text, maxWidth, options.ellipsis ?? '…', (g) => graphemeWidth(g, wideAmbiguous));
}
const COUNT = {
    utf16: (g) => g.length,
    codepoint: (g) => [...g].length,
    byte: (g) => {
        let bytes = 0;
        for (const c of g) {
            const code = c.codePointAt(0);
            bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
        }
        return bytes;
    },
    grapheme: () => 1,
};
/**
 * Cuts text to a length limit, such as that of a message or a field, with "…" where it was cut. Text that fits comes back as it is.
 * Unlike `slice`, it never splits a character: half an emoji is broken text, which some places refuse.
 * The result can be shorter than `max`, never longer. Where not even the ellipsis fits, the text is cut without it.
 */
function clip(text, max, options = {}) {
    const measure = Object.hasOwn(COUNT, options.unit ?? 'utf16') ? COUNT[options.unit ?? 'utf16'] : undefined;
    if (!measure)
        throw new RangeError('unit must be utf16, codepoint, byte or grapheme');
    return cutToFit(text, max, options.ellipsis ?? '…', measure);
}
