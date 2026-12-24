"""Everything that is printed for the deal table, flat: our banknotes (deal.py lays them down and lights them)
and how a rubber stamp takes the ink (used as it is).
python deal-print.py <client/src/art/raster> <folder with the fonts as ttf> <out folder> [ids...]"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
raster, fonts, out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True)
S = 2  # drawn twice as large, then reduced
W, H = 1240, 590
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
font = lambda name, size: ImageFont.truetype(f'{fonts}/{name}.ttf', round(size * S))

# value: picture, ink, second ink. From the pigeon up to the tower.
NOTES = {5: ('pigeon', '#5a4a2a', '#8f6a2c'), 10: ('cat', '#17426f', '#2d7f9c'), 20: ('dog', '#93263d', '#c1583a'), 50: ('f-khrush', '#1d6240', '#6d8a2c'), 100: ('f-lvov', '#4b3577', '#8a3f7c'),
         200: ('f-villa', '#8a5208', '#b98312'), 500: ('f-kavlashvili', '#0f5560', '#2a8f8a'), 1000: ('f-tower', '#5d1620', '#a03a2a')}
BUST = dict(pigeon=(.36, .0, 1.0, .80), cat=(.06, .0, .74, .80), dog=(.40, .0, 1.02, .78))  # animals get a portrait, not a full figure

def screen(gray, pitch, wobble=.55):
    """Engraving: the darker the picture, the thicker the lines, and they follow its shapes."""
    h, w = gray.shape; y, x = np.mgrid[0:h, 0:w]; soft = np.asarray(Image.fromarray((gray * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(pitch * .8)), float) / 255
    phase = (y + soft * pitch * wobble * 4 + 3 * np.sin(x / 37)) / pitch; tri = np.abs((phase % 1) - .5) * 2; second = np.abs(((x + y * .6) / pitch % 1) - .5) * 2
    d = 1 - gray; ink = np.clip((d * 1.12 - tri) * 3.2 + .5, 0, 1); cross = np.clip((d * 1.3 - .62 - second * .62) * 3.2, 0, 1); return np.clip(np.maximum(ink, cross) * .8 + d * .28, 0, 1)

def picture(name, w, h):
    im = Image.open(f'{raster}/{name}.webp').convert('RGBA'); back = Image.new('RGBA', im.size, '#e9e4d2')
    if name.startswith('f-'): k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); at = ((im.width - w) // 2, (im.height - h) // 2); im = im.crop((at[0], at[1], at[0] + w, at[1] + h)); back = Image.new('RGBA', im.size, '#e9e4d2')
    else: x0, y0, x1, y1 = BUST[name]; n = im.width; im = im.crop((round(x0 * n), round(y0 * n), round(x1 * n), round(y1 * n))); k = max(w * .97 / im.width, h * .84 / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); back = Image.new('RGBA', (w, h), '#cfcab6'); at = Image.new('RGBA', (w, h)); at.paste(im, ((w - im.width) // 2, h - im.height)); im = at
    back.alpha_composite(im); g = np.asarray(back.convert('L'), float) / 255; lo, hi = np.percentile(g, 2), np.percentile(g, 97); return np.clip((g - lo) / (hi - lo), 0, 1) ** .9

class Sheet:
    """Paper that is printed on, ink over ink."""
    def __init__(self, w, h, base): self.w, self.h = w * S, h * S; self.a = np.broadcast_to(np.asarray(base, np.float32), (self.h, self.w, 3)).copy()
    def ink(self, mask, color, k=1.):
        mask = np.asarray(mask); m = mask[..., None].astype(np.float32) * (k / 255 if mask.dtype == np.uint8 else k); self.a += (np.asarray(color, np.float32) - self.a) * m
    def draw(self, f): im = Image.new('L', (self.w, self.h)); f(ImageDraw.Draw(im)); return np.asarray(im)
    def curves(self, curves, width=1.): return self.draw(lambda d: [d.line([(x * S, y * S) for x, y in c], fill=255, width=max(1, round(width * S)), joint='curve') for c in curves])
    def text(self, at, text, f, anchor='lt', stroke=0): return self.draw(lambda d: d.text((at[0] * S, at[1] * S), text, 255, f, anchor, stroke_width=stroke))
    def done(self, name):
        noise = np.random.default_rng(3).normal(0, .012, (self.h // S, self.w // S, 1)); im = Image.fromarray((np.clip(self.a, 0, 1) * 255).astype(np.uint8)).resize((self.w // S, self.h // S), Image.LANCZOS); Image.fromarray((np.clip(np.asarray(im) / 255 + noise, 0, 1) * 255).astype(np.uint8)).save(f'{out}/{name}.png'); print(name)

def rosette(cx, cy, r, lobes, n, depth, twist=.5):
    t = np.linspace(0, 2 * math.pi, 900); return [[(cx + math.cos(a) * q, cy + math.sin(a) * q) for a, q in zip(t, r * (1 - depth * (.5 + .5 * np.cos(lobes * t + i / n * 2 * math.pi))) * (1 - twist * i / n * .35))] for i in range(n)]

def note(value):
    name, a, b = NOTES[value]; a, b = rgb(a), rgb(b); s = Sheet(W, H, rgb('#f1ecda')); x = np.linspace(0, 1, s.w, dtype=np.float32)[None, :, None]
    wash = (a * (1 - x) + b * x).astype(np.float32); s.a = s.a * (.84 + .16 * wash) * (1 - .1 * (1 - wash)); mix = lambda t: a * (1 - t) + b * t; vx, vy, vw, vh = 842, 62, 316, 466
    # guilloche: waves that are braided across the whole sheet
    xs = np.linspace(26, W - 26, 420)
    for k in range(3):
        s.ink(s.curves([[(q, H / 2 + (i - 8) * 30 + (26 + 14 * k) * math.sin(q / (74 - 13 * k) + i * .42 + k * 2.1) * math.sin(q / W * math.pi)) for q in xs] for i in range(17)], .9), mix(.15 + .4 * k), .3)
    s.ink(s.curves(rosette(420, H / 2, 268, 12, 26, .3), 1.), mix(.1), .5); s.ink(s.curves(rosette(420, H / 2, 196, 9, 18, .42, .9), 1.), mix(.8), .5)
    # frame
    box = lambda d, m, w, r=10: d.rounded_rectangle((m * S, m * S, s.w - m * S, s.h - m * S), r * S, outline=255, width=round(w * S))
    s.ink(s.draw(lambda d: box(d, 20, 5)), a); s.ink(s.draw(lambda d: box(d, 30, 1.6, 6)), a, .8)
    # the picture behind its window
    g = picture(name, vw * S, vh * S); m = np.zeros((s.h, s.w), np.float32); m[vy * S:(vy + vh) * S, vx * S:(vx + vw) * S] = 1; paper = rgb('#efe9d4'); s.a = np.where(m[..., None] > 0, paper * (.93 + .07 * mix(.5)), s.a); full = np.zeros((s.h, s.w), np.float32); full[vy * S:(vy + vh) * S, vx * S:(vx + vw) * S] = screen(g, 6 * S); s.ink(full, a)
    s.ink(s.draw(lambda d: (d.rectangle(((vx - 9) * S, (vy - 9) * S, (vx + vw + 9) * S, (vy + vh + 9) * S), outline=255, width=6 * S), d.rectangle(((vx - 17) * S, (vy - 17) * S, (vx + vw + 17) * S, (vy + vh + 17) * S), outline=255, width=2 * S))), a)
    # the thread, made of squares
    for i in range(15): s.a[(40 + i * 35) * S:(40 + i * 35 + 22) * S, 742 * S:764 * S] = rgb('#c9cfcb') * (.86 + .22 * (i % 2)); s.ink(s.draw(lambda d, i=i: d.rectangle((742 * S, (40 + i * 35) * S, 764 * S, (62 + i * 35) * S), outline=255, width=2)), a, .5)
    text = str(value); size = {1: 400, 2: 372, 3: 300, 4: 236}[len(text)]; f = font('ArchivoHeavy', size)
    s.a = np.where(s.text((420, H / 2 + 6), text, f, 'mm', round(13 * S))[..., None] > 128, rgb('#f3eedd') * (.9 + .1 * mix(.4)), s.a); s.ink(s.text((420, H / 2 + 6), text, f, 'mm'), a)
    s.ink(s.text((56, 50), 'კვადრატი', font('SansGeo', 50)), a); s.ink(s.text((56, H - 50), f'KV {value * 7919 % 900000 + 100000}', font('ArchivoBold', 40), 'lb'), rgb('#a5261c'))
    s.ink(s.text((700, 52), text, font('ArchivoHeavy', 74), 'rt'), a); s.done(f'n{value}')

def ink():
    """Where the rubber did not touch the paper: alpha is what is printed."""
    r = np.random.default_rng(11); w, h = 380, 220; soft = lambda n, k: np.asarray(Image.fromarray((r.random((h // n + 2, w // n + 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(k)), float) / 255
    press = .5 * soft(60, 8) + .5 * soft(20, 3); grain = .5 * soft(2, .7) + .3 * soft(5, 1) + .2 * r.random((h, w)); a = np.clip((grain - .33 + (press - .36) * .75) * 7, 0, 1) * np.clip(.66 + press * .5, 0, 1); a = .42 + .58 * a
    im = Image.fromarray(np.dstack([np.zeros((h, w, 3), np.uint8), (a * 255).astype(np.uint8)]), 'RGBA'); im.save(f'{out}/deal-ink.webp', quality=60, alpha_quality=70, method=6); print('ink', os.path.getsize(f'{out}/deal-ink.webp') // 1024, 'KB', round(a.mean(), 2))

for v in NOTES:
    if not ids or str(v) in ids: note(v)
if not ids or 'ink' in ids: ink()
