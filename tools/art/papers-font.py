"""The handwriting on every paper: a chisel marker for headlines, and the same hand with a felt-tip pen for the small print.
The skeleton is the hairline cut of Noto Sans Georgian (SIL OFL 1.1, so these two are under the OFL as well); every letter is bent a little,
drawn again with a real nib and traced. Each letter exists twice and `calt` alternates them, so that no two neighbours are the same.
python papers-font.py <node_modules/@fontsource-variable/noto-sans-georgian/files> <work folder> <client/src/ui/skin>"""
import os, sys
import cv2
import numpy as np
import potrace
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

src, tmp, out = sys.argv[1:4]
GEO = [chr(c) for c in range(0x10D0, 0x10F1)]
UP, LOW, NUM, PUNCT = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789', ' .,:;!?-+%()/"\'„“”‘’…×−–—$₾&#@*=_'
MORE = 'áàâãäåæçéèêëíìîïñóòôõöøúùûüýÿßāăąćčďđēėęěğģīįıķłļńņňōőœŕřśšşșťțūůűųźžżÁÀÂÃÄÅÆÇÉÈÊËÍÎÑÓÒÔÕÖØÚÙÛÜÝĀĂĄĆČĎĐĒĖĘĚĞĢĪİĶŁĻŃŅŇŌŐŒŘŚŠŞȘŤȚŪŮŰŲŹŽŻ²³°·→←'  # names from everywhere: one drawing each
W, H, X0, Y0 = 1500, 1500, 260, 1050  # canvas, origin of the letter

def thin(kind):
    path = f'{tmp}/{kind}.ttf'
    if not os.path.exists(path): f = TTFont(f'{src}/noto-sans-georgian-{kind}-standard-normal.woff2'); f.flavor = None; f.save(path)
    f = ImageFont.truetype(path, 1000); f.set_variation_by_axes([100, 100]); return f, set(TTFont(path).getBestCmap())
SOURCES = [thin(k) for k in ('georgian', 'latin', 'latin-ext', 'math', 'symbols')]

def hairline(ch):
    if ch in '→←':  # the source has none
        im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
        for line in ((60, -250), (760, -250)), ((530, -440), (760, -250), (530, -60)): d.line([(X0 + (x if ch == '→' else 820 - x), Y0 + y) for x, y in line], 255, 16, 'curve')
        return np.asarray(im), 820
    if ch in '²³':
        big, adv = hairline('23'['²³'.index(ch)]); im = np.zeros((H, W), np.uint8); s = cv2.resize(big[Y0 - 760:Y0 + 20, X0:X0 + int(adv)], None, fx=.56, fy=.56); im[Y0 - 790:Y0 - 790 + s.shape[0], X0:X0 + s.shape[1]] = s; return im, adv * .56
    font = next(f for f, has in SOURCES if ord(ch) in has); im = Image.new('L', (W, H)); ImageDraw.Draw(im).text((X0, Y0), ch, 255, font, anchor='ls'); return np.asarray(im), font.getlength(ch)

def nib(w, h, angle):
    n = int(max(w, h) * 1.5) | 1; k = np.zeros((n, n), np.uint8); r = min(w, h) * .32; c = n / 2
    box = cv2.boxPoints(((c, c), (w - 2 * r, h - 2 * r), angle)).round().astype(int); cv2.fillPoly(k, [box], 1); return cv2.dilate(k, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2 * r) | 1,) * 2))

def field(rng, cell, amp):
    n = max(3, W // cell + 3); f = rng.normal(0, 1, (n, n)).astype(np.float32); f = cv2.resize(f, (W, H), interpolation=cv2.INTER_CUBIC); return f * amp

def draw(ch, rng, hand):
    im, adv = hairline(ch); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); cx, cy = X0 + adv / 2, Y0 - 260
    a = np.radians(rng.normal(0, hand['turn'])); k = 1 / (1 + rng.normal(0, hand['size'])); dx, dy = xx - cx, yy - cy - rng.normal(0, hand['jump'])
    x = cx + k * (dx * np.cos(a) + dy * np.sin(a)) + hand['slant'] * dy; y = cy + k * (-dx * np.sin(a) + dy * np.cos(a))
    m = cv2.remap(im, (x + field(rng, 330, hand['bend'])).astype(np.float32), (y + field(rng, 330, hand['bend'])).astype(np.float32), cv2.INTER_LINEAR)
    m = cv2.dilate(m, nib(*hand['nib'])); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), hand['soft']) + field(rng, 14, hand['rough']) + field(rng, 40, hand['rough'])
    return m > 127, adv

def trace(mask, squeeze):
    pen = TTGlyphPen(None); q = Cu2QuPen(pen, 1.4); pt = lambda p: ((p.x - X0) * squeeze, Y0 - p.y)
    for c in potrace.Bitmap(~mask).trace(turdsize=60, alphamax=1.15, opticurve=True, opttolerance=1.6):
        q.moveTo(pt(c.start_point))
        for s in c.segments:
            if s.is_corner: q.lineTo(pt(s.c)); q.lineTo(pt(s.end_point))
            else: q.curveTo(pt(s.c1), pt(s.c2), pt(s.end_point))
        q.closePath()
    return pen.glyph()

HANDS = {
    'marker': dict(family='KV Marker', chars=GEO + list(UP + LOW + NUM + PUNCT + MORE), nib=(104, 58, -38), turn=1.7, size=.03, jump=9, slant=.02, bend=11, soft=7, rough=5, squeeze=.9, extra=78, seed=4),
    'hand': dict(family='KV Hand', chars=GEO + list(UP + LOW + NUM + PUNCT + MORE), nib=(68, 54, -34), turn=1.8, size=.035, jump=11, slant=.04, bend=13, soft=6, rough=3, squeeze=.92, extra=52, seed=12),
}

def build(name, hand):
    order, glyphs, metrics, cmap = ['.notdef'], {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}, {}
    for ch in hand['chars']:
        for v in ('', '.b'):
            if v and (ch in MORE or not ch.isalpha()): continue
            g = f'u{ord(ch):04X}{v}'; rng = np.random.default_rng([hand['seed'], ord(ch), len(v)]); order.append(g)
            if ch == ' ': glyphs[g] = TTGlyphPen(None).glyph(); metrics[g] = (250, 0)
            else: m, adv = draw(ch, rng, hand); glyphs[g] = trace(m, hand['squeeze']); metrics[g] = (round(adv * hand['squeeze'] + hand['extra'] * .5), 0)
            if not v: cmap[ord(ch)] = g
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); table = fb.font['glyf']
    fb.setupHorizontalMetrics({g: (metrics[g][0], getattr(table[g], 'xMin', 0) or 0) for g in order}); fb.setupHorizontalHeader(ascent=930, descent=-330); fb.setupNameTable(dict(familyName=hand['family'], styleName='Regular', licenseDescription='SIL Open Font License 1.1. Drawn over Noto Sans Georgian.'))
    fb.setupOS2(sTypoAscender=930, sTypoDescender=-330, usWinAscent=1000, usWinDescent=400); fb.setupPost()
    a = [g for g in order if g + '.b' in glyphs]; addOpenTypeFeaturesFromString(fb.font, f"@A=[{' '.join(a)}]; @B=[{' '.join(g + '.b' for g in a)}]; feature calt {{ sub @A @A' by @B; }} calt;")
    fb.font.flavor = 'woff2'; path = f'{out}/{name}.woff2'; fb.save(path); print(path, os.path.getsize(path) // 1024, 'KB', len(order), 'glyphs')

os.makedirs(tmp, exist_ok=True)
for name in sys.argv[4:] or HANDS: build(name, HANDS[name])
