"""python finish-office.py <folder with .npy> <client/src/lobby/skin>: frames, sprites and cut-outs of the office corner"""
import os, sys
import numpy as np
from PIL import Image
from grade import bloom, film
src, dst = sys.argv[1:]; os.makedirs(dst, exist_ok=True)

def load(name, exposure=1.):
    a = np.load(f'{src}/{name}.npy'); al = np.clip(a[..., 3:], 0, 1); rgb = np.clip(film(a[..., :3] / np.maximum(al, 1e-4), exposure), 0, 1); noise = (np.random.default_rng(1).random(al.shape) - .5) / 255
    return Image.fromarray((np.dstack([np.clip(rgb + noise, 0, 1), al]) * 255 + .5).astype(np.uint8), 'RGBA')
def crop(im, level=128): return im.crop(im.getchannel('A').point(lambda v: 255 if v >= level else 0).getbbox())
def small(im, size): return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
def save(im, name, quality=88): path = f'{dst}/office-{name}.webp'; im.save(path, quality=quality, method=6); print(name, im.size, os.path.getsize(path) // 1024, 'KB')
def strip(ims, name): s = Image.new('RGBA', (sum(i.width for i in ims), ims[0].height)); [s.paste(i, (k * i.width, 0)) for k, i in enumerate(ims)]; save(s, name)
def has(name): return os.path.exists(f'{src}/{name}.npy')

for name in ('cabinet', 'housing', 'sign', 'box'):
    if has(name): save(small(crop(load(name, 1.55 if name == 'sign' else 1.)), (480, 480)), name)
if has('breaker6'): strip([small(load(f'breaker{i}'), (176, 120)) for i in range(7)], 'breaker')
LAMPS = 'off amber red orange yellow lime green aqua sky blue violet pink brown white'.split()
if has('lamp-white'): strip([small(crop(load(f'lamp-{n}')), (56, 56)) for n in LAMPS], 'lamps')
if has('rail'):  # tiles downwards: the light must not change along it
    im = crop(load('rail')); a = np.asarray(im, np.float32); m = a[:, 4:40, :3].mean((1, 2), keepdims=True); a[..., :3] = np.clip(a[..., :3] * m.mean() / m, 0, 255); im = Image.fromarray(a.astype(np.uint8), 'RGBA'); save(small(im, (72, round(72 * im.height / im.width))), 'rail')
if has('seal'): im = crop(load('seal'), 20); save(small(im, (96, round(96 * im.height / im.width))), 'seal')
if has('street'):  # the wall and the ground in front of it, one picture each
    a = film(bloom(np.load(f'{src}/street.npy')[..., :3], .05)); h = round(a.shape[0] * 2.95 / 4.35); im = Image.fromarray((np.clip(a + (np.random.default_rng(1).random(a.shape[:2] + (1,)) - .5) / 255, 0, 1) * 255 + .5).astype(np.uint8)); save(im.crop((0, 0, im.width, h)), 'wall', 80); save(im.crop((0, h, im.width, im.height)), 'ground', 78)
