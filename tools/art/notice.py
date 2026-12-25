"""python notice.py <client/src/builds/skin>: the cork of the notice board in the entrance hall, as a tile that repeats in both directions."""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

N, OVER = 512, 2  # size of the tile, supersampling
dst = sys.argv[1]; os.makedirs(dst, exist_ok=True)
rng = np.random.default_rng(7); size = N * OVER
grid = np.stack(np.meshgrid(np.arange(size), np.arange(size), indexing='ij'), -1).reshape(-1, 2) / OVER
soft = lambda s: gaussian_filter(rng.standard_normal((size, size)), s * OVER, mode='wrap')
unit = lambda a: (a - a.mean()) / a.std()

def grains(count, squeeze=1.):
    """Irregular crumbs pressed together: which one a point belongs to, and how far it is from the seam."""
    seeds = rng.random((count, 2)) * N; tree = cKDTree(seeds, boxsize=N)
    bent = (grid + np.stack([unit(soft(3)).ravel(), unit(soft(3)).ravel()], -1) * 1.7 * squeeze) % N
    d, i = tree.query(bent, k=2); return i[:, 0].reshape(size, size), (d[:, 1] - d[:, 0]).reshape(size, size)

big, seam = grains(2300); fine, crack = grains(11000, .6)
tone = rng.normal(0, 1, 2300); tone[rng.random(2300) < .055] = -4.2; tone[rng.random(2300) < .05] = 2.6  # some of the bark, some very light ones
crumb = rng.normal(0, 1, 11000); crumb[rng.random(11000) < .03] = -4
value = .078 * tone[big] + .034 * crumb[fine] + .018 * unit(soft(1)) + .03 * unit(soft(38))
value -= .15 * np.exp(-seam / 1.1) + .045 * np.exp(-crack / .7)
height = gaussian_filter(np.minimum(seam, 4) * .5 + .35 * tone[big] + .22 * crumb[fine], .8 * OVER, mode='wrap')
light = np.roll(height, (1, 1), (0, 1)) - np.roll(height, (-1, -1), (0, 1))  # the lamp hangs to the upper left
value = np.clip(.58 + value - .115 * light, 0, 1)[..., None]
dark, mid, bright = (np.array(c) / 255 for c in ((58, 30, 14), (176, 118, 66), (232, 187, 128)))
rgb = np.where(value < .55, dark + (mid - dark) * (value / .55), mid + (bright - mid) * ((value - .55) / .45))
im = Image.fromarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)).resize((N, N), Image.LANCZOS)
path = f'{dst}/cork.webp'; im.save(path, quality=72, method=6); print(path, im.size, os.path.getsize(path) // 1024, 'KB')
