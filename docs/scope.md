# What agate is for

agate helps text reach people: in which language it is shown, how it is set, and how it fits the space it is given. Almost every product shows text, so agate is meant to be used by all of them, on the web and, where no page is involved, in bots and on servers too.

The name is an old printer's size of type (see the README). It is about the care that makes small print readable, so agate keeps to text.

## The line

**In:** which language to show, how to set it, how to make it fit.

**Out:** what to say, and what to draw it with.

| In | Out |
|---|---|
| Choosing the language, and telling the page which one it is | The dictionaries and the wording |
| Checking that translations match | Routing and translation engines (a framework already does this) |
| Vertical text, typesetting, ruby | How a language switch looks |
| Room for the longest text, in every language | UI parts that are not about text |
| Width, truncation, and formats for numbers and dates | Date arithmetic, calendars and date pickers |

## What is here, and what is planned

| Part | State | What it does |
|---|---|---|
| `/vertical` | 0.2 | Half-width letters, digits and brackets in vertical Japanese text |
| `/typeset.css` | 0.3 | CSS for blocks of Japanese and English text: tracking, leading, line length, line-break rules, punctuation. It works with `/vertical`, which marks runs inside a line. |
| Closer kana (`fonts/close-kana.py`) | 0.12 | Makes a small font of kana and punctuation, set closer, from a font that has no data for tight setting. A script to run by hand when choosing a font, in Python; no part of agate depends on it. |
| Translation check (`/translations`) | 0.6 | Takes one plain object per language and reports keys that are missing or empty in one of them, placeholders that differ, and markup that is not closed. It does not depend on the file format or the library, so it can run in tests and on an admin page alike. |
| Language choice (`/language`) | 0.6 | Picks the language in order: a choice the person saved, then the browser, then a default. It can suggest a language without moving the person there. It keeps `<html lang>` in step, so `:lang()` rules and screen readers follow. |
| Room for every language (`/room`) | 0.6 | Keeps a label or heading as large as its longest version, in any language, so nothing jumps when the language or the state changes. |
| Ruby (`/ruby`) | 0.6 | Draws ruby. The markup that marks it in a dictionary differs between products, so the reader is passed in. |
| Matching text (`/match`) | 0.4 | Makes two texts comparable for search: full and half width, hiragana and katakana, case, spaces. Finds where a query matches, as ranges in the original text, so that combined characters and half-width voiced marks do not shift them. Drawing the highlight is the caller's. No DOM. |
| Width and truncation (`/width`) | half-width in 0.4, width and truncation in 0.6, length limits in 0.7 | Text width that counts East Asian wide characters, and cutting text to fit with "…", by width or by a length limit. Making text narrower by turning Latin, digits, signs and katakana half width, for labels of a fixed width. No DOM. |
| Dates and times (`/date`) | 0.5 | Ways of writing dates, times, ranges and how long ago in Japanese, English and Korean. The caller gives the time zone, the language (Japanese when left out) and the style. |
| Numbers and money (`/number`) | 0.6 | Japanese ways of writing numbers, money, percentages and large amounts by 万 and 億. The caller picks the style; the words are Japanese only. No DOM. |
| Term check | later | Takes a glossary from the caller and reports words translated in more than one way. agate holds no glossary. |

The order follows what products need now. A part is built when a product needs it, but the test for keeping it is the same as for anything here: would we keep it even if nobody used it for a while?

### Moved: `/action` and `/files`

`/action` (a button that tells what it is doing) and `/files` (one entry for picked, dropped and pasted files) are UI parts, not text. They moved to [hedon](https://github.com/ChatteLapin/hedon), the parts for good experience, and stay here unchanged until agate 1.0, when they are removed.

## How it is built

- **Two layers.** Parts with no DOM (checks, width, formats, language choice from given inputs) run anywhere, in Node and in bots. Parts that need the page (vertical text, typesetting, ruby, room for every language) are separate entry points.
- **One entry point per part.** Taking one part never loads another.
- **No runtime dependencies.** No framework. Hooks for React and the like are shown in the README, as for `/action`.
- **Generic words only.** This repository is public. The code and the docs name no product and describe no product's own rules. A rule one product prefers (a house style for punctuation, say) is passed in as an option. It is never the default.
- **Looks stay with the caller.** agate sets what reading needs (layout, spacing, direction) and leaves colour and decoration alone.

## Keeping it stable

Everything that shows text may come to depend on agate, so a mistake here shows up everywhere.

- Versions follow semver. Until 1.0 a breaking change raises the minor version, and the changelog says how to move.
- Text that looks wrong rarely fails a unit test. Each part that draws gets cases in the specimen (`specimen/`), shot in Chromium and WebKit and compared with the last shots.
- The browser tests that exist now run in both engines and stay that way.
