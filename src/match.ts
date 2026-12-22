// Comparing text for search, when the query and the text are written in different forms. No DOM needed.
// Full width and half width, hiragana and katakana, upper and lower case, and runs of spaces are folded
// to one form. The folded text is for comparing only: show and store the original.
// Kanji and their readings are not matched, and the long vowel mark (ー) is kept.

/** A match in the original text, in UTF-16 code units: `text.slice(start, end)` is the matched part. */
export interface MatchRange { start: number; end: number }

// Folding works on whole characters as a reader sees them (grapheme clusters): a letter with its combining
// marks, a half-width kana with its voicing mark, an emoji with its modifiers. So a range never splits one.
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
// Where Intl.Segmenter is missing: a character and the marks after it (half-width voicing marks count as marks).
const CLUSTER = /[^\p{M}\uFF9E\uFF9F][\p{M}\uFF9E\uFF9F]*|[\p{M}\uFF9E\uFF9F]+/gsu;

function clusters(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : text.match(CLUSTER) ?? [];
}

// Katakana to hiragana (ァ-ヶ, ヽヾ). ヷ-ヺ have no hiragana and stay.
function toHiragana(s: string): string {
  return s.replace(/[\u30A1-\u30F6\u30FD\u30FE]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

// Hiragana to katakana (ぁ-ゖ, ゝゞ).
function toKatakana(s: string): string {
  return s.replace(/[\u3041-\u3096\u309D\u309E]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

// Lower case one character at a time cannot tell a word-final sigma, so ς and σ are made one.
// NFC again after lower case, so that folding what was folded gives the same (J with a caron → ǰ).
function foldCluster(c: string): string {
  return toHiragana(c.normalize('NFKC')).toLowerCase().normalize('NFC').replace(/ς/g, 'σ');
}

const SPACE = /^\s+$/u;

interface Folded {
  text: string;
  /** For each code unit of `text`: where its part of the original starts and ends. */
  from: number[];
  to: number[];
}

// Folds `text` and keeps, for every code unit of the result, the span of the original it came from.
// A run of spaces becomes one space that stands for the whole run.
function foldWithMap(text: string): Folded {
  let out = '';
  const from: number[] = [];
  const to: number[] = [];
  let at = 0;
  for (const c of clusters(text)) {
    const start = at;
    at += c.length;
    const f = foldCluster(c);
    if (SPACE.test(f)) {
      if (out.endsWith(' ')) to[to.length - 1] = at;
      else {
        out += ' ';
        from.push(start);
        to.push(at);
      }
      continue;
    }
    out += f;
    for (let i = 0; i < f.length; i += 1) {
      from.push(start);
      to.push(at);
    }
  }
  return { text: out, from, to };
}

/**
 * Folds text for comparing: NFKC, katakana to hiragana, lower case, runs of spaces to one space, trimmed.
 * Fold both the query and the text, then compare. Never show or store the result in place of the original.
 */
export function foldForSearch(text: string): string {
  return foldWithMap(text).text.trim();
}

/**
 * For a search that can only match the literal text (a database, an API): the query as typed (NFKC, spaces
 * folded), in hiragana and in katakana, without duplicates. An empty query gives an empty list.
 */
export function searchVariants(query: string): string[] {
  const base = query.normalize('NFKC').replace(/\s+/gu, ' ').trim();
  if (!base) return [];
  return [...new Set([base, toHiragana(base), toKatakana(base)])];
}

/**
 * Where `query` matches in `text`, compared as `foldForSearch` does. The ranges are in the original text
 * (UTF-16 code units, for `slice`), from the start, in order and without overlaps. A range always covers
 * whole characters: when a match covers part of one that folds to several (㌔ → きろ), all of it is included.
 * An empty query gives an empty list. Drawing the marks is the caller's.
 */
export function findMatches(text: string, query: string): MatchRange[] {
  const q = foldForSearch(query);
  if (!q) return [];
  const t = foldWithMap(text);
  const out: MatchRange[] = [];
  let i = t.text.indexOf(q);
  while (i !== -1) {
    const range = { start: t.from[i]!, end: t.to[i + q.length - 1]! };
    const last = out[out.length - 1];
    // Two matches inside one character that folds to several (ⅫⅫ, say) would give the same range twice.
    if (last && range.start < last.end) {
      if (range.end > last.end) last.end = range.end;
    } else out.push(range);
    i = t.text.indexOf(q, i + q.length);
  }
  return out;
}
