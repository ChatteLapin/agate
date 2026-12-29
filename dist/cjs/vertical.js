"use strict";
// Half-width letters, digits and marks in vertical Japanese text (writing-mode: vertical-rl). No DOM needed.
// Left alone, a browser lays them on their side. Short ones read better standing:
// capitals one under another (JR), two digits side by side in one cell (24).
// Half-width brackets are right on their side, but cramped. They get the room that full-width ones have,
// so nobody has to retype them. The text itself is never changed.
Object.defineProperty(exports, "__esModule", { value: true });
exports.verticalCss = void 0;
exports.verticalRuns = verticalRuns;
exports.verticalHtml = verticalHtml;
exports.verticalLength = verticalLength;
// Two digits in one cell are set in a small horizontal box where text-combine-upright fails:
// - Safari copies U+FFFC in place of the digits (only Safari knows hanging-punctuation).
// - Chromium keeps them where they sat before a web font for Latin arrived: they end up off the middle.
// Not everywhere, because a line may break before "、" after such a box. So Chromium gets the box only in
// text that does not wrap (.agate-one-line). Without the height, Safari leaves the box out of the size around it.
const BOX = '{text-combine-upright:none;display:inline-block;writing-mode:horizontal-tb;height:1em;line-height:1;letter-spacing:0;text-indent:0}';
/**
 * Styles for `verticalHtml`. For vertical text only: in horizontal text the brackets would get room too.
 * Put `class="agate-one-line"` on titles and labels that never wrap: that also keeps two digits in place with web fonts.
 */
exports.verticalCss = '.agate-upright{text-orientation:upright}.agate-combine{text-combine-upright:all}' +
    '.agate-open{margin-inline-start:.5em}.agate-close{margin-inline-end:.5em}' +
    `.agate-one-line{white-space:nowrap}.agate-one-line .agate-combine${BOX}` +
    `@supports (hanging-punctuation:first){.agate-combine${BOX}}`;
// What belongs to a Latin word or a number, brackets and quotes aside. Full-width forms stand by themselves.
const WORD = String.raw `[!#-&*-;=?-Z\\^_a-z|~\u00a2-\u00a5\u00b0\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u036f\u0370-\u052f\u1e00-\u1eff\u2010-\u2013\u20a0-\u20cf]`;
// Words joined by spaces or an apostrophe are one phrase: in "ABC Store 24" nothing stands.
const PIECE = new RegExp(`[()[\\]]|${WORD}+(?:[ \\u00a0'\\u2019]+${WORD}+)*`, 'g');
const WORD_CHAR = new RegExp(WORD);
const NARROW = new RegExp(`^(?:${WORD}|[ -~\\u00a0])`);
// Next to these a bracket needs no room: they bring their own, or belong right beside it.
const NO_ROOM = '（）「」『』【】〔〕《》〈〉［］｛｝、。，．・';
const roomBefore = (c) => c !== '' && !/[\s()[\]]/.test(c) && !NO_ROOM.includes(c);
const roomAfter = (c) => c !== '' && !/[\s)\]]/.test(c) && !NO_ROOM.includes(c);
/** Brackets that belong to Japanese text: something full-width is inside or right outside the pair. */
function bracketKinds(text) {
    const kinds = new Map();
    // Spaces, line breaks, and the dashes, curly quotes and dots that Latin text uses too, tell nothing.
    const wide = (c) => c !== '' && !/[\s\u2010-\u2027]/.test(c) && !NARROW.test(c);
    const open = [];
    let lastWide = -1;
    for (let i = 0; i < text.length; i++) {
        const c = text.charAt(i);
        if (wide(c))
            lastWide = i;
        else if (c === '(' || c === '[')
            open.push(i);
        else if (c === ')' || c === ']') {
            const from = open.at(-1);
            if (from === undefined || text.charAt(from) !== (c === ')' ? '(' : '['))
                continue;
            open.pop();
            const before = text.charAt(from - 1);
            const after = text.charAt(i + 1);
            if (lastWide < from && !wide(before) && !wide(after))
                continue;
            if (roomBefore(before))
                kinds.set(from, 'open');
            if (roomAfter(after))
                kinds.set(i, 'close');
        }
    }
    return kinds;
}
function kindOf(phrase) {
    if (/^[!?]+$/.test(phrase))
        return phrase.length === 2 ? 'combine' : 'upright';
    if (/^\d\d$/.test(phrase))
        return 'combine';
    if (/^\d$/.test(phrase))
        return 'upright';
    // One capital of any alphabet (É, Ω; its accent may be a character of its own), or a currency sign with no number of its own (二十 €).
    if (/^(?:\p{Lu}\p{M}*|\p{Sc})$/u.test(phrase))
        return 'upright';
    // Capitals, also with one or two digits (A4, 2LDK). Long numbers with a unit (100V) stay as they are.
    return /^(?=.*[A-Z])(?!.*\d{3})[A-Z\d]{1,4}$/.test(phrase) ? 'upright' : 'plain';
}
/** Whether the text before a mark is Latin lying on its side: then the mark lies too. Brackets, quotes and dots in between tell nothing. */
function afterLying(text, at, stoodUntil) {
    let i = at - 1;
    while (i >= 0 && /[()[\]"'\u2018-\u201f\u2026.]/.test(text.charAt(i)))
        i--;
    return i >= stoodUntil && WORD_CHAR.test(text.charAt(i));
}
/** Cuts a text into runs and says how to set each. Joined together, the runs are the text again. */
function verticalRuns(text) {
    const runs = [];
    const brackets = bracketKinds(text);
    let end = 0;
    let stoodUntil = 0; // the end of the last letters or digits that stand
    const add = (at, piece, kind) => {
        if (kind === 'plain')
            return;
        if (at > end)
            runs.push({ text: text.slice(end, at), kind: 'plain' });
        runs.push({ text: piece, kind });
        end = at + piece.length;
    };
    for (const { 0: found, index } of text.matchAll(PIECE)) {
        if (/^[()[\]]/.test(found)) {
            add(index, found, brackets.get(index) ?? 'plain');
            continue;
        }
        // The digit of a keycap emoji (1️⃣) belongs to the marks after it.
        const piece = /[\ufe0e\ufe0f\u20e3]/.test(text.charAt(index + found.length)) ? found.slice(0, -1) : found;
        if (!piece)
            continue;
        // "JR!" is JR and a mark, but "Hello!" stays one word on its side.
        let cut = piece.length;
        while (cut > 0 && '!?'.includes(piece.charAt(cut - 1)))
            cut--;
        const kind = cut > 0 ? kindOf(piece.slice(0, cut)) : 'plain';
        if (cut > 0 && kind === 'plain')
            continue;
        if (cut > 0)
            stoodUntil = index + cut;
        else if (afterLying(text, index, stoodUntil))
            continue;
        add(index, piece.slice(0, cut), kind);
        if (cut < piece.length)
            add(index + cut, piece.slice(cut), kindOf(piece.slice(cut)));
    }
    if (end < text.length)
        runs.push({ text: text.slice(end), kind: 'plain' });
    return runs;
}
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** The text as HTML, escaped. Takes plain text: do not escape it first. Needs `verticalCss`. */
function verticalHtml(text) {
    return verticalRuns(text).map((r) => {
        const safe = r.text.replace(/[&<>"']/g, (c) => ENTITIES[c]);
        return r.kind === 'plain' ? safe : `<span class="agate-${r.kind}">${safe}</span>`;
    }).join('');
}
let segmenter;
/** About how long the text gets, in em. Letters on their side differ by font, and letter-spacing is not counted. */
function verticalLength(text) {
    segmenter ??= new Intl.Segmenter('ja', { granularity: 'grapheme' });
    let tenths = 0;
    for (const run of verticalRuns(text)) {
        if (run.kind === 'combine') {
            tenths += 10;
            continue;
        }
        if (run.kind === 'open' || run.kind === 'close') {
            tenths += 9;
            continue;
        }
        for (const { segment } of segmenter.segment(run.text)) {
            if (run.kind === 'upright')
                tenths += 10;
            else if (/^[ \u00a0]/.test(segment))
                tenths += 3;
            else if (/^[()[\]]/.test(segment))
                tenths += 4;
            else if (/^[\uff61-\uff9f]/.test(segment))
                tenths += 5 * segment.length; // half-width kana
            else
                tenths += NARROW.test(segment) ? 6 : 10;
        }
    }
    return tenths / 10;
}
