"""The twelve rooms behind the windows of the join form, each lit in its player's colour. python join-rooms.py <out folder>"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
PLAYERS = dict(red='#ff4d3d', orange='#ff8a1f', yellow='#ffd23c', lime='#a6e22e', green='#22b45a', aqua='#2ad5c1', sky='#4db8ff', blue='#3d63f5', violet='#9a5cf5', pink='#ff6cb4', brown='#a86a3c', white='#f3f1e7')
K, W, H = 2, 480, 320  # supersampling, size

def props(d, c, i, r):
    """What stands in the room. The middle stays free: that is where the player looks out."""
    dark, mid = [tuple(int(v * k) for v in c) for k in (.10, .34)]; q = lambda *a: [v * K for v in a]
    def shelf(x):
        for y in (110, 170, 230):
            d.rectangle(q(x, y, x + 92, y + 6), fill=dark); t = x + 4
            while t < x + 84: w = r.randint(6, 12); h = r.randint(24, 40); d.rectangle(q(t, y - h, t + w, y), fill=tuple(int(v * r.uniform(.12, .5)) for v in c)); t += w + 2
    def plant(x, k=1.):
        d.polygon(q(x - 20 * k, 290, x + 20 * k, 290, x + 14 * k, 330, x - 14 * k, 330), fill=dark)
        for a in range(-4, 5): d.line(q(x, 292, x + a * 9 * k, 292 - 60 * k, x + a * 15 * k, 292 - (84 - abs(a) * 9) * k), fill=dark, width=int(9 * K * k), joint='curve')
    def cat(x): d.ellipse(q(x - 26, 262, x + 26, 326), fill=dark); d.ellipse(q(x - 18, 232, x + 18, 268), fill=dark); [d.polygon(q(x + s * 17, 250, x + s * 15, 222, x + s * 2, 238), fill=dark) for s in (-1, 1)]; d.arc(q(x + 14, 250, x + 52, 316), 200, 80, fill=dark, width=8 * K)
    def frame(x, y): d.rectangle(q(x, y, x + 70, y + 54), fill=dark); d.rectangle(q(x + 6, y + 6, x + 64, y + 48), fill=mid); d.polygon(q(x + 6, y + 48, x + 28, y + 22, x + 42, y + 36, x + 50, y + 28, x + 64, y + 48), fill=dark)
    def wardrobe(x): d.rectangle(q(x, 96, x + 88, 330), fill=mid); [d.rectangle(q(x + 6 + 40 * j, 104, x + 42 + 40 * j, 322), fill=tuple(int(v * .22) for v in c)) for j in (0, 1)]
    def kitchen(): d.rectangle(q(0, 238, W, 250), fill=dark); d.rectangle(q(70, 92, 170, 150), fill=mid); d.rectangle(q(310, 92, 410, 150), fill=mid); d.rounded_rectangle(q(104, 204, 152, 238), 8 * K, fill=dark); d.line(q(128, 196, 128, 206), fill=dark, width=8 * K)
    def guitar(x): d.line(q(x, 150, x + 10, 250), fill=dark, width=9 * K); d.ellipse(q(x - 18, 232, x + 34, 284), fill=dark); d.ellipse(q(x - 26, 266, x + 44, 330), fill=dark)
    def tv(x): d.rectangle(q(x, 190, x + 104, 254), fill=dark); d.rectangle(q(x + 6, 196, x + 98, 248), fill=tuple(int(120 + v * .5) for v in c)); d.rectangle(q(x - 8, 262, x + 112, 330), fill=dark)
    [lambda: (shelf(84), plant(396, .9)), lambda: (kitchen(),), lambda: (frame(86, 110), cat(372)), lambda: (plant(98, 1.1), wardrobe(322)), lambda: (shelf(312), guitar(112)), lambda: (tv(66), frame(330, 96)),
     lambda: (wardrobe(74), plant(392, 1.)), lambda: (frame(330, 104), shelf(80)), lambda: (cat(104), shelf(316)), lambda: (kitchen(), plant(404, .8)), lambda: (guitar(382), frame(82, 100)), lambda: (tv(318), plant(92, 1.))][i]()

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
for i, (name, hexa) in enumerate(PLAYERS.items()):
    r = random.Random(40 + i); c = np.array([int(hexa[k:k + 2], 16) for k in (1, 3, 5)], float); lx = r.uniform(.36, .64); y, x = np.mgrid[0:H * K, 0:W * K]; x = x / (W * K); y = y / (H * K)
    v = np.exp(-(((x - lx) * 1.5) ** 2 + ((y - .2) * 1.05) ** 2) * 3.6)[..., None]; a = c * (.58 + .5 * v) + (255 - c) * np.clip(v - .6, 0, 1) * .8
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); props(d, c, i, r)
    q = lambda *t: [u * K for u in t]; cx = lx * W; d.line(q(cx, 0, cx, 34), fill=tuple(int(u * .1) for u in c), width=3 * K); d.polygon(q(cx - 30, 58, cx + 30, 58, cx + 15, 32, cx - 15, 32), fill=tuple(int(255 - (255 - u) * .12) for u in c))
    a = np.asarray(im).astype(float); wide = r.uniform(.12, .17); xs = np.arange(W * K) / (W * K); fold = .56 + .2 * np.sin(xs * W * .42 + i) + .06 * np.sin(xs * W * .97)
    for side in (0, 1):  # curtains, a little wider at the top
        t = xs if side == 0 else 1 - xs; edge = wide * (1 + .16 * np.cos(np.arange(H * K) / (H * K) * 3.0))[:, None]; m = np.clip((edge - t[None, :]) * W * K / 3, 0, 1)[..., None]; a = a * (1 - m) + (c * .92)[None, None] * fold[None, :, None] * (1 - .25 * (y[..., None])) * m
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.6)).save(f'{out}/room-{name}.png')
sheet = Image.new('RGB', (W * 4 // 2, H * 3 // 2))
for i, name in enumerate(PLAYERS): sheet.paste(Image.open(f'{out}/room-{name}.png').resize((W // 2, H // 2)), ((i % 4) * W // 2, (i // 4) * H // 2))
sheet.save(f'{out}/rooms.png')
