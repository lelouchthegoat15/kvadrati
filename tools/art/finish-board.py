"""python finish-board.py <folder with .npy> <client/src/board/skin>: the courtyard picture and the building cut-outs"""
import os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
def load(name, gain=1.):
    a = np.load(f'{src}/{name}.npy'); al = np.clip(a[..., 3:], 0, 1); return film(a[..., :3] * gain / np.maximum(al, 1e-4)), al
for name in ('yard', 'yard-wide'):
    if not os.path.exists(f'{src}/{name}.npy'): continue
    rgb, _ = load(name); im = Image.fromarray((np.clip(rgb, 0, 1) * 255 + np.random.default_rng(1).random(rgb.shape)).clip(0, 255).astype(np.uint8)); im.save(f'{dst}/{name}.webp', quality=80, method=6); print(name, im.size, os.path.getsize(f'{dst}/{name}.webp') // 1024, 'KB')
cut = {n: load(f'b{n}') for n in range(1, 6) if os.path.exists(f'{src}/b{n}.npy')}
if len(cut) == 5:
    box = [np.where(al[..., 0] > .5) for _, al in cut.values()]; foot = max(b[0].max() for b in box) + 1; top = min(b[0].min() for b in box); k = 238 * 2 / (foot - top)  # the tower fills the height, all share one scale
    for n, (rgb, al) in cut.items():
        im = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255 + .5).astype(np.uint8), 'RGBA'); ys, xs = np.where(al[..., 0] > .5); im = im.crop((xs.min(), top, xs.max() + 1, foot)); im = im.resize((round(im.width * k), 476), Image.LANCZOS)
        sheet = Image.new('RGBA', (400, 480)); sheet.paste(im, ((400 - im.width) // 2, 4)); sheet.resize((200, 240), Image.LANCZOS).save(f'{dst}/b{n}.webp', quality=88, method=6); print(n, im.size, os.path.getsize(f'{dst}/b{n}.webp') // 1024, 'KB')
