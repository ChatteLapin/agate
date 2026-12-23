// Width of text. No DOM needed.
// For a space of a fixed width, such as a printed label: use half-width forms before cutting anything.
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
export function toHalfWidth(text) {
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
