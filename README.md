# agate

Parts that help text reach people: in which language it is shown, how it is set, and how it fits. No framework and no runtime dependencies. They set behaviour and layout; looks are yours. What belongs here and what is planned: [docs/scope.md](docs/scope.md).

*Agate* is an old printer's size of type, about 5.5 points: the small print of newspapers, set with care so that people could still read it. These parts are made in that spirit. We do not want to lean on efficient technology alone. We hope to bring back what good old paper did well, and to find ways of saying things that suit people and are easy to take in.

- **`/action`** (moved to [hedon](https://github.com/ChatteLapin/hedon); kept here unchanged until 1.0) — a button that tells what it is doing: "Removing the background…" → "Building…" → "Done" → back. It keeps its size, cannot be pressed twice, can be cancelled, and shows why it failed right below.
- **`/files`** (moved to hedon with `/action`) — one entry for files that are picked, dropped or pasted, with checks for type, size and count. Dropping beside the zone no longer makes the browser open the file.
- **`/vertical`** — half-width letters, digits and brackets in vertical Japanese text, set so that they read well. Nobody has to retype them in full width first.
- **`/match`** — comparing text for search: full and half width, hiragana and katakana, case and spaces are folded, and matches come back as ranges in the original text, ready to mark.
- **`/width`** — fitting text into a fixed width, such as a printed label or a plain-text table: half-width forms first, then measuring, then cutting with "…".
- **`/date`** — dates and times as people write them in Japanese, English and Korean: 12/24(木) 09:05, 3分前, 12/4(金)〜12/10(木).
- **`/number`** — numbers and money as people write them in Japanese: ¥1,234, 1,234円, 2億2700万, ▲1,234.
- **`/translations`** — checking that the languages of a product match: missing keys, placeholders that differ, tags left open, letters of another language left in.
- **`/language`** — which language to show: a saved choice, then the browser, then a default, with `<html lang>` kept in step.
- **`/room`** — a label or heading as large as its longest version, so nothing jumps when the language or the state changes.
- **`/ruby`** — readings over the characters they belong to, however your texts mark them.
- **`/typeset.css`** — Japanese and English text set for reading, by one mark: room between lines and letters, tight large headings, line length, line breaks and punctuation.

These are made for the products that use them, and grow with them. They are free to use, but support and answers to issues are not promised.

## Install

```bash
npm install https://codeload.github.com/ChatteLapin/agate/tar.gz/refs/tags/v0.12.0
```

ES modules and CommonJS, both with types, so a CommonJS server or Jest can use every part too. Not on npm.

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
| One digit, one capital of any alphabet (`É` `Ω`), a currency sign with no number beside it (`二十 €`) | standing |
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
import { clip, textWidth, toHalfWidth, truncate } from '@chattelapin/agate/width';

toHalfWidth('ＡＢＣ　カタカナ・ガ'); // 'ABC ｶﾀｶﾅ･ｶﾞ'
textWidth('漢字ABC');              // 7
truncate('漢字かなカナ', 9);        // '漢字かな…'
clip('了解👍👍', 5);                 // '了解👍…'
```

`toHalfWidth(text)` narrows without losing anything:

- Full-width letters, digits and symbols become ASCII, the full-width space a normal space, and katakana half-width, with ー, ・, 。, 、, 「 and 」. Kanji, hiragana and what is already half-width stay, and so do katakana with no half-width form (ヵ, ヶ).
- NFKC goes the other way for kana, so this has its own table. Combining voicing marks are composed first.
- A voiced kana becomes two characters (ガ → ｶﾞ): narrower, but longer. Measure width, not length.
- For display and print only. Do not store the result in place of the original.

`textWidth(text)` counts half-width cells: 1 for a letter or a half-width kana, 2 for kanji, kana and emoji, 0 for combining marks and controls. `truncate(text, maxWidth)` cuts to fit that many cells.

- They are for places where characters have fixed widths: labels, plain-text messages and tables, terminals. In a proportional font the count is an estimate; on a page, let CSS cut the text (`text-overflow`, `line-clamp`).
- Characters like `…` `①` `○` `→` are full width in most Japanese fonts and narrow elsewhere (Unicode calls them ambiguous; some accented letters such as `é` are among them). They count as 1; pass `{ ambiguous: 'wide' }` when the place shows them full width.
- `truncate` never splits a character (`ｶﾞ`, a letter with its marks, a joined emoji), and drops spaces before the ellipsis, so the result can be narrower than asked, never wider. The ellipsis counts too. Change it with `{ ellipsis: '...' }`, or cut without one with `''`.
- One line at a time: a line break has no width.
- Limits given in characters or bytes are something else: use `clip`.

`clip(text, max)` cuts to a length limit, such as that of a message, a title or a database column. Like `truncate`, it never splits a character, where `slice` can leave half an emoji.

- `unit` says what the limit counts: `'utf16'` (the default, as `text.length` and `maxlength` do), `'codepoint'`, `'byte'` (UTF-8) or `'grapheme'` (characters as people see them).
- Not sure what a service counts? Text cut with the default is also within the same limit in code points or graphemes. Only a limit in bytes needs its own unit.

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
- To name the zone for readers abroad, add it yourself: `${d.dateTime(at)} JST`.

In English or Korean, give `language`. Everything else is the same:

| | `ja` (default) | `en` | `ko` |
|---|---|---|---|
| `date` | `12/24(木)` `2027/1/5(火)` | `Thu, Dec 24` `Tue, Jan 5, 2027` | `12/24(목)` `2027/1/5(화)` |
| `weekday: 'plain'` | `12/24 木` | `Thu Dec 24` | `12/24 목` |
| `dateTime` | `12/24(木) 09:05` | `Thu, Dec 24, 09:05` | `12/24(목) 09:05` |
| `ago` `daysAgo` | `3分前` `昨日` `明日` | `3 minutes ago` `yesterday` `tomorrow` | `3분 전` `어제` `내일` |
| `range` | `12/4(金)〜12/10(木)` | `Fri, Dec 4 – Thu, Dec 10` | `12/4(금)~12/10(목)` |
| `formatDuration(ms, { language })` | `1時間30分` | `1h 30m` | `1시간 30분` |

- Make one for each language: `const formats = { ja: dates({ timeZone, language: 'ja' }), en: dates({ timeZone, language: 'en' }) }`.
- English is written with the month's name, since 1/5 is January to some and May to others, and with a 24-hour clock.
- The words do not come from `Intl`, whose wording differs between browsers and versions, so a server and a browser show the same.
- For any other language use `Intl.DateTimeFormat`.

## Numbers and money

```ts
import { numbers } from '@chattelapin/agate/number';

const n = numbers({ fallback: () => '—' }); // make it once and share it

n.number('200.500');                     // '200.5'
n.money(1234);                           // '¥1,234'
n.money(-1234, { yen: '円', minus: '▲' }); // '▲1,234円'
n.money(3470, { currency: 'EUR' });      // '€3,470.00'
n.percent(0.123);                        // '12.3%'
n.large(227_000_000);                    // '2億2700万'
n.largeMoney(227_000_000, { units: 1 }); // '¥2.3億'
n.money(null);                           // '—'
```

| | Shows |
|---|---|
| `number` | `1,234.5`. Every digit there is, without zeros at the end |
| `money` | `¥1,234`, `€3,470.00`. Rounded to the currency's own digits; `{ digits: 2 }` for a unit price of ¥12.5 |
| `percent` | `12.3%`. Takes the ratio, 0.123 |
| `large` | `2億2700万`, by 万, 億, 兆 and 京, rounded to the last unit shown. `{ units: 1 }` gives `2.3億`, and `{ smallest: '万' }` shows nothing below 万 (`1万` for 12,345) |
| `largeMoney` | `¥2億2700万` |
| `largeParts`, `largeMoneyParts` | The same in pieces (`sign`, `currency`, `number`, `unit`), to set the units smaller than the digits |

- Style: `digits` is the most digits after the point, `fixed` keeps the zeros at the end, `group` turns the commas on or off (off by default for large amounts), `minus` is `-`, `▲` or `△`, and `plus` marks what is above zero, for differences.
- Text that is a plain decimal is read as it is, as databases send it (`200.000`), and keeps every digit however long it is.
- Rounding goes by the digits as written, a half away from zero: 1.005 to two digits is 1.01, where `toFixed` gives 1.00.
- Rounding moves on to the next unit: 199,999,999 is `2億`, never `1億10000万`. What rounds to zero has no sign.
- Any other text (`1,234`, `12abc`), `NaN` and infinity are unreadable, not guessed at. Those and empty values show nothing; give `fallback` to show something else.
- Yen, dollars, euros and pounds have their signs. Other currencies show their code (`CNY 88.00`), as ¥ alone would read as yen.
- The machine's language changes nothing. For other languages use `Intl.NumberFormat`.

## Checking translations

```ts
import { checkTranslations } from '@chattelapin/agate/translations';

checkTranslations({
  ja: { save: '保存', hello: '{name}さん、こんにちは', terms: '<a>規約</a>を読む' },
  en: { hello: 'Hello, {nmae}', terms: 'Read the <a>terms' },
});
// [
//   { kind: 'missing', language: 'en', key: 'save' },
//   { kind: 'placeholders', language: 'en', key: 'hello', comparedTo: 'ja', missing: ['name'], extra: ['nmae'] },
//   { kind: 'markup', language: 'en', key: 'terms', tags: ['<a>'] },
// ]
```

In a test it is one line: `assert.deepEqual(checkTranslations({ ja, en }), [])`. It returns a list and prints nothing, so a page for translators can show the same.

- Load the dictionaries yourself; any format will do once it is an object. Nested and flat ones are the same (`page.title`), and there can be any number of languages.
- Also reported: `empty`, a text left blank while another language has one. Null counts as missing.
- Put the language you write in first: the placeholders of the others are compared to it.
- Letters of another of the languages are reported too: `{ kind: 'letters', language: 'en', key: 'save', letters: ['保存'] }`, usually a text that was never translated. Latin letters are fine in every language. Korean with Chinese characters is reported when Japanese or Chinese is there. Where they belong, such as the name of a language in its own letters (`日本語`), filter by key, or turn it off with `{ letters: false }`. It needs the languages to be named by their tags (`ja`, `en`, `zh-Hant`).
- Placeholders are read as `{name}`, `{{name}}`, `%{name}`, `${name}` and ICU messages (`{count, plural, one {# file} other {# files}}`). They are compared by name; the order and how often are free. i18next's `$t(key)` is not read.
- With a library that shows ICU messages (FormatJS, Lingui, next-intl), pass `{ placeholders: icuPlaceholders }`. There `'{name}'` in quotes is shown as {name}, not as the value, and is easy to write by accident; a translation that does so is reported. A quote that is never closed hides everything after it, as in ICU itself; some libraries show it as a plain quote. The default takes quotes as plain characters, as i18next does.
- Written in another way: `{ placeholders: /%\d\$s/ }`, or a function that returns the names. It takes the place of the default; to add to it, call `bracePlaceholders`. This checks that the tags match across languages too: `{ placeholders: (text) => [...bracePlaceholders(text), ...(text.match(/<\w+/g) ?? [])] }`.
- `{ markup: false }` when the texts are never read as markup, so that `<b>` is just text. Left on, `Usage: open <file>` is reported, and rightly: a browser would not show `<file>`.
- Some keys are right to have in one language only, such as plural forms (`file_one`). Filter the list: `.filter((p) => !(p.kind === 'missing' && p.key.endsWith('_one')))`.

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

## Room for every language

"Save" becomes "保存中…" and the buttons beside it move. This keeps the place as large as the longest text it can show, in width and in lines.

```ts
import { roomCss, roomHtml } from '@chattelapin/agate/room';

const texts = { en: ['Save', 'Saving…'], ja: ['保存', '保存中…'] }; // or a plain list
const page = `<style>${roomCss}</style><button>${roomHtml('保存', texts, { lang: 'ja' })}</button>`;

// Later: change the first element inside, and nothing moves. When the language changes, change its `lang` too.
button.querySelector('.agate-room > :first-child').textContent = '保存中…';
```

In React, build the same elements:

```tsx
<span className="agate-room">
  <span lang={language}>{label}</span>
  {roomTexts(texts).map(({ text, lang }) => <span key={`${lang} ${text}`} lang={lang ?? undefined} data-agate-room={text} aria-hidden="true" />)}
</span>
```

- Nothing is measured. The browser lays every version out in the same cell, each in the font of its language, so it is right on the first paint and stays right when a web font arrives or the column gets narrower.
- Only the shown text is on the page. `textContent`, searching, copying and screen readers do not meet the others. In the middle of a sentence, copying puts a line break before and after it, so it is best for buttons, tabs and headings.
- Padding or a margin that you give to every `span` inside a button counts twice. `text-overflow: ellipsis` around it does not reach the text: put it on the first element inside, with `overflow: hidden`.
- `roomHtml` takes plain text and returns escaped HTML. Do not escape the text first.
- For a text with a number in it, give the longest it gets: `'999 files'`.
- It costs room: a short text sits in a long one's place. For a switch of language that reloads the page, one language's own states are enough: `texts.ja`.
- The size is that of the texts given. One that is not among them can still be larger.

## Ruby

```ts
import { rubyCss, rubyHtml, rubyText } from '@chattelapin/agate/ruby';

const marks = /\{([^{}|]+)\|([^{}]+)\}/; // {活字|かつじ}

const page = `<style>${rubyCss}</style><p>${rubyHtml('{活字|かつじ}を{組|く}む', marks)}</p>`;
rubyText('{活字|かつじ}を{組|く}む', marks); // '活字を組む', for a title, an alt or a search
```

There is no default for the marks, since every product has its own. Give a pattern: the first group that matched is the text, the second the reading. With more than one way of marking, separate them with `|`:

```ts
/｜([^《》]+)《([^《》]+)》|((?:[\p{Script=Han}々〆ヶ]\p{Variation_Selector}*)+)《([^《》]+)》/u // ｜お茶《おちゃ》 and 活字《かつじ》
```

A function that returns runs, `[{ text, ruby }]`, does what a pattern cannot. With a list as `ruby`, each character gets its own reading and a line can break between them:

```ts
import { rubyRuns } from '@chattelapin/agate/ruby';

const perCharacter = (text: string) => rubyRuns(text, /\{([^{}|]+)\|([^{}]+)\}/)
  .map((run) => (typeof run.ruby === 'string' && run.ruby.includes('|') ? { ...run, ruby: run.ruby.split('|') } : run)); // {活字|かつ|じ}
```

- `rubyHtml` takes plain text and returns escaped HTML. Do not escape the text first.
- In vertical text, `rubyHtml(text, marks, { html: verticalHtml })` sets the letters and digits as well. It sees the text in the pieces that ruby cuts it into, so a half-width bracket right beside ruby gets no room: use full-width ones there. Give a number one reading, not one for each digit.
- A reading of a whole word keeps the word on one line. For a long one, give each character its own.
- Copying gives the text without the readings. To have them copied too, leave `rubyCss` out.
- Lines stay evenly apart from a `line-height` of about 1.8. Below that, a line with ruby is a little taller than the others, so that readings keep clear of the line above. In Safari the first line of a block can be a few pixels taller.
- Screen readers differ: some read both the text and the reading.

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
| Gaps between letters | Even: letters of web fonts keep their true width where the browser would round it to whole pixels (Chromium on Linux) |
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
- A gothic font with no such data at all can look loose in body text, kana most of all. [`fonts/close-kana.py`](fonts/close-kana.py) makes a small WOFF2 (about 17 KB a weight) of its kana and punctuation with part of the room at their sides taken away, and adds the data that closes up runs of brackets (`halt`; without it in the font, `text-spacing-trim` does nothing). WebKit (26.4) does not have `text-spacing-trim` yet: kana come closer there too, but runs of brackets stay open. Name it first and the original after it. All kana are in, so new wording needs no new file. For horizontal text only. Mind the licence of the font: the SIL OFL allows changed copies, but not under a reserved name.

  ```bash
  python3 -m venv ve && ve/bin/pip install fonttools brotli
  ve/bin/python node_modules/@chattelapin/agate/fonts/close-kana.py Font-Regular.ttf kana-400.woff2   # --share 0.35: how much to take away
  ```

  ```css
  @font-face { font-family: 'Font Kana'; font-weight: 400; font-display: swap; src: url('./kana-400.woff2') format('woff2'); unicode-range: /* printed by the script */; }
  body { font-family: 'Font Kana', 'Font', sans-serif; }
  ```

- Body text gets a little room between letters, more the smaller the type. For none at any size in Japanese: `--agate-track: calc(0.045em - 0.07rem)`. Set it back to `0em` on English inside (`[lang='en']`), which starts from less.
- English set in a Japanese font may have no kerning (`kern`) at all: `font-kerning` cannot add what the font does not have, and `To`, `We`, `AV` come out with holes. Look at the font file, and if it is missing, name a font made for Latin first: `font-family: 'Latin Font', 'Japanese Font', serif`. Give that `@font-face` a `size-adjust` if its small letters look small beside the kana, and a `unicode-range` if marks that Japanese uses too (`…`, `“`) should stay with the Japanese font.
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
python3 fonts/close_kana_test.py        # needs: pip install fonttools brotli (in a venv)
npm run specimen                        # shots to compare, see specimen/README.md
```

`dist/` is committed, so a tag can be installed without a build step. If Playwright's WebKit needs a wrapper to start on your machine, give it as `AGATE_WEBKIT=/path/to/wrapper`.

MIT
