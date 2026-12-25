"""python finish-yard.py <folder with passes> <client/src/board/skin> [lamp] [house] [flats]
lamp: the light on the courtyard, nearly colourless so that the page can tint it. house: the house of the lobby at dusk. flats: each flat with its light on."""
import json, os, sys
import numpy as np
from PIL import Image
from grade import bloom, film
src, dst, *want = sys.argv[1:]; want = want or ['lamp', 'house', 'flats']; load = lambda n: np.load(f'{src}/{n}.npy')[..., :3]
def put(rgb, size, name, q):
    noise = np.random.default_rng(1).random(rgb.shape) - .5; Image.fromarray((np.clip(rgb, 0, 1) * 255 + noise + .5).clip(0, 255).astype(np.uint8)).resize(size, Image.LANCZOS).save(f'{dst}/{name}.webp', quality=q, method=6); print(name, size, os.path.getsize(f'{dst}/{name}.webp') // 1024, 'KB')

if 'lamp' in want:
    a = load('lamp'); grey = (a * [.2126, .7152, .0722]).sum(-1, keepdims=True); warm = np.clip((a[..., :1] - a[..., 2:]) / np.maximum(a.max(-1, keepdims=True), 1e-4) * 1.6, 0, 1)  # leaves and wood keep their colour
    rgb = film((grey * 1.1 + (a - grey) * warm * .9) * 1.15); h, w = rgb.shape[:2]; y = np.mgrid[0:h, 0:w][0] / h
    put(rgb * (1 - np.clip((y - .40) / .34, 0, 1)[..., None] ** 1.2), (w, h), 'yard-lamp-wide' if w > h else 'yard-lamp', 74)  # the lower half belongs to the log

if {'house', 'flats'} & {*want}:
    SIZE, AROUND = 1240, .42  # height of the picture, how far the light of a flat reaches into its neighbours
    def tone(a):  # film, but the colours of the players stay what they are when they shine
        peak = a.max(-1, keepdims=True); return .5 * film(a, .92) + .5 * np.clip(np.clip(a / np.maximum(peak, 1e-4), 0, 1) ** (1 / 2.2) * film(np.repeat(peak, 3, -1), .92), 0, 1)
    ramp = lambda n, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip(np.minimum(np.arange(n) / (n * a) if a else 1, (n - 1 - np.arange(n)) / (n * b) if b else 1), 0, 1))
    m = json.load(open(f'{src}/house.json')); base = load('house-base'); n, w = base.shape[:2]; calm = tone(bloom(base, .1)); middle = np.s_[:, (w - n) // 2:(w + n) // 2]
    if 'house' in want: put(calm, (round(SIZE * w / n), SIZE), 'yard-house', 80)
if 'flats' in want:
    base, calm = base[middle], calm[middle]
    (x0, y0), (x1, y1) = [[v * n / 100 for v in p] for p in m['cells']]; cw, ch = (x1 - x0) / 4, (y1 - y0) / 3
    for i, name in enumerate(m['edges']):
        l, r = round(x0 + cw * (i % 4 - AROUND)), round(x0 + cw * (i % 4 + 1 + AROUND)); t, b = round(y0 + ch * (i // 4 - AROUND)), n if i > 7 else round(y0 + ch * (i // 4 + 1 + AROUND))
        l0, r0 = max(l, 0), min(r, n); lit = tone(bloom(base + load(f'house-{name}'), .1))[t:b, l0:r0]; rest = calm[t:b, l0:r0]; f = ramp(r - l, .17, .17)[l0 - l:r0 - l][None, :, None] * ramp(b - t, .17, 0 if i > 7 else .17)[:, None, None]
        out = np.zeros((b - t, r - l, 3)); out[:, l0 - l:r0 - l] = rest + (lit - rest) * f; put(out, (round((r - l) * SIZE / n), round((b - t) * SIZE / n)), f'yard-flat-{name}', 76)
    print({k: [round((x * n / 100 - x0) / cw % 1 * 100, 1), round((y * n / 100 - y0) / ch % 1 * 100, 1)] for k, (x, y) in m['edges'].items()}, 'cells', m['cells'])
