# Changelog

## 0.12.0 (2027-01-02)

- `fonts/close-kana.py`: for Japanese fonts with no data for tight setting. Makes a small WOFF2 of kana and punctuation with less room at their sides, and adds `halt` so that runs of brackets close up. Needs Python with fontTools; nothing else in agate does.
- README: how to set Japanese body text with no extra room between letters.

## 0.11.1 (2026-12-29)

- `/vertical`: one capital outside A–Z (`É`, `Ω`) and a currency sign with no number beside it (`二十 €`) stand. They were left on their side. `€20` stays one piece, as before.
- README: what to do when English in a Japanese font has no kerning.

## 0.11.0 (2026-12-27)

- `/date`: English and Korean, by `language: 'en'` or `'ko'` in `dates()` and `formatDuration()`: `Thu, Dec 24, 09:05`, `3 minutes ago`, `Fri, Dec 4 – Thu, Dec 10`, `1h 30m`. Japanese stays the default and is unchanged.

## 0.10.0 (2026-12-27)

- `/translations`: `checkTranslations` also reports letters that belong to another of the languages (`kind: 'letters'`), as 保存 left in an English text. Latin letters are fine everywhere. A test that expects `[]` may find something new: texts that are right as they are can be filtered out by key, and `{ letters: false }` turns the check off.

## 0.9.1 (2026-12-27)

- `typeset.css`: letters keep their true width (`text-rendering: geometricPrecision`). Chromium on Linux rounded the letters of web fonts to whole pixels, and the gaps between them came out uneven, most visibly in English at small sizes. Lines may break at a different place there.

## 0.9.0 (2026-12-25)

- `/translations`: `icuPlaceholders`, for libraries that show ICU messages: a name in quotes (`'{name}'`) is plain text there, so it does not count as a placeholder.

## 0.8.0 (2026-12-25)

- Every part also comes as CommonJS: `require` works, and TypeScript finds the types from a CommonJS project (`moduleResolution` `node10` or `node16`).

## 0.7.0 (2026-12-25)

- `/number`: `smallest` for large amounts, the smallest unit to show: with `万`, 12,345 is 1万, and an amount that does not reach the unit is shown whole.
- `/width`: `clip`, cutting text to a length limit (UTF-16 units, code points, UTF-8 bytes or graphemes) with "…", without splitting a character.

## 0.6.0 (2026-12-25)

- `/width`: `textWidth`, the width of text in half-width cells (Unicode 17), and `truncate`, cutting text to fit with "…" without splitting a character.
- `/number`: numbers and money as people write them in Japanese. `numbers()` gives `number` (1,234.5), `money` (¥1,234, 1,234円, €3,470.00), `percent` (12.3%), `large` and `largeMoney` (2億2700万, 2.3億), whole or in pieces. Decimal text from a database is read as it is and keeps every digit.
- `/date`: `year` also takes a number: the year is left out when it is that one, for a page about a chosen year.
- `/translations`: `checkTranslations({ ja, en })` compares the texts of a product's languages and lists the keys that are missing or empty in one of them, placeholders that differ, and tags that are not closed.
- `/language`: which language to show. `chooseLanguage` takes a saved choice, then the browser, then a default, and can suggest a language without moving the person there. `matchLanguage` and `parseAcceptLanguage` do the same work on a server. `createLanguage` keeps the choice and `<html lang>` in step, in every tab.
- `/room`: `roomHtml` keeps a label or a heading as large as its longest version, in any language or state, so nothing jumps when it changes. Styles only: nothing is measured, and only the shown text is on the page for searching, copying and reading aloud.
- `/ruby`: `rubyHtml` draws readings over the characters they belong to, for a whole word or for each character. How they are marked in the text is given by the caller. `rubyText` gives the text without them, and copying leaves them out.
- `/match`: a long text with many spaces no longer takes seconds (250,000 characters: 8 s before, a fraction of a second now). The results are the same.

## 0.5.0 (2026-12-24)

- `/date`: dates and times as people write them in Japanese. `dates({ timeZone })` gives `date` (12/24(木), with the year when it is another one), `dateTime`, `time`, `brief` for lists, `ago` (3分前) and `daysAgo` (昨日), `range`, and `key`, `dateTimeKey` and `today` for storing, comparing and form fields. The zone is always given, a date without a time never moves a day, and an empty or unreadable value shows nothing. `formatDuration` writes a length of time (1時間30分, or 1:30).

## 0.4.1 (2026-12-24)

Fixes from a full review.

- `/width`: `toHalfWidth` changes only what it narrows. It composed the whole text before, which swapped some kanji for another form (U+FA19 for U+795E, common in names).
- `/vertical`: keycap emoji (1️⃣) stay whole. `!` and `?` after a closing bracket or quote lie on their side when the Latin text before them does.
- typeset.css (prose): the top header row stays on one line also in a table with a `caption` or `colgroup`.

## 0.4.0 (2026-12-23)

- `/match`: `foldForSearch`, `searchVariants` and `findMatches`, for comparing text in search and marking what matched. The ranges are in the original text and never split a character.
- `/width`: `toHalfWidth`, for narrowing text to a fixed width (full-width ASCII, the full-width space, and katakana with Japanese marks).
- typeset.css (prose): tables, images and code blocks use the column's full width and never more. Cells wrap, the top header row does not; a `figure` around a table (or `data-agate-scroll`) scrolls sideways; images keep their proportions; code blocks wrap unless marked `data-agate-nowrap`; code gets no tracking.
- `/action` and `/files` moved to hedon (`@chattelapin/hedon`). They stay here unchanged until 1.0; change the import path to move. Their documentation is in hedon.
- Docs: Safari on iPhone sets vertical punctuation and brackets in their vertical shapes (checked on a device).

## 0.3.0 (2026-12-22)

- `/typeset.css`: Japanese and English text set for reading, by one mark (`data-agate-typeset` = `prose`, `text`, `display` or `vertical`). Room between lines and letters from the size of the type, tight large headings, line length, line-break rules, punctuation, emphasis, tables and ruby. One layer (`agate.typeset`) and no specificity: a rule of yours outside any layer, or in a later layer, wins. `sideEffects` now keeps the CSS when it is imported from JavaScript. Knobs: `--agate-air`, `--agate-track`, `--agate-head-track`, `--agate-measure`.
- Specimen (`npm run specimen`, `specimen/`): the same texts shot in Chromium and WebKit, with one font with and without the data for tight setting, compared with the last shots. For working on parts that draw text. Not in the package.
- Docs: agate keeps to text. What belongs here and what is planned is in `docs/scope.md`. `/action` and `/files` will move to a separate package for UI parts before 1.0. They stay here, unchanged, until then.

## 0.2.1 (2026-12-21)

- `/vertical`: `agate-one-line` for text that never wraps. With a web font, Chrome no longer sets two digits off the middle there.

## 0.2.0 (2026-12-20)

- `/vertical`: half-width letters, digits and brackets in vertical Japanese text

## 0.1.0 (2026-12-20)

- `/action`: a button that tells what it is doing
- `/files`: one entry for picked, dropped and pasted files
