"""python finish-people.py <folder with .npy> <client/src/lobby/skin>"""
import os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
def put(rgb, al, name, size, q=88):
    ys, xs = np.where(al > .5); im = Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)).convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
    im.save(f'{dst}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{dst}/{name}.webp'), 'bytes')
def load(name): a = np.load(f'{src}/{name}.npy'); al = np.clip(a[..., 3], 0, 1); return a[..., :3] / np.maximum(al[..., None], 1e-4), al
for name, size in dict(ring=(160, 160), cap=(160, 160), lens=(96, 96), fader=(56, 100)).items():
    if os.path.exists(f'{src}/{name}.npy'): a, al = load(name); put(film(a), al, name, size)
# One ball for all twelve colours: `hard-light` over the colour multiplies below middle grey and adds light above it.
if os.path.exists(f'{src}/shine.npy'):
    s, al = load('shade'); p, _ = load('shine'); s = s / np.percentile(s[al > .9], 96); grey = s.mean(-1, keepdims=True); s = .46 + .62 * np.clip(grey + (s - grey) * .3, 0, 1.2) ** .62; put(np.clip(.5 * s + .7 * np.clip(film(p, .8), 0, 1) ** 1.25, 0, 1), al, 'ball', (160, 160), 90)
