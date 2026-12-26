# python assets/emoji_font.py Twemoji.ttf out.ttf : GPUI on Windows measures a colour glyph by its plain outline, which this font leaves
# empty, and then draws nothing. Every such glyph gets a box as large as its layers together. The name changes too, as the file did.
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
t = TTFont(sys.argv[1]); g = t['glyf']; n = 0
for base, layers in t['COLR'].ColorLayers.items():
    if getattr(g[base], 'numberOfContours', 0) != 0: continue
    b = [g[l.name] for l in layers if getattr(g[l.name], 'numberOfContours', 0) != 0]
    if not b: continue
    x0, y0, x1, y1 = min(q.xMin for q in b), min(q.yMin for q in b), max(q.xMax for q in b), max(q.yMax for q in b)
    p = TTGlyphPen(None); p.moveTo((x0, y0)); p.lineTo((x0, y1)); p.lineTo((x1, y1)); p.lineTo((x1, y0)); p.closePath(); g[base] = p.glyph(); g[base].recalcBounds(g); t['hmtx'][base] = (t['hmtx'][base][0], x0); n += 1
for r in t['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = 'OpenPartyEmoji' if r.nameID == 6 else 'Open Party Emoji'
t.save(sys.argv[2]); print(n, 'of', len(t['COLR'].ColorLayers))
