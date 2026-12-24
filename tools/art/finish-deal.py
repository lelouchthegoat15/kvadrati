"""python finish-deal.py <folder with .npy> <client/src/panels/skin> [ids...]: trims, scales to twice the size on screen, keeps the soft shadows."""
import glob, os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst, *ids = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
WIDTH = dict(table=1600, tall=700, bundle=290, c1=84, c2=84, level=760); QUALITY = dict(table=80, tall=78)
for f in sorted(glob.glob(f'{src}/*.npy')):
    name = os.path.basename(f)[:-4]
    if ids and name not in ids: continue
    a = np.load(f); al = np.clip(a[..., 3], 0, 1); rgb = film(a[..., :3] / np.maximum(al[..., None], 1e-4), 1., 1.02 if name in ('table', 'tall') else 1.12); noise = np.random.default_rng(1).random(al.shape + (1,)) - .5
    if name not in ('table', 'tall'): al = np.clip((al - .1) / .9, 0, 1)  # the faint far end of a shadow would be cut off as an edge
    ys, xs = np.where(al > (.5 if name in ('table', 'tall') else .025)); im = Image.fromarray(np.dstack([np.clip(rgb * 255 + noise + .5, 0, 255), al * 255 + .5]).astype(np.uint8), 'RGBA')
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    w = WIDTH.get(name, 290); im = im.convert('RGBa').resize((w, round(im.height * w / im.width)), Image.LANCZOS).convert('RGBA'); path = f'{dst}/deal-{name}.webp'; im.save(path, quality=QUALITY.get(name, 86), alpha_quality=88, method=6); print(name, im.size, round(os.path.getsize(path) / 1024, 1), 'KB')
