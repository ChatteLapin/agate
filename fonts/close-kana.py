#!/usr/bin/env python3
"""Make a small WOFF2 of kana and punctuation, set a little closer, from a Japanese font.

Many gothic fonts have no data for tight setting (palt), and their kana look loose in body text.
This takes the kana, 、。 and brackets out of such a font and

- trims part of the empty room at the sides of each kana (the shapes stay as they are), and
- adds the data that closes up runs of punctuation (halt). Without it in the font,
  text-spacing-trim does nothing.

Name the result first in font-family and the original font after it: kanji, Latin and everything
else still come from the original. All kana are in, so new wording needs no new file.

    python3 -m venv ve && ve/bin/pip install fonttools brotli
    ve/bin/python close-kana.py <font.ttf> <out.woff2> [--share 0.35] [--room 0.06]

Run it once per weight. It prints the unicode-range for the @font-face.
For horizontal text only: the vertical shapes of 、。ー and brackets are not kept.
"""
import argparse
import sys

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.filterPen import DecomposingFilterPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter, load_font, save_font

KANA = [*range(0x3041, 0x3097), *range(0x30A1, 0x30FB)]
OPENING = "「『（〔【〈《"
CLOSING = "」』）〕】〉》、。"
# Taken as they are: ー and ・ sit between kana, and should come from the same file
OTHER = "ー・"


def features(font) -> set:
    tags = set()
    for table in ("GSUB", "GPOS"):
        if table in font and font[table].table.FeatureList:
            tags |= {record.FeatureTag for record in font[table].table.FeatureList.FeatureRecord}
    return tags


def unicode_range(codes) -> str:
    runs = []
    for code in sorted(codes):
        if runs and code == runs[-1][1] + 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)


def close_kana(src: str, out: str, share: float = 0.35, room: float = 0.06) -> dict:
    options = Options(flavor="woff2", hinting=False)
    options.layout_features = ["halt"]
    options.recalc_bounds = True
    options.name_IDs = [*options.name_IDs, 13, 14]  # keep the licence and its URL in the file
    font = load_font(src, options)
    if "glyf" not in font:
        sys.exit(f"{src}: needs TrueType outlines (a .ttf with a glyf table)")
    had = features(font)
    cmap, hmtx, glyf = font.getBestCmap(), font["hmtx"], font["glyf"]
    em = font["head"].unitsPerEm
    keep = room * em
    shapes = font.getGlyphSet()

    def sides(glyph: str):
        """Advance, and where the shape starts and ends."""
        pen = BoundsPen(shapes)
        shapes[glyph].draw(pen)
        start, _, end, _ = pen.bounds
        return hmtx[glyph][0], start, end

    # Move the shape itself. Changing only the left side bearing in hmtx would leave it off centre
    # wherever that number is not read. Parts (が is か and a mark) are taken apart first, so that
    # a part already moved is not moved again.
    moved = {}
    for glyph in {cmap[code] for code in KANA if code in cmap}:
        advance, start, end = sides(glyph)
        left = round(max(0, start - keep) * share)
        right = round(max(0, advance - end - keep) * share)
        pen = TTGlyphPen(None)
        shapes[glyph].draw(DecomposingFilterPen(TransformPen(pen, (1, 0, 0, 1, -left, 0)), shapes))
        moved[glyph] = (pen.glyph(), advance - left - right)

    # A mark whose shape reaches into the half that should be empty would run into its neighbour.
    # It is left out, and comes from the original font.
    half = em // 2
    rules, marks, left_out = [], [], []
    for mark in OPENING + CLOSING:
        if ord(mark) not in cmap:
            continue
        glyph = cmap[ord(mark)]
        advance, start, end = sides(glyph)
        opening = mark in OPENING
        if advance != em or (start < half if opening else end > half):
            left_out.append(mark)
            continue
        marks.append(mark)
        rules.append(f"pos {glyph} <{-half if opening else 0} 0 -{half} 0>;")

    for glyph, (shape, advance) in moved.items():
        glyf[glyph] = shape
        shape.recalcBounds(glyf)
        hmtx[glyph] = (advance, shape.xMin)
    if rules:
        addOpenTypeFeaturesFromString(
            font,
            "languagesystem DFLT dflt; languagesystem kana dflt; languagesystem hani dflt;"
            f"feature halt {{ {' '.join(rules)} }} halt;",
            tables=["GPOS"],
        )

    subsetter = Subsetter(options)
    subsetter.populate(unicodes=KANA, text="".join(marks) + OTHER)
    subsetter.subset(font)
    save_font(font, out, options)
    notices = " ".join(str(record) for record in font["name"].names if record.nameID in (0, 13))
    return {
        "codes": set(font.getBestCmap()),
        "left_out": left_out,
        "had_palt": "palt" in had,
        "reserved_name": "reserved font name" in notices.lower(),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("src")
    parser.add_argument("out")
    parser.add_argument("--share", type=float, default=0.35, help="how much of the spare room to take away, 0 to 1 (default 0.35)")
    parser.add_argument("--room", type=float, default=0.06, help="room always left at each side, in em (default 0.06)")
    args = parser.parse_args()
    if not 0 <= args.share <= 1 or args.room < 0:
        parser.error("--share is from 0 to 1, and --room is 0 or more")
    made = close_kana(args.src, args.out, args.share, args.room)
    print(f"{args.out}: {len(made['codes'])} characters")
    print(f"unicode-range: {unicode_range(made['codes'])};")
    if made["left_out"]:
        print(f"Left to the original font, because they do not fit in half the width: {''.join(made['left_out'])}")
    if made["had_palt"]:
        print("Note: this font has palt. font-feature-settings: 'palt' may be all you need.")
    if made["reserved_name"]:
        print("Note: the licence reserves the font's name. A changed font must not carry it: rename the font inside the file.")


if __name__ == "__main__":
    main()
