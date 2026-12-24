"""Light passes -> textures for the shader in client/src/home/Scene.tsx, plus one finished picture for browsers without WebGL.
python hero-pack.py <folder with passes> <client/src/home/scene> [stems...]"""
import json, os, sys
import numpy as np
from PIL import Image
from grade import bloom, film, save
RANGE = dict(base=3., yard=7., sign=9., flats=5., players=5.)  # brightest value each texture can hold; the same numbers are in Scene.tsx
src, dst, *stems = sys.argv[1:]; os.makedirs(dst, exist_ok=True)
for stem in stems or ['wide-ka', 'wide-en', 'tall-ka', 'tall-en']:
    size, total = 0, 0
    for name, top in RANGE.items():
        a = bloom(np.load(f'{src}/{stem}-{name}.npy')[..., :3]); total = total + a * dict(flats=.8).get(name, 1)
        path = f'{dst}/{stem}-{name}.webp'; save(np.clip(a / top, 0, 1) ** (1 / 2.2), path, 93 if name == 'base' else 90); size += os.path.getsize(path)
    near = np.load(f'{src}/{stem}-depth.npy')[..., 0]; Image.fromarray((np.clip(near, 0, 1) * 255 + .5).astype(np.uint8)).resize((near.shape[1] // 2, near.shape[0] // 2), Image.BILINEAR).save(f'{dst}/{stem}-depth.webp', quality=88, method=6)
    f = np.load(f'{src}/{stem}-flat.npy')[..., 0]; ids = np.where(f > 0, np.round(60 / np.maximum(f, 1e-6)), 0); ids = np.where(ids > 200, 0, ids).astype(np.uint8)
    Image.fromarray(np.dstack([ids] * 3)[::2, ::2]).save(f'{dst}/{stem}-flat.webp', lossless=True, method=6)
    size += sum(os.path.getsize(f'{dst}/{stem}-{n}.webp') for n in ('depth', 'flat')); save(film(total), f'{dst}/{stem}-still.webp', 88)
    m = json.load(open(f'{src}/{stem}.json')); m['owners'] = {k: v[1] * m['bays'] + v[0] + 1 for k, v in m['owners'].items()}; m['ratio'] = near.shape[1] / near.shape[0]; m['pieces'] = .024 if stem.startswith('wide') else .06; m.pop('flats'); json.dump(m, open(f'{dst}/{stem}.json', 'w'), separators=(',', ':'))  # pieces: half their size
    print(stem, size // 1024, 'KB of layers,', os.path.getsize(f'{dst}/{stem}-still.webp') // 1024, 'KB still')
