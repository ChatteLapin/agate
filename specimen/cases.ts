// The texts of the specimen. Each case is shot as it is, in two versions of one font (see README.md).
//
// Marks are written as data-agate-typeset="…", the way the typesetting part will read them.
// The texts are written for this page. They name no product.
// Semantic HTML, as the parts are meant to be used: only text-in-div is a div on purpose.
// The vertical case sets writing-mode itself, so that /vertical is shot in the direction it is made for.

import { verticalHtml } from '../src/vertical.js';

export interface Case {
  /** File name of the shot. */
  readonly id: string;
  /** What to look at. */
  readonly look: string;
  /** Width of the page, in CSS pixels. */
  readonly width: number;
  readonly lang: 'ja' | 'en';
  readonly html: string;
}

const PROSE_JA = `
<h2>活字の大きさに名前があった頃</h2>
<p>新聞の株価欄や小さな広告は、5.5ポイントほどの活字で組まれていた。小さな字でも読めるように、職人は字と字のあいだ、行と行のあいだを一つずつ確かめた。「速く組む」ことより、「読める」ことが先にあった。</p>
<p>画面の文字は、だれでもすぐに出せる。けれど、ちょっとした行間の狭さや、行の頭に来てしまった「っ」や「ー」は、読む人の目をそのたびに止める。</p>
<ul>
  <li>行の終わりの句読点は、外へ少し出してもよい。</li>
  <li>和文と英数字（Web、2026年、A4など）の間は、空白を打たずに少しあける。</li>
</ul>`;

const HEADINGS = `
<h1>紙と画面のあいだに、ゆっくり読む時間を置く。</h1>
<h2>ちいさな「つ」や「ょ」が続くと、字の間があいて見える</h2>
<h3>小見出しは詰めずに、本文と同じ字送りで</h3>
<p data-agate-typeset="display">見出しのように大きく見せる一行（案内）</p>
<p>本文に戻る。見出しの下の段落は、ふつうの大きさで組む。</p>`;

const MIXED = `
<p>約物が続くところ：「『活字』という言葉」（古い言い方）。そのあとの、句点。</p>
<p>英字の名前 Agate Press や、数字の 1,234 円、<time datetime="12-22">12月22日</time>、<time>10:30</time>、ver. 2.10 が文の中に入る。</p>
<p>長い英単語 internationalization や URL の https://example.com/a/very/long/path/name が行の終わりに来たとき。</p>
<p>小書きの仮名が行の頭に来やすい並び：ちょっと、きゃっきゃっ、シャッター、ファーストフード、ヴィオラ。</p>`;

const TABLE_RUBY = `
<p><ruby>活字<rp>（</rp><rt>かつじ</rt><rp>）</rp></ruby>を<ruby>組<rp>（</rp><rt>く</rt><rp>）</rp></ruby>む人は、<em>読む人のために</em>字を並べた。</p>
<table>
  <caption>大きさの古い呼び名（およその値）</caption>
  <thead><tr><th scope="col">呼び名</th><th scope="col">ポイント</th></tr></thead>
  <tbody>
    <tr><th scope="row">agate</th><td>5.5</td></tr>
    <tr><th scope="row">nonpareil</th><td>6</td></tr>
    <tr><th scope="row">brevier</th><td>8</td></tr>
    <tr><th scope="row">long primer</th><td>10</td></tr>
  </tbody>
</table>`;

const PROSE_EN = `
<h2>When sizes of type had names</h2>
<p>Stock tables and small ads were set in type of about 5.5 points. So that such small print could still be read, the people who set it checked the room between letters and between lines, one by one. Being readable came before being quick.</p>
<p>On screens anyone can show text at once. Yet lines set a little too tight, or a word cut at the wrong place, stop the reader's eye every time.</p>`;

export const cases: readonly Case[] = [
  { id: 'prose-narrow', look: 'Line breaks, kana at the start of a line, punctuation at the end, the list', width: 360, lang: 'ja', html: `<article data-agate-typeset="prose">${PROSE_JA}</article>` },
  { id: 'prose-wide', look: 'The length of a line', width: 900, lang: 'ja', html: `<article data-agate-typeset="prose">${PROSE_JA}</article>` },
  { id: 'headings', look: 'Tracking of large headings (only with a font that has the data), where headings break', width: 560, lang: 'ja', html: `<article data-agate-typeset="prose">${HEADINGS}</article>` },
  { id: 'text-in-div', look: 'Text put straight into a div, with no p inside', width: 360, lang: 'ja', html: `<div data-agate-typeset="text">${PROSE_JA.replace(/<\/?(h2|p|ul|li)>/g, ' ').replace(/\s+/g, ' ').trim()}</div>` },
  { id: 'mixed', look: 'Runs of brackets, Latin and digits in Japanese, long words', width: 360, lang: 'ja', html: `<article data-agate-typeset="prose">${MIXED}</article>` },
  { id: 'table-ruby', look: 'Ruby, emphasis, digits in a table', width: 420, lang: 'ja', html: `<article data-agate-typeset="prose">${TABLE_RUBY}</article>` },
  { id: 'prose-en', look: 'English body and heading', width: 560, lang: 'en', html: `<article data-agate-typeset="prose">${PROSE_EN}</article>` },
  {
    id: 'vertical',
    look: 'Vertical heading: tracking, digits, brackets',
    width: 420,
    lang: 'ja',
    html: `<article style="display:flex;gap:2em;block-size:22em">
  <h1 data-agate-typeset="vertical" class="agate-one-line" style="writing-mode:vertical-rl">${verticalHtml('第24回 冬の(案内)')}</h1>
  <h2 data-agate-typeset="vertical" style="writing-mode:vertical-rl">${verticalHtml('ちいさな「つ」や「ょ」の字間')}</h2>
  <p data-agate-typeset="vertical" style="writing-mode:vertical-rl">${verticalHtml('縦に組んだ本文。2026年12月、A4の紙に、活字を組む。')}</p>
</article>`,
  },
];

/** Every character the cases show, for cutting the font down. */
export function specimenChars(): string {
  const text = cases
    .map((c) => c.html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
    .join('');
  // All printable ASCII as well, so a small edit in Latin needs no new font.
  let ascii = '';
  for (let code = 0x20; code < 0x7f; code++) ascii += String.fromCharCode(code);
  return [...new Set([...text + ascii])].filter((ch) => ch.trim() !== '' || ch === ' ').sort().join('');
}
