"""python finish-skyline.py <folder with .npy> <client/src/board/skin>: sky-body, sky-cap (walls, windows dark) and sky-body-on, sky-cap-on (only the light in the windows). Prints the measures for spotlight.css."""
import json, os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst = sys.argv[1:]; storey = json.load(open(f'{src}/skyline.json'))['storey']
load = lambda n: np.load(f'{src}/{n}.npy'); A = {n: np.clip(load(n)[..., 3], 0, 1) for n in ('body0', 'cap0')}
ys, xs = np.where(A['body0'] > .04); left, right, foot = xs.min(), xs.max() + 1, ys.max() + 1; roof = np.where(A['cap0'] > .04)[0].min(); left, right = min(left, np.where(A['cap0'] > .04)[1].min()), max(right, np.where(A['cap0'] > .04)[1].max() + 1)
for name in ('body', 'cap'):
    off, on = load(name + '0'), load(name + '1'); al = np.clip(off[..., 3:], 0, 1); un = lambda a: a[..., :3] / np.maximum(al, 1e-4); lum = lambda a: (a * [.2126, .7152, .0722]).sum(-1, keepdims=True)
    light = np.clip((lum(un(on)) - lum(un(off))) * 2.4 - .06, 0, 1) * al; top = roof if name == 'cap' else round(foot - storey * 11 + storey * .1)
    for suffix, rgb, a in (('', film(un(off)), al), ('-on', film(un(on), 1.12), light)):
        im = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').crop((left, top, right, foot)); im.save(f'{dst}/sky-{name}{suffix}.webp', quality=88, method=6); print(name + suffix, im.size, os.path.getsize(f'{dst}/sky-{name}{suffix}.webp') // 1024, 'KB')
w = right - left; print(f'in widths: storey {storey / w:.4f}, cap {(foot - roof) / w:.4f}, cut {(foot - roof - .86 * 64) / w:.4f}')
