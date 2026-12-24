"""python finish-objects.py <folder with .npy> <client/src/ui/skin> [ids...]"""
import glob, os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst, *ids = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
for f in sorted(glob.glob(f'{src}/*.npy')):
    name = os.path.basename(f)[:-4]
    if ids and name not in ids: continue
    a = np.load(f); al = np.clip(a[..., 3], 0, 1); rgb = film(a[..., :3] / np.maximum(al[..., None], 1e-4)); ys, xs = np.where(al > .5); noise = np.random.default_rng(1).random(al.shape + (1,)) - .5
    im = Image.fromarray(np.dstack([np.clip(rgb * 255 + noise + .5, 0, 255), al * 255 + .5]).astype(np.uint8), 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)).resize((480, 480), Image.LANCZOS); im.save(f'{dst}/{name}.webp', quality=88, method=6); print(name, os.path.getsize(f'{dst}/{name}.webp') // 1024, 'KB')
