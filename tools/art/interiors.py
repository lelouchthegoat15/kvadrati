"""Paints the rooms seen through lit windows: an 8 x 5 sheet. python interiors.py <out.png>"""
import math, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
C, COLS, ROWS = 256, 8, 5
R = random.Random(11)
WARM = [(255, 196, 104), (255, 178, 82), (255, 214, 150), (255, 164, 74), (250, 205, 120), (255, 226, 176)]

def mix(a, b, t): return tuple(int(x + (y - x) * t) for x, y in zip(a, b))
def shade(c, k): return tuple(max(0, min(255, int(x * k))) for x in c)

def person(d, x, top, k, dark, pose, flip=1):
    """A silhouette from the waist up. k = head radius."""
    limb = lambda pts, w: [d.line([(x + flip * a * k, top + b * k), (x + flip * c * k, top + e * k)], fill=dark, width=int(w * k)) for (a, b), (c, e) in zip(pts, pts[1:])] + [d.ellipse((x + flip * a * k - w * k / 2, top + b * k - w * k / 2, x + flip * a * k + w * k / 2, top + b * k + w * k / 2), fill=dark) for a, b in pts]
    d.ellipse((x - k * .86, top, x + k * .86, top + 2.1 * k), fill=dark); d.rectangle((x - k * .36, top + 1.7 * k, x + k * .36, top + 2.7 * k), fill=dark)
    if pose in ('bun', 'lean'): d.ellipse((x - k * .45, top - k * .55, x + k * .45, top + k * .35), fill=dark)
    if pose == 'hair': d.rounded_rectangle((x - k * 1.02, top - k * .06, x + k * 1.02, top + 2.9 * k), int(k * .9), fill=dark)
    d.polygon([(x + a * k, top + b * k) for a, b in ((-.4, 2.3), (.4, 2.3), (1.55, 2.75), (1.95, 3.5), (1.5, 9), (-1.5, 9), (-1.95, 3.5), (-1.55, 2.75))], fill=dark)
    if pose == 'phone': limb([(1.6, 3.3), (2.5, 4.9), (1.15, 2.0)], .72)
    elif pose == 'cup': limb([(1.6, 3.3), (2.3, 5.2), (1.0, 4.2)], .72); d.rectangle((x + flip * .6 * k - .34 * k, top + 3.4 * k, x + flip * .6 * k + .34 * k, top + 4.2 * k), fill=(255, 250, 235))
    elif pose == 'up': limb([(1.5, 3.2), (2.2, 1.6), (1.6, -.4)], .7)
    elif pose == 'gym':
        for s in (-1, 1): limb([(s * 1.6, 3.2), (s * 2.6, 2.4), (s * 2.3, .5)], .75)
        d.line((x - 3.6 * k, top + .2 * k, x + 3.6 * k, top + .2 * k), fill=dark, width=int(.3 * k)); [d.rounded_rectangle((x + s * 3.5 * k - .4 * k, top - 1.0 * k, x + s * 3.5 * k + .4 * k, top + 1.4 * k), 4, fill=dark) for s in (-1, 1)]
    else: limb([(1.62, 3.3), (2.05, 5.4), (1.6, 7.6)], .72); limb([(-1.62, 3.3), (-2.05, 5.4), (-1.6, 7.6)], .72)

def cat(d, x, y, k, dark):
    d.ellipse((x - k, y - 1.5 * k, x + k, y + k), fill=dark); d.ellipse((x - .72 * k, y - 2.7 * k, x + .72 * k, y - 1.35 * k), fill=dark)
    for s in (-1, 1): d.polygon([(x + s * .68 * k, y - 2.1 * k), (x + s * .62 * k, y - 3.2 * k), (x + s * .1 * k, y - 2.6 * k)], fill=dark)
    pts = [(x + k * .8 + k * 1.1 * math.sin(t / 7), y + .8 * k - t * k * .16) for t in range(14)]; d.line(pts, fill=dark, width=int(k * .34))

def room(i):
    wall = R.choice(WARM); im = Image.new('RGB', (C, C)); d = ImageDraw.Draw(im); kind = i % 10; extra = i // 10
    for y in range(C): d.line((0, y, C, y), fill=mix(shade(wall, 1.0), shade(wall, 0.42), (y / C) ** 1.3))
    lx = R.randint(70, 186); glow = Image.new('RGB', (C, C)); ImageDraw.Draw(glow).ellipse((lx - 78, -40, lx + 78, 116), fill=shade(wall, .62))
    im = Image.fromarray(np.clip(np.asarray(im).astype(int) + np.asarray(glow.filter(ImageFilter.GaussianBlur(30))).astype(int), 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    dark = shade(wall, .13); mid = shade(wall, .36)
    if kind != 7: d.line((lx, 0, lx, 40), fill=dark, width=3); d.polygon((lx - 26, 62, lx + 26, 62, lx + 13, 38, lx - 13, 38), fill=(255, 246, 214))
    def plant(x, h=70):
        d.polygon((x - 20, C - 34, x + 20, C - 34, x + 14, C, x - 14, C), fill=shade((200, 90, 50), .6))
        for k in range(9): a = (k - 4) * 12; d.line([(x, C - 30), (x + a * .6, C - 30 - h * .8), (x + a, C - 30 - h + abs(a) * .9)], fill=mix(dark, (30, 80, 40), .5), width=8, joint='curve')
    if kind == 0: person(d, R.randint(100, 156), 74 + 8 * extra, 21, dark, ('phone', 'cup', 'hair', 'up')[extra], R.choice((-1, 1)))
    if kind == 1:
        for y in (96, 146, 196):
            d.rectangle((24, y, 150, y + 6), fill=dark); x = 28
            while x < 140: w = R.randint(6, 13); h = R.randint(24, 40); d.rectangle((x, y - h, x + w, y), fill=shade(R.choice(WARM + [(220, 90, 60), (70, 150, 150)]), R.uniform(.25, .7))); x += w + 2
        cat(d, 196, 232, 22, dark)
    if kind == 2:  # kitchen
        d.rectangle((0, 178, C, 190), fill=dark); d.rectangle((16, 74, 110, 130), fill=mid); d.rectangle((120, 74, 236, 130), fill=mid); d.rectangle((0, 190, C, C), fill=shade(wall, .3)); d.rounded_rectangle((44, 148, 92, 178), 6, fill=dark); d.line((68, 140, 68, 150), fill=dark, width=8)
        if extra % 2: person(d, 176, 92, 19, dark, 'bun')
    if kind == 3: plant(60, 100); plant(168, 74)
    if kind == 4:  # two at a table
        person(d, 78, 96, 18, dark, 'cup', 1); person(d, 180, 104, 17, dark, ('hair', 'bun', 'cup', 'hair')[extra], -1); d.rectangle((24, 222, 232, 232), fill=dark)
    if kind == 5: cat(d, 128, 214, 32, dark)
    if kind == 6:
        d.rectangle((34, 60, 130, 126), fill=dark); d.rectangle((41, 67, 123, 119), fill=shade((90, 160, 170), .8)); d.polygon((41, 119, 78, 82, 100, 104, 110, 94, 123, 119), fill=shade(wall, .5)); person(d, 186, 92, 19, dark, ('gym', 'hair', 'gym', 'phone')[extra], -1) if extra % 2 == 0 else plant(196, 84)
    if kind == 7:  # television, or an aquarium
        im = Image.new('RGB', (C, C)); d = ImageDraw.Draw(im); a, b = ((86, 150, 214), (18, 40, 78)) if extra != 2 else ((40, 190, 190), (8, 60, 74))
        for y in range(C): d.line((0, y, C, y), fill=mix(a, b, (y / C) ** .8))
        if extra != 2: d.rectangle((40, 96, 216, 200), fill=(12, 22, 40)); d.rectangle((49, 105, 207, 191), fill=(210, 236, 255)); d.rectangle((49, 105, 128, 191), fill=(255, 190, 90) if extra % 2 else (120, 190, 250)); d.rectangle((49, 160, 207, 191), fill=(60, 150, 90)); d.ellipse((60, 196, 108, 246), fill=(8, 14, 26)); d.ellipse((140, 204, 184, 250), fill=(8, 14, 26))
        else:
            d.rectangle((20, 84, 236, 206), fill=(120, 240, 232)); d.rectangle((20, 188, 236, 206), fill=(214, 180, 110)); d.rectangle((10, 206, 246, C), fill=(10, 30, 36))
            for x, y, c in ((70, 120, (255, 130, 50)), (130, 150, (255, 200, 60)), (186, 116, (240, 90, 60))): d.ellipse((x - 17, y - 9, x + 17, y + 9), fill=c); d.polygon((x - 14, y, x - 30, y - 10, x - 30, y + 10), fill=c)
    if kind == 8:  # wardrobe, somebody changing the bulb
        d.rectangle((156, 60, 240, C), fill=mid); d.rectangle((163, 68, 196, 240), fill=shade(wall, .26)); d.rectangle((200, 68, 233, 240), fill=shade(wall, .26)); person(d, 78, 84, 20, dark, ('up', 'lean', 'cup', 'up')[extra], 1)
    if kind in (1, 3, 9) or R.random() < .42:  # curtains
        cloth = shade(R.choice([wall, (214, 92, 60), (70, 140, 140), (230, 220, 200), (190, 60, 60)]), .72); w = R.randint(26, 52)
        for side in (0, 1):
            for x in range(w): k = .62 + .38 * abs(((x // 9) % 2) - (x % 9) / 9); xx = x if side == 0 else C - 1 - x; d.line((xx, 0, xx, C), fill=shade(cloth, k))
    if kind == 9:  # net curtain over the whole window, somebody behind it
        if extra % 2: person(d, 128, 84, 22, dark, 'hair')
        net = Image.new('RGB', (C, C), shade(wall, .92)); nd = ImageDraw.Draw(net)
        for x in range(0, C, 12): nd.line((x, 0, x, C), fill=shade(wall, .7), width=5)
        im = Image.blend(im, net, .62)
    return im.filter(ImageFilter.GaussianBlur(1.2))

sheet = Image.new('RGB', (C * COLS, C * ROWS))
for i in range(COLS * ROWS): sheet.paste(room(i), ((i % COLS) * C, (i // COLS) * C))
sheet.save(sys.argv[1])
