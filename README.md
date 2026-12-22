# agate

Parts that help text reach people: in which language it is shown, how it is set, and how it fits. No framework and no runtime dependencies. They set behaviour and layout; looks are yours. What belongs here and what is planned: [docs/scope.md](docs/scope.md).

*Agate* is an old printer's size of type, about 5.5 points: the small print of newspapers, set with care so that people could still read it. These parts are made in that spirit. We do not want to lean on efficient technology alone. We hope to bring back what good old paper did well, and to find ways of saying things that suit people and are easy to take in.

- **`/action`** (moving to a separate package for UI parts before 1.0) — a button that tells what it is doing: "Removing the background…" → "Building…" → "Done" → back. It keeps its size, cannot be pressed twice, can be cancelled, and shows why it failed right below.
- **`/files`** (moving with `/action`) — one entry for files that are picked, dropped or pasted, with checks for type, size and count. Dropping beside the zone no longer makes the browser open the file.
- **`/vertical`** — half-width letters, digits and brackets in vertical Japanese text, set so that they read well. Nobody has to retype them in full width first.

These are made for ChatteLapin's own products. They are free to use, but support and answers to issues are not promised.

## Install

```bash
npm install https://codeload.github.com/ChatteLapin/agate/tar.gz/refs/tags/v0.2.1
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
