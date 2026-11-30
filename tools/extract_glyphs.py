"""Extract glyph outlines from the brand display font for the 3D wordmark.

The MEZZANIN wordmark in the 3D scene is built from the real outlines of
Bricolage Grotesque Bold (SIL Open Font License 1.1, the display face of the
existing portfolio). This script reads the font shipped by @fontsource and
writes the outlines of a handful of characters as compact SVG-style path data
to src/engine/data/glyphs.json. Only that JSON is used at runtime.

The variable-font instance leaves overlapping contours (an E is four
rectangles), which would z-fight once extruded, so every glyph is first
merged into one clean outline with skia-pathops.

Run (needs fonttools, brotli, skia-pathops):  python3 tools/extract_glyphs.py
"""
import json
import pathlib

import pathops
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT = ROOT / "node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff2"
OUT = ROOT / "src/engine/data/glyphs.json"
CHARS = "MEZANI0123456789"


def r(v):
    return round(v, 1) if v % 1 else int(v)


class PathPen(BasePen):
    def __init__(self, glyphset):
        super().__init__(glyphset)
        self.d = []

    def _moveTo(self, p):
        self.d.append(f"M{r(p[0])} {r(p[1])}")

    def _lineTo(self, p):
        self.d.append(f"L{r(p[0])} {r(p[1])}")

    def _qCurveToOne(self, c, p):
        self.d.append(f"Q{r(c[0])} {r(c[1])} {r(p[0])} {r(p[1])}")

    def _curveToOne(self, c1, c2, p):
        self.d.append(f"C{r(c1[0])} {r(c1[1])} {r(c2[0])} {r(c2[1])} {r(p[0])} {r(p[1])}")

    def _closePath(self):
        self.d.append("Z")


font = TTFont(str(FONT))
cmap = font.getBestCmap()
gs = font.getGlyphSet()
hmtx = font["hmtx"]
out = {
    "source": "Bricolage Grotesque Bold, SIL Open Font License 1.1 (see public/licenses/OFL-fonts.txt)",
    "unitsPerEm": font["head"].unitsPerEm,
    "capHeight": getattr(font["OS/2"], "sCapHeight", 0),
    "glyphs": {},
}
for ch in CHARS:
    name = cmap[ord(ch)]
    merged = pathops.Path()
    gs[name].draw(merged.getPen())
    merged = pathops.simplify(merged, clockwise=False)
    pen = PathPen(gs)
    merged.draw(pen)
    out["glyphs"][ch] = {"advance": hmtx[name][0], "d": "".join(pen.d)}

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(out, separators=(",", ":")))
print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")
