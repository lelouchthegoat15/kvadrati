"""Turns linear light passes into pictures. Shared by all scenes (plain Python with numpy and Pillow)."""
import numpy as np
from PIL import Image

def blur(a, sigma):
    """Gaussian blur of a float picture [h, w, 3], done small because the result is soft anyway."""
    h, w = a.shape[:2]; k = max(1, int(sigma / 3)); small = a[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k, -1).mean((1, 3)) if k > 1 else a; s = sigma / k; r = int(s * 3) + 1; g = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * s * s)); g /= g.sum()
    p = np.pad(small, ((r, r), (0, 0), (0, 0)), 'edge'); small = sum(g[i] * p[i:i + small.shape[0]] for i in range(2 * r + 1)); p = np.pad(small, ((0, 0), (r, r), (0, 0)), 'edge'); small = sum(g[i] * p[:, i:i + small.shape[1]] for i in range(2 * r + 1))
    return small if k == 1 else np.stack([np.asarray(Image.fromarray(small[..., c].astype(np.float32), 'F').resize((w, h), Image.BICUBIC)) for c in range(a.shape[2])], -1)

def bloom(a, amount=.09):
    h = a.shape[0]; src = np.minimum(a, 30); return a + amount * (.55 * blur(src, h * .004) + .3 * blur(src, h * .014) + .25 * blur(src, h * .05) + .12 * blur(src, h * .13))

def film(a, exposure=1., sat=1.08):
    """Linear light to display values 0..1: filmic shoulder, highlights lose some colour like on film."""
    x = np.maximum(a, 0) * exposure; lum = (x * [.2126, .7152, .0722]).sum(-1, keepdims=True); x = np.maximum(lum + (x - lum) * sat, 0); peak = x.max(-1, keepdims=True); x = x + (peak - x) * np.clip((peak - 2.2) / 26, 0, .55)
    y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); y = np.clip(y, 0, 1); return np.where(y <= .0031308, y * 12.92, 1.055 * np.power(np.maximum(y, 1e-9), 1 / 2.4) - .055)

def save(a, path, quality=86, seed=1):
    noise = np.random.default_rng(seed).random(a.shape[:2] + (1,)) - .5; Image.fromarray(np.clip(a * 255 + noise + .5, 0, 255).astype(np.uint8)).save(path, quality=quality, **({'method': 6} if path.endswith('webp') else {}))

def cutout(npy, path, size=512, fill=.9, exposure=1., sat=1.12, quality=90):
    """A transparent picture: trims the empty border, centres the object so that it fills `fill` of the square."""
    a = np.load(npy); alpha = np.clip(a[..., 3], 0, 1); rgb = film(a[..., :3] / np.maximum(alpha[..., None], 1e-4), exposure, sat); ys, xs = np.where(alpha > .04)
    im = Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); k = size * fill / max(im.size)
    im = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA'); out = Image.new('RGBA', (size, size)); out.paste(im, ((size - im.width) // 2, (size - im.height) // 2)); out.save(path, quality=quality, method=6)

def picture(npy, path, size=640, exposure=1., sat=1.1, glow=.07, quality=86):
    """A full square picture."""
    a = film(bloom(np.load(npy)[..., :3], glow), exposure, sat); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(path, quality=quality, method=6)
