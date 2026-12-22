# Specimen

Text that looks wrong rarely fails a unit test. The specimen shows the same texts in Chromium and WebKit, each with one font in two versions, and compares the shots with the last ones. Use it before and after a change to anything that draws text.

## Run

```bash
git switch main && npm run specimen -- --update   # the shots to compare with
git switch my-branch && npm run specimen           # shoot again and compare
```

Then open `specimen/out/index.html`. Every shot is there. A changed shot also shows the one before, and where it changed in red. Shots are kept only on your machine (`specimen/ref/` and `specimen/out/` are not committed). They depend on the browsers Playwright installed, so compare shots taken on one machine only.

| Option | |
|---|---|
| `--update` | Keep these shots as the ones to compare with next time |
| `--plain` | Leave out agate's own `typeset.css`, which every page has otherwise |
| `--css <file>` | Add a style sheet to every page. Repeatable |
| `--mark <attribute>` | Write the marks as this attribute instead of `data-agate-typeset` |
| `--rename <from>=<to>` | Write one value of the mark differently. Repeatable |
| `--chars` | Write `fonts/chars.txt` from the cases (see below) |

`--css`, `--mark` and `--rename` let you shoot another style sheet that does the same job, to compare with:

```bash
npm run specimen -- --plain --css path/to/other.css --mark data-other --rename vertical=tate
```

If Playwright's WebKit needs a wrapper to start on your machine (system libraries missing, say), give it as `AGATE_WEBKIT=/path/to/wrapper`.

## The cases

`cases.ts`. Each case is one page with a width and a language. Marks are written as `data-agate-typeset="…"` and set by `src/typeset.css`. With `--plain` the marks do nothing, and the shots show the browser's own setting. The vertical case sets `writing-mode` itself, so that `/vertical` is seen in its direction either way.

Keep the texts made up for this page, and name no product in them.

## The fonts

One font, in two versions, so that each shot shows what the data for tight setting does:

- `fonts/specimen.woff2`: Noto Serif CJK JP 2.003, cut down to the characters of the cases
- `fonts/specimen-flat.woff2`: the same without `palt`, `vpal`, `halt`, `vhal` and `vkrn`, as fonts served for the web often are

Both are under the SIL Open Font License 1.1 (`fonts/OFL.txt`). Only the regular weight is there, and `font-synthesis` is off, so bold text shows as regular. That keeps the letters the same between the two engines.

After changing the text of a case:

```bash
npm run specimen -- --chars
python3 specimen/make-fonts.py NotoSerifCJK-Regular.ttc 0   # needs: pip install fonttools brotli
```

The run stops when the font lacks a character of the cases.
