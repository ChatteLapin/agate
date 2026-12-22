# agate

Parts that help text reach people: in which language it is shown, how it is set, and how it fits. No framework and no runtime dependencies. They set behaviour and layout; looks are yours. What belongs here and what is planned: [docs/scope.md](docs/scope.md).

*Agate* is an old printer's size of type, about 5.5 points: the small print of newspapers, set with care so that people could still read it. These parts are made in that spirit. We do not want to lean on efficient technology alone. We hope to bring back what good old paper did well, and to find ways of saying things that suit people and are easy to take in.

- **`/action`** (moving to a separate package for UI parts before 1.0) — a button that tells what it is doing: "Removing the background…" → "Building…" → "Done" → back. It keeps its size, cannot be pressed twice, can be cancelled, and shows why it failed right below.
- **`/files`** (moving with `/action`) — one entry for files that are picked, dropped or pasted, with checks for type, size and count. Dropping beside the zone no longer makes the browser open the file.
- **`/vertical`** — half-width letters, digits and brackets in vertical Japanese text, set so that they read well. Nobody has to retype them in full width first.
- **`/typeset.css`** — Japanese and English text set for reading, by one mark: room between lines and letters, tight large headings, line length, line breaks and punctuation.

These are made for ChatteLapin's own products. They are free to use, but support and answers to issues are not promised.

## Install

```bash
npm install https://codeload.github.com/ChatteLapin/agate/tar.gz/refs/tags/v0.3.0
```

ES modules with types. Not on npm.

## Button

`removeBackground`, `build`, `save` and `tell` stand for your own functions.

```ts
import { createAction, attachAction } from '@chattelapin/agate/action';

const make = createAction({
  labels: {
    idle: 'Make it from a photo',
    running: 'Starting…',
    steps: { cut: 'Removing the background…', build: 'Building…' },
    done: 'Done',
  },
  cancellable: true,
  errorText: (error) => 'Could not read the photo. Try another one.',
  run: async ({ step, signal, lock }, photo: File) => {
    step('cut');
    const cut = await removeBackground(photo, { signal });
    step('build');
    const model = await build(cut);
    lock(); // from here on it cannot be cancelled
    await save(model);
  },
});

attachAction(document.querySelector<HTMLElement>('#make')!, make, {
  cancelLabel: 'Cancel',
  onPress: () => files.open(), // or leave it out to start right away
});
```

- `step()` and `lock()` throw once the person has cancelled. Let that error pass: work that cannot watch `signal` still stops between steps.
- After a cancel the button stays busy until the work really stops, so two runs never overlap. If the work finishes anyway, the button says it is done, because it is.
- Work that cannot stop: set `afterCancel: 'release'`. The button is free at once and whatever the old run still does is not shown. Two runs may overlap, so touch nothing shared before `lock()`.
- `note('The side photo was not used.')` is for work that succeeded, but not quite as asked. It is shown with "done" and stays until the next start.
- Without `cancellable`, the button only refuses presses while it works.
- Cancel is a separate button. If the same button turned into "cancel", a double press would cancel at once. Its place is always kept.
- `idle('Choose another photo')` inside `run` changes the resting text once the run succeeds. List such texts in `labels.idleOthers`, so the size allows for them. `labels.cancelled` is shown below after a cancel.
- If `run` starts with work that blocks the page, the text does not appear before it freezes. Let the browser draw first: `await new Promise((r) => requestAnimationFrame(() => setTimeout(r)))`.
- A double press does not hit the other button: for half a second, presses are ignored after a cancel, and with `size: 'container'` whenever "cancel" comes or goes.
- The button is always as large as its longest text. In a narrow place use `size: 'container'`: as wide as the host, nothing reserved.
- Call `make.dispose()` when the screen goes away. It cancels the work unless that is past `lock()`.
- Style with `data-phase` on the host (`idle` `running` `cancelling` `done` `failed`) and with `classes`.

In React:

```tsx
const now = useSyncExternalStore(make.subscribe, make.getSnapshot);
<button aria-busy={now.busy} aria-disabled={!now.pressable} onClick={() => now.pressable && files.open()}>
  <span style={{ display: 'inline-grid' }}>
    {make.labels.map((label) => (
      <span key={label} style={{ gridArea: '1 / 1', visibility: label === now.label ? 'inherit' : 'hidden' }}>{label}</span>
    ))}
  </span>
</button>
```

## Files

```ts
import { attachFiles } from '@chattelapin/agate/files';

const files = attachFiles(document.querySelector<HTMLElement>('#zone')!, {
  accept: ['image/*', '.vrm'],
  maxBytes: 20_000_000,
  maxFiles: 1, // the default
  paste: true,
  disabled: () => make.getSnapshot().busy,
  onFiles: ([photo]) => make.start(photo),
  onReject: (list) => tell(list), // [{ name, reason: 'type' | 'empty' | 'size' | 'count' | 'folder' }]
});
```

- The zone gets `data-files-over` while files are held over it.
- Also offer a button that calls `files.open()`. Dropping needs a mouse.
- The checks look at what a file claims to be. Code that reads the content must still cope with a wrong one.
- Some browsers give no type for some files. Add the extension to `accept` for those (`'.vrm'`, `'.heic'`).
- Files dropped beside the zone are ignored on the whole page, except on an `<input type="file">`, which still takes them.
- Call `files.dispose()` when the zone goes away.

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

- Setting tight (`palt` across, `vpal` down) works only with a font that has the data for it. Fonts served for the web often lack it even when the original has it; cut your own subset to keep it. Without it the headings keep ordinary spacing.
- `vpal` has no effect in WebKit, which sets vertical text at ordinary spacing. `palt` is not used instead: it would set horizontal tightness down the line, and letters collide.
- Vertical text names `vert` with the other features. Playwright's WebKit on Linux (26.4) did not add it by itself, and 、。 and brackets came out in their horizontal shapes. Safari on iPhone sets them in their vertical shapes; naming `vert` keeps every engine the same.
- With `/vertical`, the pieces it marks get no tracking, and two digits set across get no vertical features.
- Write names set in a Latin font (product names and the like) with `letter-spacing: 0`.
- Do not type a half-width space after 、。 or a closing bracket. It shows once the punctuation is closed up.
- A browser that lacks a newer property ignores just that line.

## Development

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
