"""python papers-finish.py <folder with .npy> <client/src/board/skin>: rendered objects and the drawn textures (cardboard, tape, ink, cloth, guilloche)."""
import os, sys
import numpy as np
from PIL import Image
from grade import blur, bloom, film
src, out = sys.argv[1:3]; only = sys.argv[3:]; rng = np.random.default_rng(5)

def save(name, im, quality=84): im.save(f'{out}/paper-{name}.webp', quality=quality, method=6, alpha_quality=88); print(name, im.size, round(os.path.getsize(f'{out}/paper-{name}.webp') / 1024, 1), 'KB')
def noise(h, w, cell): return np.asarray(Image.fromarray(rng.normal(0, 1, (h // cell + 3, w // cell + 3)).astype(np.float32), 'F').resize((w, h), Image.BICUBIC))
def wanted(name): return not only or name in only

def cut(name, width, crop=None, quality=84, k=1.):
    a = np.load(f'{src}/{name}.npy'); al = np.clip(a[..., 3], 0, 1); rgb = film(a[..., :3] / np.maximum(al[..., None], 1e-4) * k); ys, xs = np.where(al > .02); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    im = Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').crop((x0, y0, x1, y1)).convert('RGBa'); im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).convert('RGBA'); save(name, im.crop((0, 0, width, min(im.height, crop))) if crop else im, quality)

if wanted('phone'): cut('phone', 700, 1240, 80)
if wanted('phoneold'): cut('phoneold', 700, 1240, 84)
if wanted('notice'): cut('notice', 800, None, 80)
if wanted('gavel'): cut('gavel', 420)
if wanted('block'): cut('block', 240)
if wanted('fastener'): cut('fastener', 56)
if wanted('stage'): a = film(bloom(np.load(f'{src}/stage.npy')[..., :3], .09)); a = np.clip((a - .012) / .988, 0, 1); save('stage', Image.fromarray((a * 255 + rng.random(a.shape[:2] + (1,)) * .9).astype(np.uint8)), 82)

if wanted('board'):  # pressed cardboard, grey: the colour of the set shines through (multiply)
    n = 720; a = .90 + .022 * noise(n, n, 90) + .016 * noise(n, n, 24) + .012 * noise(n, n, 5) + .02 * noise(n, n, 1)
    from PIL import ImageDraw
    fib = Image.new('L', (n, n), 128); d = ImageDraw.Draw(fib)
    for _ in range(2600):
        x, y = rng.uniform(0, n, 2); t = rng.normal(0, .5) if rng.random() < .7 else rng.uniform(0, 3.1); l = rng.uniform(6, 34); b = rng.normal(0, .35); q = [(x + l * s * np.cos(t + b * s), y + l * s * np.sin(t + b * s)) for s in (0, .33, .66, 1)]; d.line(q, fill=int(128 + rng.choice([-1, 1]) * rng.uniform(14, 70)), width=1)
    a += (np.asarray(fib, np.float32) - 128) / 255 * .26; save('board', Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)), 58)

if wanted('tape'):  # masking tape, torn off by hand
    h, w = 120, 420; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); teeth = lambda s: 9 * np.abs(((yy[:, 0] / 7.5 + s) % 1) - .5) * 2 + 5 * np.sin(yy[:, 0] / 17 + s * 5)
    l, r = 12 + teeth(.2), w - 14 - teeth(.7); al = np.clip(xx - l[:, None], 0, 1) * np.clip(r[:, None] - xx, 0, 1) * np.clip(yy - 4, 0, 1) * np.clip(h - 5 - yy, 0, 1)
    crepe = noise(h, w, 3) * .035 + np.asarray(Image.fromarray(rng.normal(0, 1, (6, w // 2)).astype(np.float32), 'F').resize((w, h), Image.BICUBIC)) * .05; tone = 1.02 - .10 * (xx / w) - .10 * (yy / h) + crepe; edge = np.exp(-((yy - 5) / 3) ** 2) * .10 - np.exp(-((yy - h + 7) / 5) ** 2) * .16
    rgb = np.array([233, 214, 160], np.float32) * (tone + edge)[..., None]; save('tape', Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 214]).astype(np.uint8), 'RGBA'), 82)

if wanted('ink'):  # where a rubber stamp did not take the ink
    n = 440; a = 1.02 + .20 * noise(n, n, 70) + .20 * noise(n, n, 9) + .26 * noise(n, n, 2); a = 1 / (1 + np.exp(-(a - .52) * 8)); a *= np.clip(1 + .10 * noise(n, n, 120), .8, 1); im = Image.new('RGBA', (n, n)); im.putalpha(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))); im.save(f'{out}/paper-ink.webp', quality=50, alpha_quality=45, method=6); print('ink', round(os.path.getsize(f'{out}/paper-ink.webp') / 1024, 1), 'KB')

if wanted('cloth'):  # light and shade of a flag in the wind: middle grey changes nothing (hard-light)
    h, w = 420, 560; y, x = np.mgrid[0:h, 0:w].astype(np.float32); u, v = x / w, y / h; amp = .35 + .65 * u
    f = amp * (np.sin(6.283 * (1.55 * u + .22 * v + .10 * np.sin(5 * v))) + .45 * np.sin(6.283 * (3.3 * u - .34 * v) + 1.2) + .16 * np.sin(6.283 * (6.1 * u + .8 * v) + .4)); f = blur(f[..., None], 4)[..., 0]; gx, gy = np.gradient(f, axis=1) * w, np.gradient(f, axis=0) * h
    a = .5 - .026 * gx - .020 * gy + .055 * f + .014 * noise(h, w, 2) * .4; a = .5 + np.tanh((a - .5) * 1.9) * .36; save('cloth', Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)), 72)

if wanted('guilloche'):  # the printed pattern: a rosette and the waves that run out of it
    def path(p): p = np.round(p).astype(int); d = np.diff(p, axis=0); return f'M{p[0][0]} {p[0][1]}l' + ' '.join(f'{a} {b}' for a, b in d)
    t = np.linspace(0, 2 * np.pi, 181); parts = []
    for k in range(14): r = 150 + 34 * np.sin(12 * t + k * 2 * np.pi / 14) + 62 * np.cos(k * np.pi / 14) * .5; parts.append(path(np.c_[500 + r * np.cos(t), 350 + r * np.sin(t)]))
    for k in range(9): r = 62 + 26 * np.sin(8 * t + k * 2 * np.pi / 9); parts.append(path(np.c_[500 + r * np.cos(t), 350 + r * np.sin(t)]))
    x = np.linspace(0, 1000, 121)
    for k in range(20): env = 118 - 88 * np.exp(-((x - 500) / 210) ** 2) * 0 ; parts.append(path(np.c_[x, 350 + env * np.sin(x / 1000 * 6 * np.pi + k * np.pi / 10) * (.62 + .38 * np.cos(x / 1000 * 2 * np.pi))]))
    open(f'{out}/paper-guilloche.svg', 'w', newline='\n').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" fill="none" stroke="#000" stroke-width="1.1"><path d="{"".join(parts)}"/></svg>'); print('guilloche', round(os.path.getsize(f'{out}/paper-guilloche.svg') / 1024, 1), 'KB')
