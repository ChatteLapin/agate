"use strict";
// Ruby: small readings over (or beside) the characters they belong to. No DOM needed.
// How a reading is marked inside a text differs between products, so there is no default: the caller says how to read it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.rubyCss = void 0;
exports.rubyRuns = rubyRuns;
exports.rubyText = rubyText;
exports.rubyHtml = rubyHtml;
const isBlank = (ruby) => ruby !== null && (typeof ruby === 'string' ? ruby : ruby.join('')).trim() === '';
/** The text in runs, with and without a reading. Joined, their `text` is the text without the marks. */
function rubyRuns(text, markup) {
    if (typeof markup === 'function')
        return [...markup(text)].map((run) => (isBlank(run.ruby) ? { text: run.text, ruby: null } : run));
    const runs = [];
    const add = (plain) => {
        const last = runs.at(-1);
        if (plain === '')
            return;
        if (last?.ruby === null)
            last.text += plain;
        else
            runs.push({ text: plain, ruby: null });
    };
    let done = 0;
    for (const match of text.matchAll(new RegExp(markup.source, markup.flags.includes('g') ? markup.flags : `${markup.flags}g`))) {
        const [base, ruby] = match.slice(1).filter((group) => group !== undefined);
        // Without a text to stand over it is not ruby: left as it was written. So is a text from outside the match, which would come twice.
        if (!base || ruby === undefined || !match[0].includes(base))
            continue;
        add(text.slice(done, match.index));
        done = match.index + match[0].length;
        if (isBlank(ruby))
            add(base);
        else
            runs.push({ text: base, ruby });
    }
    add(text.slice(done));
    return runs;
}
/** The text without marks and readings: for a page title, an `alt`, searching, or measuring the width. */
function rubyText(text, markup) {
    return rubyRuns(text, markup).map((run) => run.text).join('');
}
/**
 * Styles for `rubyHtml`: copying leaves the readings out, they take neither the tracking nor the leading of the text, and
 * where there is room between the lines (a `line-height` of about 1.8) they do not push them apart.
 */
// The negative margin takes off what browsers add above a reading (Safari the most), without moving it. Any more, and
// tight lines no longer grow: the readings then run into the line above.
exports.rubyCss = '.agate-ruby>rt{-webkit-user-select:none;user-select:none;letter-spacing:0;line-height:1;margin-block-start:-.8em}';
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text) => text.replace(/[&<>"]/g, (c) => ESCAPES[c]);
let segmenter;
/** As people count them: names use variants of a character, written with a selector after it. */
function characters(text) {
    segmenter ??= new Intl.Segmenter('ja', { granularity: 'grapheme' });
    return [...segmenter.segment(text)].map(({ segment }) => segment);
}
/**
 * The text as HTML with `<ruby>`, escaped. Takes plain text with marks: do not escape it first.
 * Where ruby is not supported, the reading follows in brackets: 漢字（かんじ）.
 */
function rubyHtml(text, markup, options = {}) {
    const html = options.html ?? escape;
    const pair = (base, ruby) => html(base) + (ruby.trim() === '' ? '<rt></rt>' : `<rp>（</rp><rt>${escape(ruby)}</rt><rp>）</rp>`);
    return rubyRuns(text, markup).map((run) => {
        if (run.ruby === null)
            return html(run.text);
        if (typeof run.ruby === 'string')
            return `<ruby class="agate-ruby">${pair(run.text, run.ruby)}</ruby>`;
        const readings = run.ruby;
        const each = characters(run.text);
        // One each, or it cannot be told which belongs where: then it is the reading of the whole.
        const inside = each.length === readings.length
            ? each.map((character, i) => pair(character, readings[i])).join('')
            : pair(run.text, readings.join(''));
        return `<ruby class="agate-ruby">${inside}</ruby>`;
    }).join('');
}
