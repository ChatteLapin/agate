"""Cut the specimen font down to the characters of the cases, in two versions.

    python3 specimen/make-fonts.py <font file> [index in a .ttc]

Needs fontTools and brotli (pip install fonttools brotli). The font used for the shots
is Noto Serif CJK JP 2.003 (SIL OFL 1.1), index 0 of NotoSerifCJK-Regular.ttc.

- specimen.woff2       keeps everything, including the data for tight setting (palt, vpal and the like)
- specimen-flat.woff2  the same without that data, as fonts served for the web often are

Run `npm run specimen -- --chars` first: it writes fonts/chars.txt from the cases.
When both fonts are made, it writes fonts/built-chars.txt, which the shots are checked against.
"""

import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

# What is often missing from fonts served for the web: tight setting across and down, and kerning down.
FLAT_DROPS = {"palt", "vpal", "halt", "vhal", "vkrn"}

HERE = Path(__file__).resolve().parent / "fonts"


def features(font: TTFont) -> set:
    tags = set()
    for table in ("GSUB", "GPOS"):
        if table in font:
            tags |= {record.FeatureTag for record in font[table].table.FeatureList.FeatureRecord}
    return tags


def cut(source: str, index: int, chars: str, drops: set, out: Path) -> None:
    font = TTFont(source, fontNumber=index)
    lacking = sorted(ch for ch in chars if ord(ch) not in font.getBestCmap())
    if lacking:
        sys.exit(f"The source font lacks: {''.join(lacking)}")
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = sorted(features(font) - drops)
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    options.hinting = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=chars)
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(str(out))
    print(f"{out.name}: {out.stat().st_size // 1024} KB, features {', '.join(options.layout_features)}")


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    source = sys.argv[1]
    index = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    chars = (HERE / "chars.txt").read_text(encoding="utf-8")
    cut(source, index, chars, set(), HERE / "specimen.woff2")
    cut(source, index, chars, FLAT_DROPS, HERE / "specimen-flat.woff2")
    # What the fonts really hold. shoot.ts checks the cases against this, not against chars.txt.
    (HERE / "built-chars.txt").write_text(chars, encoding="utf-8")


if __name__ == "__main__":
    main()
