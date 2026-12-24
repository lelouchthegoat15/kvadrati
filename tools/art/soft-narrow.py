"""python soft-narrow.py <client/src/ui/skin>: soft-narrow.woff2, the letters of soft.woff2 at 86 % of their width. CSS takes it wherever `font-stretch` is below 90 %."""
import os, sys
from fontTools.ttLib import TTFont
K = .86
os.chdir(sys.argv[1]); font = TTFont('soft.woff2'); glyf = font['glyf']; wide = lambda x: round(x * K)
for name in glyf.keys():
    glyph = glyf[name]
    if glyph.isComposite():
        for part in glyph.components: part.x = wide(part.x)
    elif glyph.numberOfContours > 0:
        for i, (x, y) in enumerate(glyph.coordinates): glyph.coordinates[i] = (wide(x), y)
    if glyph.numberOfContours: glyph.recalcBounds(glyf)
font['hmtx'].metrics = {name: (wide(width), wide(left)) for name, (width, left) in font['hmtx'].metrics.items()}
for changes in font['gvar'].variations.values():
    for change in changes: change.coordinates = [c and (wide(c[0]), c[1]) for c in change.coordinates]
for table in ('HVAR', 'MVAR', 'GPOS'):  # they still speak of the old widths
    if table in font: del font[table]
for entry in font['name'].names:
    if entry.nameID in (1, 4, 16): entry.string = str(entry).replace('KV Soft', 'KV Soft Narrow')
font.save('soft-narrow.woff2')
