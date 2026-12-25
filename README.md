# agate

Parts that help text reach people: in which language it is shown, how it is set, and how it fits. No framework and no runtime dependencies. They set behaviour and layout; looks are yours. What belongs here and what is planned: [docs/scope.md](docs/scope.md).

*Agate* is an old printer's size of type, about 5.5 points: the small print of newspapers, set with care so that people could still read it. These parts are made in that spirit. We do not want to lean on efficient technology alone. We hope to bring back what good old paper did well, and to find ways of saying things that suit people and are easy to take in.

- **`/action`** (moved to [hedon](https://github.com/ChatteLapin/hedon); kept here unchanged until 1.0) — a button that tells what it is doing: "Removing the background…" → "Building…" → "Done" → back. It keeps its size, cannot be pressed twice, can be cancelled, and shows why it failed right below.
- **`/files`** (moved to hedon with `/action`) — one entry for files that are picked, dropped or pasted, with checks for type, size and count. Dropping beside the zone no longer makes the browser open the file.
- **`/vertical`** — half-width letters, digits and brackets in vertical Japanese text, set so that they read well. Nobody has to retype them in full width first.
- **`/match`** — comparing text for search: full and half width, hiragana and katakana, case and spaces are folded, and matches come back as ranges in the original text, ready to mark.
- **`/width`** — narrowing text for a fixed width, such as a printed label: half-width forms before cutting anything.
- **`/date`** — dates and times as people write them in Japanese: 12/24(木) 09:05, 3分前, 12/4(金)〜12/10(木).
- **`/language`** — which language to show: a saved choice, then the browser, then a default, with `<html lang>` kept in step.
- **`/typeset.css`** — Japanese and English text set for reading, by one mark: room between lines and letters, tight large headings, line length, line breaks and punctuation.

These are made for the products that use them, and grow with them. They are free to use, but support and answers to issues are not promised.

## Install

```bash
npm install https://codeload.github.com/ChatteLapin/agate/tar.gz/refs/tags/v0.5.0
```

ES modules with types. Not on npm.

## Button and files

`/action` and `/files` moved to [hedon](https://github.com/ChatteLapin/hedon), the parts for good experience, in its 0.1.0. They are the same code; their documentation is there. They stay here unchanged until agate 1.0. To move, change the import path only:

```diff
- import { createAction, attachAction } from '@chattelapin/agate/action';
+ import { createAction, attachAction } from '@chattelapin/hedon/action';
- import { attachFiles } from '@chattelapin/agate/files';
+ import { attachFiles } from '@chattelapin/hedon/files';
```

## Vertical text

In `writing-mode: vertical-rl` a browser lays half-width letters and digits on their side, and half-width brackets look cramped. The usual way out is to retype them in full width. This does it with styles alone, so the text stays as it was written: searching, copying and reading aloud get the original.

```ts
import { verticalCss, verticalHtml } from '@chattelapin/agate/vertical';

const page = `<style>.title { writing-mode: vertical-rl } ${verticalCss}</style>
<p class="title">${verticalHtml('JR架空線(24時間)運休!?')}</p>`;
```

| In the text | How it is set |
|---|---|
| Up to four capitals, also with one or two digits: `JR` `ATM` `A4` | one under another |
| One digit | standing |
| Two digits, `!?` `!!` | side by side in one cell |
| `!` `?` after Japanese | standing |
| `()` `[]` in Japanese text | with the room that full-width brackets have |
| Longer words, phrases, three digits or more, `12/20`, `24%` | left on their side |

- No DOM is needed. It works on a server as well.
- `verticalHtml` takes plain text and returns escaped HTML. Do not escape the text first.
- Use it for vertical text only. In horizontal text the brackets would get room too.
- Give titles, labels and spines that never wrap `class="agate-one-line"`. Two digits then stay in the middle of the line with a web font too; without it, Chrome may leave them a little to the side when a font for Latin arrives after the page is shown. It also sets `white-space: nowrap`.
- In text that wraps, Safari may start a line with the `、` that follows two digits.
- The parts are `<span>`s. A rule of yours like `.title span { display: block }` reaches them too: write `.title > span`.
- `verticalRuns(text)` gives the pieces, `[{ text, kind }]`, for building elements yourself.
- `verticalLength(text)` tells about how long the text gets, in em, without `letter-spacing`. Good enough to choose between one line and two.

## Matching text

```ts
import { findMatches, foldForSearch, searchVariants } from '@chattelapin/agate/match';

foldForSearch('ＡＢＣ　ｶﾀｶﾅ');      // 'abc かたかな'
findMatches('ｶﾞｲﾄﾞとガイド', 'がいど'); // [{ start: 0, end: 5 }, { start: 6, end: 9 }]
searchVariants('ｶﾀｶﾅ');            // ['カタカナ', 'かたかな']
```

- `foldForSearch(text)` folds for comparing: NFKC, katakana to hiragana, lower case, runs of spaces to one, trimmed. Fold both sides, then compare. The result is for comparing only: show and store the original.
- `findMatches(text, query)` gives where the query matches, as ranges in the original text (UTF-16 code units, for `slice`), in order and without overlaps. Folding changes length (ｶﾞ is two characters and folds to one; ㌔ folds to two), so the ranges come from a map kept while folding, not from positions in the folded text. A range covers whole characters as a reader sees them: a letter with its marks, a kana with its voicing mark, an emoji with its modifiers. Drawing the marks is yours; build them with DOM nodes, not by pasting HTML.
- `searchVariants(query)` is for a search that can only match the literal text, such as a database: the query as typed (NFKC), in hiragana and in katakana, without duplicates.
- Kanji and their readings are not matched, and the long vowel mark (ー) is kept.
- Characters are grouped with `Intl.Segmenter` where it exists; elsewhere, a character with the marks after it.

## Width

```ts
import { toHalfWidth } from '@chattelapin/agate/width';

toHalfWidth('ＡＢＣ　カタカナ・ガ'); // 'ABC ｶﾀｶﾅ･ｶﾞ'
```

- Full-width letters, digits and symbols become ASCII, the full-width space a normal space, and katakana half-width, with ー, ・, 。, 、, 「 and 」. Kanji, hiragana and what is already half-width stay, and so do katakana with no half-width form (ヵ, ヶ).
- NFKC goes the other way for kana, so this has its own table. Combining voicing marks are composed first.
- A voiced kana becomes two characters (ガ → ｶﾞ): narrower, but longer. Measure width, not length.
- For display and print only. Do not store the result in place of the original.

## Dates and times

```ts
import { dates, formatDuration } from '@chattelapin/agate/date';

const d = dates({ timeZone: 'Asia/Tokyo' }); // make it once and share it

d.date('2026-12-24');                 // '12/24(木)', and '2027/1/5(火)' in another year
d.dateTime('2026-12-24T00:05:00Z');   // '12/24(木) 09:05'
d.ago(post.createdAt);                // '3分前'
d.range('2026-12-04', '2026-12-10');  // '12/4(金)〜12/10(木)'
d.today();                            // '2026-12-24'
formatDuration(5_400_000);            // '1時間30分'
```

| | Shows |
|---|---|
| `date` | `12/24(木)`. The year when it is not this year |
| `dateTime` | `12/24(木) 09:05`. `{ seconds: true }` adds the seconds |
| `time` | `09:05` |
| `brief` | For lists: the time today, otherwise the date |
| `ago` | By the clock: `たった今` `3分前` `2時間前` `3日前`, the date from 7 days on, `3分後` ahead |
| `daysAgo` | By the calendar: `今日` `昨日` `3日前` `2か月前` `1年前`, `明日` `3日後` ahead |
| `range` | `12/4(金)〜12/10(木)`. `{ time: true }` adds the times; `{ endExclusive: true }` when the end is the day after the last. An empty side is open: `12/4(金)〜` |
| `key`, `today` | `2026-12-24`, for storing, comparing and `<input type="date">` |
| `dateTimeKey` | `2026-12-24T09:05`, for `<input type="datetime-local">` |

- Style: `weekday` is `paren` (12/24(木)), `plain` (12/24 木, for narrow tables) or `none`; `year` is `auto` (left out when it is this year), `always`, `never`, or a number (left out when it is that year, for a page about 2025). Set them once in `dates()`, or for one call.
- The time zone is always given. The machine's own zone changes nothing, so a server in UTC and a phone abroad show the same text.
- `2026-12-24` and `2026-12-24T09:05` are dates on the calendar and are shown as written. Text ending in `Z` or an offset, a `Date` and milliseconds are moments and are shown in the zone.
- Any other text (`12/24`, `Dec 24`) and dates that do not exist (`2026-02-31`) are unreadable, not guessed at. Those and empty values show nothing; give `fallback` to show something else.
- Give `now` in tests, and in pages built ahead of time: "this year" and "3分前" depend on it.
- Sort by `key` or the value, never by the text shown: `10/1` comes before `9/8`.
- The words are Japanese. For other languages use `Intl.DateTimeFormat`.

## Choosing the language

```ts
import { createLanguage } from '@chattelapin/agate/language';

const language = createLanguage({ available: ['en', 'ja', 'zh-Hant'] }); // the first is the default

language.getSnapshot();       // { language: 'ja', from: 'browser', suggestion: null }
language.set('en');           // the person chose: saved, shown, and <html lang="en">
language.subscribe(render);   // also when it is changed in another tab
```

In React: `useSyncExternalStore(language.subscribe, language.getSnapshot)`. The dictionaries, and how the switch looks, are yours.

The order is a saved choice, the browser, the default. Two cases where nobody is moved, and the other language comes as `suggestion` for you to offer:

- **Each language has its own address** (`/en/…`): give `page: 'en'`. That language is always kept, since the person followed a link to it. `set` then only saves the choice; go to the other address yourself.
- **The default comes first, whatever the browser says**: give `browser: 'suggest'`.

To turn a suggestion down for good, `set` the language being shown.

On a server the choosing is one call:

```ts
import { chooseLanguage, parseAcceptLanguage } from '@chattelapin/agate/language';

chooseLanguage({
  available: ['en', 'ja', 'zh-Hant'],
  saved: cookies.language,
  wanted: parseAcceptLanguage(request.headers['accept-language']),
}); // { language, from, suggestion }
```

- `en-GB` is served by `en` or `en-US`. Scripts are kept apart: `zh-TW` gets `zh-Hant` and never `zh-Hans`, also when the browser adds a plain `zh` after it. If you offer a plain `zh`, it serves both.
- Nothing is suggested to someone who can read what is shown: `en-US` is not offered on an `en-GB` page to a reader from Australia.
- The choice is kept in `localStorage` under `language`; `storage: localLanguageStorage('my-key')` for another name. To let the server see it, keep it in a cookie: give `storage` a `load` and a `save` of your own.
- When React renders on a server too, give `useSyncExternalStore` what the server chose as its third argument (`() => serverChoice`), so that the first render matches.

## Typesetting

CSS only. Import it once, then mark what should be set.

```css
@import "@chattelapin/agate/typeset.css";
```

With Tailwind or other layers, name the order first, before any import. The order is fixed where a layer first appears:

```css
@layer theme, base, agate, components, utilities;
@import "tailwindcss";
@import "@chattelapin/agate/typeset.css";
```

```html
<body data-agate-typeset="prose">          <!-- a page that is mostly writing: this one mark -->
<article data-agate-typeset="prose">       <!-- in an app: only the writing (article, section, aside, main…) -->
<p data-agate-typeset="display">           <!-- one line shown large, like a heading -->
<h1 data-agate-typeset="vertical">         <!-- vertical text -->
<div data-agate-typeset="text">            <!-- only where the markup is not yours: text from elsewhere, with no p -->
```

The parts are set by what the elements mean, so semantic HTML gets the most out of them. `prose` sets paragraphs, lists, definition lists, quotations, tables, captions and headings by their own elements: write `<p>`, `<ul>`/`<ol>`, `<dl>`, `<blockquote>`, `<table>` with `<th>`, `<figure>` with `<figcaption>`, and `<h1>`–`<h6>` in order, rather than `<div>`s styled to look like them. Emphasis is `<em>`, a title of a work `<cite>`, a reading `<ruby>` with `<rt>` and `<rp>`. Use `text` only when you cannot add the `<p>`s yourself.

| | What it does |
|---|---|
| Lines and letters | Room from the size of the type: more for small type, less for large |
| Large headings | Set tight to the shapes of kana, broken where the meaning breaks, lines balanced |
| Line length | Up to 38 characters in Japanese, 33em in English |
| Japanese and Latin | A little room between them, without typing a space |
| Punctuation and line breaks | Runs of brackets closed up; no small kana or ー at the start of a line |
| Emphasis | Not slanted in Japanese, a little bolder instead (as bold as around it in headings and bold text) |

Fonts, sizes and colours stay yours. Everything is in the layer `agate.typeset` with no specificity. A rule of yours outside any layer always wins, even `p { line-height: 1.5 }`; a rule in a layer wins when its layer comes after `agate` in the order above. Inside a mark, agate's values still win over `line-height` and `letter-spacing` inherited from outside.

Knobs, on the marked element or anywhere around it (`:root` for the whole page):

| | Default | |
|---|---|---|
| `--agate-air` | `1` | Room between lines in body text. `1.1` looser, `0.9` tighter |
| `--agate-track` | `0em` | Added to the room between letters in body text |
| `--agate-head-track` | by language | Room between letters in large headings and vertical text |
| `--agate-measure` | `38em`, `33em` in English | Longest line |

- In prose, tables, images and code blocks take the full width of the column, not the measure, and never more. Cells wrap, and a long word or URL may break anywhere; header cells in the top row stay on one line, so a narrow Japanese column does not end up one character per line. Images and video keep their proportions. Code blocks wrap and keep their line breaks and spaces; code gets no tracking.
- A table wider than the column needs a wrapper to scroll sideways (making the table itself scroll can take away its table role in some browsers). A `figure` around it does, or any element marked `data-agate-scroll`. Give it `tabindex="0"` so it can be scrolled by keyboard, and a name if it has no caption:

  ```html
  <figure tabindex="0">
    <table>…</table>
    <figcaption>Prices by month</figcaption>
  </figure>
  ```

- A code block that should not wrap (when columns must line up by eye): `<pre data-agate-nowrap tabindex="0">`. It scrolls sideways instead.
- Setting tight (`palt` across, `vpal` down) works only with a font that has the data for it. Fonts served for the web often lack it even when the original has it; cut your own subset to keep it. Without it the headings keep ordinary spacing.
- `vpal` has no effect in WebKit, which sets vertical text at ordinary spacing. `palt` is not used instead: it would set horizontal tightness down the line, and letters collide.
- Vertical text names `vert` with the other features. Playwright's WebKit on Linux (26.4) did not add it by itself, and 、。 and brackets came out in their horizontal shapes. Safari on iPhone sets them in their vertical shapes; naming `vert` keeps every engine the same.
- With `/vertical`, the pieces it marks get no tracking, and two digits set across get no vertical features.
- Write names set in a Latin font (product names and the like) with `letter-spacing: 0`.
- Do not type a half-width space after 、。 or a closing bracket. It shows once the punctuation is closed up.
- A browser that lacks a newer property ignores just that line.

## Development

Changes are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm ci
npm run type-check
npm test
npm run build && npm run test:browser   # needs: npx playwright install chromium
BROWSER=webkit npm run test:browser     # needs: npx playwright install webkit
npm run specimen                        # shots to compare, see specimen/README.md
```

`dist/` is committed, so a tag can be installed without a build step. If Playwright's WebKit needs a wrapper to start on your machine, give it as `AGATE_WEBKIT=/path/to/wrapper`.

MIT
