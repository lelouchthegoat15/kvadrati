"""python finish-ring.py <folder with .npy from ring.py> <client/src/board/skin> [ids...]: the renders, and what is computed here: bevel, balls, window light"""
import glob, os, sys
import numpy as np
from PIL import Image
from grade import film
src, dst, *ids = sys.argv[1:]; os.makedirs(dst, exist_ok=True); rng = np.random.default_rng(1)
def save(name, a, size=None, quality=88):
    """a: display values 0..1 [h, w, 3 or 4]"""
    noise = rng.random(a.shape[:2] + (1,)) - .5; b = a * 255; b[..., :3] += noise; im = Image.fromarray(np.clip(b + .5, 0, 255).astype(np.uint8)); im = im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA') if size and im.mode == 'RGBA' else im.resize(size, Image.LANCZOS) if size else im
    path = f'{dst}/ring-{name}.webp'; im.save(path, quality=quality, method=6); print(name, im.size, round(os.path.getsize(path) / 1024, 1), 'KB')
wanted = lambda n: not ids or n in ids
unit = lambda v: np.asarray(v) / np.linalg.norm(v)

SIZE = dict(glaze=(1000, 1000), sign=(1000, 1000), steel=(1000, 1000), kerb=(600, 600), shutter=(240, 240), stairs=(480, 144), rivet=(48, 48)); GAIN = dict(sign=.75, glaze=.75); LUM = np.array((.2126, .7152, .0722))
for f in sorted(glob.glob(f'{src}/*.npy')):
    name = os.path.basename(f)[:-4]
    if not wanted(name): continue
    a = np.load(f); al = np.clip(a[..., 3:], 0, 1); rgb = film(a[..., :3] * GAIN.get(name, 1.) / np.maximum(al, 1e-4))
    if name in ('glaze', 'sign'): rgb = rgb * (1 + ((rgb ** 2.2 @ LUM)[..., None] / .15) ** 2) ** (-.5 / 2.2)  # right under the lamp pale names must stay readable
    if name == 'steel':  # plates with dark lettering: the lamp's fall is flattened, the brushing stronger, most of the blue taken out
        y = a[..., :3] @ LUM; slow = np.asarray(Image.fromarray(y.astype(np.float32)).resize((40, 40), Image.BOX).resize(y.shape, Image.BICUBIC)); tint = 1 + (a[..., :3] / y[..., None] - 1) * .3
        rgb = np.clip((.38 * (slow / np.median(slow)) ** .3 * (y / slow) ** 3 / (tint @ LUM))[..., None] * tint, 0, 1) ** (1 / 2.2)
    save(name, np.dstack([rgb, al]) if name in ('kerb', 'rivet') else rgb, SIZE.get(name, (360, 360)), 70 if name == 'steel' else 88)

KEY = unit((-.55, .62, .56))  # the street lamp; y up
if wanted('edge'):  # bevel of a glazed tile as light and shade that fit any colour. Border-image, slice 24 = 0.12 tiles
    N, R, B = 144, 26., 17.; y, x = np.mgrid[0:N, 0:N] + .5; cx, cy = np.clip(x, R, N - R), np.clip(y, R, N - R); dx, dy = x - cx, y - cy; r = np.hypot(dx, dy); d = R - r  # distance to the edge
    m = np.minimum(np.minimum(x, N - x), np.minimum(y, N - y)); corner = r > 0; d = np.where(corner, d, m); ux = np.where(corner, dx / np.maximum(r, 1e-6), 0); uy = np.where(corner, -dy / np.maximum(r, 1e-6), 0)
    t = np.clip(1 - d / B, 0, 1); nz = np.sqrt(np.maximum(1 - t ** 2, 0.02)); n = np.stack([ux * t, uy * t, nz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    key = np.maximum(n @ KEY, 0) / KEY[2]; spec = np.maximum(n @ unit(KEY + (0, 0, 1)), 0) ** 28 * (t > 0); rim = np.maximum(n @ unit((.8, -.45, .35)), 0) ** 5 * t
    light = np.clip((key - 1) * .42 + spec * .75, 0, .92) * (t > 0); dark = np.clip((1 - key) * .85, 0, .8) * (t > 0); cool = np.clip(rim * .5, 0, .5) * (d < B * .55)
    a = light + (1 - light) * dark; rgb = (light[..., None] * (1., .93, .78) + ((1 - light) * dark)[..., None] * (0, .03, .06)) / np.maximum(a, 1e-4)[..., None]; a2 = cool + (1 - cool) * a; rgb = (cool[..., None] * (.45, .8, 1.) + ((1 - cool) * a)[..., None] * rgb) / np.maximum(a2, 1e-4)[..., None]
    save('edge', np.dstack([rgb, a2 * np.clip(d + .5, 0, 1)]), (72, 72), 95)

PLAYERS = '#f0473e #ff8a24 #ffd53d #a6dd34 #27b35f #2fd6c3 #4cb8ff #3f63f2 #9a62f5 #ff74bd #a8693c #f2f4ee'.split()  # PLAYER_COLORS in shared/types.ts
if wanted('balls'):  # the glossy balls of the home page (home/Scene.tsx, same light), one per colour
    N, k = 112, 4; q = (np.mgrid[0:N * k, 0:N * k] + .5) / (N * k) * 2 - 1; X, Y = q[1] * 1.02, -q[0] * 1.02; d = X ** 2 + Y ** 2; Z = np.sqrt(np.maximum(1 - d, 0)); n = np.stack([X, Y, Z], -1); row = []
    key = np.maximum(n @ KEY, 0)[..., None]; rim = ((1 - Z) ** 2.5 * np.maximum(X + .2, 0))[..., None]; gloss = (np.maximum(n @ unit((-.42, .6, .75)), 0) ** 70)[..., None]; soft = (np.maximum(n @ unit((-.42, .6, .75)), 0) ** 9)[..., None]; bounce = (np.maximum(-Y, 0) ** 3 * (1 - Z))[..., None]
    for c in PLAYERS:
        paint = np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2; l = paint * (key * (1.5, 1.28, 1.) + (.42 + .3 * Y[..., None]) * np.array((.5, .72, 1.)) + .12 + bounce * .9) + rim * (.25, .5, .8) * .55 + gloss * (1, .9, .75) * .9 + soft * (1, .92, .8) * .07
        a = np.clip((1 - np.sqrt(d)) * N / 2, 0, 1); im = np.dstack([np.clip(l, 0, 1) ** (1 / 2.2), a]).reshape(N, k, N, k, 4).mean((1, 3)); row.append(im)
    save('balls', np.concatenate(row, 1), quality=92)

if wanted('light'):  # what a window throws onto wet ground: its own shape with the bars, softer the further it falls, in a smear. 2.6 x 2 tiles, the wall is the upper edge
    W, H, P = 2.6, 2., 100; w, h = int(W * P), int(H * P); y, x = np.mgrid[0:h, 0:w] + .5; gx, gy = x / P - W / 2, y / P; lit = np.zeros((h, w)); K = 900; D = 2.6; T = 1.
    for _ in range(K):
        lx, lz, ld = rng.normal(0, .3), T * 3. + rng.normal(0, .35), D + rng.normal(0, .3); t = ld / (ld + gy); wx, wz = lx + (gx - lx) * t, lz * (1 - t); lit += (np.abs(wx) < .43) & (wz < T) & (np.abs(wx) > .016) & (np.abs(wz - T * .66) > .02)
    smear = np.exp(-(gx / (.5 + .16 * gy)) ** 2) * np.exp(-(gy / .95) ** 1.6); a = (lit / K / (1 + .7 * gy) * .5 + smear * .62) * np.clip((W / 2 - np.abs(gx)) / .5, 0, 1) * np.clip((H - gy) / .7, 0, 1); a /= a.max(); save('light', np.dstack([np.ones((h, w, 3)), a]), quality=90)
if wanted('sill'):  # the kerb around the courtyard: the same stone in the shade of the ring
    im = np.asarray(Image.open(f'{dst}/ring-kerb.webp').convert('RGBA'), float) / 255; save('sill', np.dstack([im[..., :3] ** 1.5 * (.42, .46, .5), im[..., 3]]), quality=90)
if wanted('bill'):  # a sheet of paper stuck to the wall, one corner curling up. Border-image, slice 32
    from PIL import ImageFilter
    N, m, c = 432, 21, 90; y, x = np.mgrid[0:N, 0:N] + .5; r = N - m; sheet = ((x > m) & (x < r) & (y > m) & (y < r) & (x + y < 2 * r - c)).astype(float); fold = ((x > r - c) & (y > r - c) & (x + y < 2 * r - c)).astype(float)
    soft = lambda a, dx, dy, b: np.asarray(Image.fromarray((np.roll(a, (dy, dx), (0, 1)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(b)), float) / 255
    base = np.array((.94, .90, .80)) * (1.04 - .13 * ((x + y) / (2 * N)))[..., None]; fibre = np.asarray(Image.fromarray((rng.random((N, N)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), float)[..., None] / 255 - .5
    rgb = base + fibre * .16; rgb *= 1 - .45 * (soft(fold, -12, -12, 12) * sheet * (1 - fold))[..., None]; t = np.clip((x + y - (2 * r - 2 * c)) / c, 0, 1)[..., None]; rgb = np.where(fold[..., None] > 0, np.array((.99, .96, .88)) * (.78 + .24 * t), rgb)
    sh = np.clip(soft(sheet, 8, 11, 10) * .85, 0, 1); a = sheet + (1 - sheet) * sh; save('bill', np.dstack([rgb * (sheet / np.maximum(a, 1e-4))[..., None], a]), (96, 96), 92)
