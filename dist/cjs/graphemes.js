"use strict";
// Whole characters as a reader sees them (grapheme clusters): a letter with its combining marks,
// a half-width kana with its voicing mark, an emoji with its modifiers. Shared by the parts; not an entry point.
Object.defineProperty(exports, "__esModule", { value: true });
exports.graphemes = graphemes;
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
// Where Intl.Segmenter is missing: close to it for what is common. A flag; Hangul written in parts; or a character
// with its marks, skin tone and half-width voicing marks, and the emoji joined to it.
const CLUSTER = /\p{RI}{2}|[\u1100-\u115F\uA960-\uA97C]+[\u1160-\u11FF\uD7B0-\uD7FB]*\p{M}*|[^\p{M}\p{Emoji_Modifier}\uFF9E\uFF9F](?:[\p{M}\p{Emoji_Modifier}\uFF9E\uFF9F]|\u200D\p{Extended_Pictographic})*|[\p{M}\p{Emoji_Modifier}\uFF9E\uFF9F]+/gsu;
/** One at a time, so that a long text is read only as far as needed. */
function* graphemes(text) {
    if (segmenter)
        for (const s of segmenter.segment(text))
            yield s.segment;
    else
        for (const m of text.matchAll(CLUSTER))
            yield m[0];
}
