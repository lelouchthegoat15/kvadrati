"""python finish-studio.py <folder with .npy> <client/src/studio/skin> [ids...]"""
import glob, os, sys
import numpy as np
from PIL import Image
from grade import film, bloom
src, dst, *ids = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
SCALE = dict(wood=1, sheet=1, tray=.56, front=.56, holder=.4, rule=.56, pull=.17, clip=.34, pencil=1, eraser=.36, roll=.4, cup=.55, tape=.3)  # rendered pixels -> picture
SOFT = ('pull', 'clip', 'pencil', 'eraser', 'roll', 'cup', 'tape')  # with a shadow
for f in sorted(glob.glob(f'{src}/*.npy')):
    name = os.path.basename(f)[:-4]
    if ids and name not in ids: continue
    a = np.load(f); al = np.clip(a[..., 3], 0, 1); flat = name == 'wood'; rgb = film(bloom(a[..., :3], .04) if flat else a[..., :3] / np.maximum(al[..., None], 1e-4)); noise = np.random.default_rng(1).random(al.shape + (1,)) - .5; px = np.clip(rgb * 255 + noise + .5, 0, 255)
    if flat: im = Image.fromarray(px.astype(np.uint8))
    else:
        if name in SOFT: al = np.clip((al - .07) / .93, 0, 1)  # drops the faint veil around the shadow
        ys, xs = np.where(al > (.004 if name in SOFT else .5)); im = Image.fromarray(np.dstack([px, al * 255 + .5]).clip(0, 255).astype(np.uint8), 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    k = SCALE[name]
    if k < 1: im = (im.convert('RGBa') if im.mode == 'RGBA' else im).resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); im = im.convert('RGBA') if im.mode == 'RGBa' else im
    im.save(f'{dst}/{name}.webp', quality=78 if flat else 88, method=6); print(name, im.size, os.path.getsize(f'{dst}/{name}.webp') // 1024, 'KB')
