"""python finish-join.py <folder with passes> <client/src/lobby/skin> [shapes...]: the facade with every room at a glimmer, and each flat with its light fully on."""
import json, os, sys
import numpy as np
from PIL import Image
from grade import bloom, film
src, dst, *shapes = sys.argv[1:]; os.makedirs(dst, exist_ok=True); names = 'red orange yellow lime green aqua sky blue violet pink brown white'.split()
LOW, SIZE, AROUND = .17, dict(wide=(1240, 440), tall=(860, 400)), .42  # strength of the glimmer, width of facade and flat in pixels, how far a flat's picture reaches into its neighbours
def tone(a):  # film, but the colours of the players stay what they are when they shine
    peak = a.max(-1, keepdims=True); return .5 * film(a, 1.05) + .5 * np.clip(np.clip(a / np.maximum(peak, 1e-4), 0, 1) ** (1 / 2.2) * film(np.repeat(peak, 3, -1), 1.05), 0, 1)
for shape in shapes or ['wide', 'tall']:
    m = json.load(open(f'{src}/{shape}.json')); load = lambda n: np.load(f'{src}/{shape}-{n}.npy'); base = load('base'); al = np.clip(base[..., 3:], 0, 1); light = {n: load(n)[..., :3] for n in names}
    dusk = base[..., :3] + LOW * sum(light.values()); h, w = al.shape[:2]; show = lambda a: tone(bloom(a, .1) / np.maximum(al, 1e-4)); put = lambda rgb, size, path, q: Image.fromarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA' if rgb.shape[2] == 4 else 'RGB').resize(size, Image.LANCZOS).save(path, quality=q, method=6)
    W, w1 = SIZE[shape]; path = f'{dst}/join-{shape}.webp'; put(np.dstack([show(dusk), al]), (W, round(W * h / w)), path, 80); total = os.path.getsize(path); print(path, total // 1024, 'KB')
    (x0, y0), (x1, y1) = [(a * w / 100, b * h / 100) for a, b in m['cells']]; cols, rows = (3, 4) if shape == 'tall' else (4, 3); cw, ch = (x1 - x0) / cols, (y1 - y0) / rows
    calm = show(dusk); soft = lambda n, k: np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * k), 0, 1) ** 2 * (3 - 2 * np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * k), 0, 1))
    for i, n in enumerate(names):
        a = show(dusk + light[n]) * (al > .5); l, t = x0 + cw * (i % cols - AROUND), y0 + ch * (i // cols - AROUND); bw, bh = cw * (1 + 2 * AROUND), ch * (1 + 2 * AROUND)
        cut = lambda p: np.pad(p, ((h, h), (w, w), (0, 0)))[round(t) + h:round(t + bh) + h, round(l) + w:round(l + bw) + w]; pad, rest = cut(a), cut(calm * (al > .5)); pad = rest + (pad - rest) * (soft(pad.shape[0], .17)[:, None] * soft(pad.shape[1], .17)[None])[..., None]; path = f'{dst}/join-{shape}-{n}.webp'; put(np.dstack([pad, cut(al)]), (w1, round(w1 * bh / bw)), path, 78); total += os.path.getsize(path)
    print(shape, 'cell', [round(v, 3) for v in (100 * cw / w, 100 * ch / h)], total // 1024, 'KB together')
