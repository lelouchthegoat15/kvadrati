"""python finish-wall.py <folder with .npy> <client/src/panels/skin> [ids...]   Rendered at 4x, kept at 3x."""
import glob, os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst, *ids = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
for f in sorted(glob.glob(f'{src}/*.npy')):
    name = os.path.basename(f)[:-4]
    if ids and name not in ids: continue
    a = np.load(f); al = np.clip(a[..., 3], 0, 1); rgb = film(a[..., :3] / np.maximum(al[..., None], 1e-3)); noise = np.random.default_rng(1).random(al.shape + (1,)) - .5
    if name in ('tag', 'cap'): lum = (rgb * [.3, .59, .11]).sum(-1, keepdims=True); rgb = np.repeat(np.clip(.5 + (lum - np.median(lum[al > .9])) * 1.15, 0, 1), 3, -1)
    soft = 4 * {'clip': 12, 'seal': 6, 'hook': 4, 'key': 7, 'on': 4}.get(name.split('-')[0], 0)  # shadows fade out before the frame ends
    if soft: al = np.clip((al - .08) / .92, 0, 1); y, x = np.indices(al.shape); d = np.clip(np.minimum(np.minimum(x, al.shape[1] - 1 - x), np.minimum(y, al.shape[0] - 1 - y)) / soft, 0, 1); al = al * d * d * (3 - 2 * d)
    im = Image.fromarray(np.dstack([np.clip(rgb * 255 + noise + .5, 0, 255), al * 255 + .5]).astype(np.uint8), 'RGBA').convert('RGBa'); im = im.resize((im.width * 3 // 4, im.height * 3 // 4), Image.LANCZOS).convert('RGBA'); im.save(f'{dst}/wall-{name}.webp', quality=88, method=6); print(name, im.size, round(os.path.getsize(f'{dst}/wall-{name}.webp') / 1024, 1), 'KB')
