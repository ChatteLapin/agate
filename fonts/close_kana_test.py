"""python3 fonts/close_kana_test.py (needs fonttools and brotli)

The font is made here, out of plain boxes, so the numbers can be read off.
"""
import importlib.util
import tempfile
import unittest
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

spec = importlib.util.spec_from_file_location("close_kana", Path(__file__).with_name("close-kana.py"))
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)


def box(start, end):
    pen = TTGlyphPen(None)
    pen.moveTo((start, 0))
    pen.lineTo((start, 700))
    pen.lineTo((end, 700))
    pen.lineTo((end, 0))
    pen.closePath()
    return pen.glyph()


def make(path, scale=1, copyright="Copyright the authors"):
    s = lambda n: n * scale
    shapes = {
        ".notdef": box(0, s(500)),
        "ka": box(s(160), s(740)),       # 160 to spare on the left, 260 on the right
        "mark": box(s(750), s(900)),
        "no": box(s(50), s(950)),        # already close: nothing to take
        "ten": box(s(80), s(300)),       # 、
        "open": box(s(600), s(940)),     # 「
        "wide": box(s(300), s(940)),     # 《 reaches into the empty half
        "kanji": box(s(160), s(740)),
    }
    pen = TTGlyphPen(dict.fromkeys(shapes))
    pen.addComponent("ka", (1, 0, 0, 1, 0, 0))
    pen.addComponent("mark", (1, 0, 0, 1, 0, 0))
    shapes["ga"] = pen.glyph()
    builder = FontBuilder(s(1000), isTTF=True)
    builder.setupGlyphOrder(list(shapes))
    builder.setupCharacterMap({0x304B: "ka", 0x304C: "ga", 0x306E: "no", 0x3001: "ten", 0x300C: "open", 0x300A: "wide", 0x6F22: "kanji"})
    builder.setupGlyf(shapes)
    glyf = builder.font["glyf"]
    builder.setupHorizontalMetrics({name: (s(1000), glyf[name].xMin) for name in shapes})
    builder.setupHorizontalHeader(ascent=s(880), descent=-s(120))
    builder.setupNameTable({"familyName": "Boxes", "styleName": "Regular", "copyright": copyright, "licenseDescription": "SIL OFL 1.1"})
    builder.setupOS2()
    builder.setupPost()
    builder.save(path)


class CloseKana(unittest.TestCase):
    def run_tool(self, scale=1, **options):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        source, out = Path(folder.name, "in.ttf"), Path(folder.name, "out.woff2")
        make(source, scale, options.pop("copyright", "Copyright the authors"))
        made = tool.close_kana(str(source), str(out), **options)
        font = TTFont(out)
        cmap = font.getBestCmap()
        sides = {}
        for code, name in cmap.items():
            glyph = font["glyf"][name]
            sides[chr(code)] = (font["hmtx"][name][0], font["hmtx"][name][1], glyph.xMin, glyph.xMax)
        return made, font, sides

    def test_trims_the_spare_room_and_moves_the_shape(self):
        _, _, sides = self.run_tool()
        # left (160 - 60) * 0.35 = 35, right (260 - 60) * 0.35 = 70
        self.assertEqual(sides["か"], (895, 125, 125, 705))
        self.assertEqual(sides["の"], (1000, 50, 50, 950))

    def test_a_kana_made_of_parts_is_moved_once(self):
        _, _, sides = self.run_tool()
        # right (100 - 60) * 0.35 = 14
        self.assertEqual(sides["が"], (951, 125, 125, 865))

    def test_share_zero_changes_nothing(self):
        _, _, sides = self.run_tool(share=0)
        self.assertEqual(sides["か"], (1000, 160, 160, 740))

    def test_follows_the_units_of_the_font(self):
        _, _, sides = self.run_tool(scale=2)
        self.assertEqual(sides["か"], (1790, 250, 250, 1410))

    def test_halt_for_marks_that_fit_and_others_left_out(self):
        made, font, sides = self.run_tool()
        self.assertIn("halt", tool.features(font))
        self.assertEqual(made["left_out"], ["《"])
        self.assertEqual(set(sides), set("かがの、「"))
        values = {}
        for lookup in font["GPOS"].table.LookupList.Lookup:
            for table in lookup.SubTable:
                for i, name in enumerate(table.Coverage.glyphs):
                    value = table.Value if table.Format == 1 else table.Value[i]
                    values[name] = (getattr(value, "XPlacement", 0), value.XAdvance)
        cmap = font.getBestCmap()
        self.assertEqual(values, {cmap[ord("「")]: (-500, -500), cmap[ord("、")]: (0, -500)})

    def test_licence_stays_and_a_reserved_name_is_told(self):
        made, font, _ = self.run_tool()
        self.assertEqual(font["name"].getDebugName(13), "SIL OFL 1.1")
        self.assertFalse(made["reserved_name"])
        made, _, _ = self.run_tool(copyright="Copyright X, with Reserved Font Name Boxes")
        self.assertTrue(made["reserved_name"])

    def test_unicode_range(self):
        self.assertEqual(tool.unicode_range([0x3001, 0x3002, 0x300C]), "U+3001-3002, U+300C")


if __name__ == "__main__":
    unittest.main()
