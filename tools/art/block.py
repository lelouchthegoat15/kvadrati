"""The apartment block: walls, windows, the home-made balcony extensions, roof, sign. Used by the big scenes."""
import math, os, random
from kit import *

FL, BAY, GROUND = 3.0, 3.3, 3.8
ATLAS = os.environ.get('KV_ROOMS', 'interiors.png')
LETTERS = {
    'k': ['.....', '.....', '..##.', '....#', '....#', '..##.', '....#', '#...#', '#...#', '#...#', '.###.'], 'v': ['.....', '.....', '.###.', '#...#', '....#', '..##.', '....#', '#...#', '#...#', '#...#', '.###.'],
    'a': ['.....', '.....', '.##..', '...#.', '....#', '#...#', '#...#', '.###.'], 'd': ['.......', '.......', '.##.##.', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '.#..##.', '..##...', '.#..##.', '......#'],
    'r': ['...####', '.##....', '#.#.##.', '##.#..#', '#..#..#', '#..#..#', '#.....#', '#.....#'], 't': ['.......', '...#...', '..###..', '.#.#.#.', '#..#..#', '#..#..#', '#..#..#', '#.....#', '#.....#', '.#...#.', '..###..'],
    'i': ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '#...#', '#...#'],
    'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'], 'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'], 'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'], 'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'], 'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'], 'I': ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
}

def spell(word):
    px, left = [], 0
    for ch in word:
        g = LETTERS[ch]; px += [(left + x, y) for y, row in enumerate(g) for x, c in enumerate(row) if c == '#']; left += len(g[0]) + 1
    return px, left - 1, max(len(LETTERS[c]) for c in word)

def materials(rng):
    mat('panel', '#b9c4c0', .8, vary=.16, bump=.25, scale=14); mat('panel2', '#a9b9bb', .8, vary=.16, bump=.25, scale=14); mat('trim', '#dfe5e0', .7, vary=.08); mat('slab', '#93a2a2', .85, vary=.1, bump=.2)
    mat('frame', '#e9ece6', .5); mat('frame-old', '#7b5a3c', .6, vary=.1); mat('frame-dark', '#24343b', .4); mat('metal', '#6d7f86', .45, .7, vary=.1); mat('dark', '#16262d', .6); mat('rust', '#8c4a2c', .8, .2, vary=.25, bump=.2)
    mat('glass', '#0b1a22', .06, coat=1.); mat('ac', '#dfe4e2', .5); mat('grille', '#4a5a60', .5); mat('dish', '#d7dedc', .45); mat('pot', '#b5532f', .8); mat('leaf', '#2c6a45', .7, vary=.35)
    for name, c in dict(blue='#3a7ca5', green='#4d8f6d', cream='#dcc99c', brick='#a4502f', teal='#2b7a78', mustard='#c9922e', white='#dde3df', wood='#8a5a34', rose='#b8604f').items(): mat('clad-' + name, c, .62, vary=.14, bump=.12, scale=10)
    for g in 'abc': mat('lit-' + g, '#ffffff', .3, emit=2.5, group='flats-' + g, image=ATLAS)
    for name, c in PLAYERS.items(): mat('win-' + name, c, .3, emit=2.5, group='players')
    for i, c in enumerate(['#d6452f', '#f0ede2', '#2f6fae', '#e0a526', '#3b8f6a', '#1f3138']): mat(f'cloth{i}', c, .9, vary=.1)

class Block:
    def __init__(self, g, rng, on=.62): self.g, self.r, self.on = g, rng, on; self.colored = list(PLAYERS); rng.shuffle(self.colored); self.owner = None
    def room(self, w, h, at, rot=(0, 0, 0)):
        """Whoever lives behind this window: lit, dark, or lit in a player's colour."""
        g, r = self.g, self.r
        if self.owner: g.pane('win-' + self.owner, w, h, at, rot); return
        if self.colored and r.random() < .115: g.pane('win-' + self.colored.pop(), w, h, at, rot); return
        if r.random() > self.on: g.pane('glass', w, h, at, rot); return
        c, k = r.randrange(8), r.randrange(5); q = w / h; cu = min(1, q) * .97; cv = min(1, 1.25 / q) * .97; du = (1 - cu) * r.uniform(.35, .65)  # cropped, never squeezed
        g.pane('lit-' + r.choice('abc'), w, h, at, rot, ((c + du) / 8, (k + .985 - cv) / 5, (c + du + cu) / 8, (k + .985) / 5))
    def frame(self, w, h, at, m='frame', bars=1, rail=None, t=.09, rot=0.):
        g = self.g; x, y, z = at; g.push(at, (0, 0, rot))
        for s in (-1, 1): g.box(m, (t, .1, h + t), (s * w / 2, 0, 0), bevel=.012); g.box(m, (w + t, .1, t), (0, 0, s * h / 2), bevel=.012)
        for i in range(bars): g.box(m, (t * .8, .08, h), (-w / 2 + w * (i + 1) / (bars + 1), 0, 0), bevel=.01)
        if rail is not None: g.box(m, (w, .08, t * .8), (0, 0, rail), bevel=.01)
        g.pop()
    def wall(self, w, h, ow, oh, sill, m, depth=.36, door=None):
        """A wall panel around one opening, in the local frame of the bay."""
        g = self.g; s = .015; y = depth / 2; zt = sill + oh
        g.box(m, (w - 2 * s, depth, sill - s), (0, y, sill / 2), bevel=.012); g.box(m, (w - 2 * s, depth, h - zt - s), (0, y, (h + zt) / 2), bevel=.012)
        side = (w - ow) / 2 - s
        for k in (-1, 1): g.box(m, (side, depth, oh), (k * (ow / 2 + side / 2), y, sill + oh / 2), bevel=.012)
    def ac(self, x, z, y=-.32):
        g = self.g; g.box('ac', (.92, .36, .62), (x, y, z), bevel=.03); g.cyl('grille', .23, .02, (x - .12, y - .185, z), (math.pi / 2, 0, 0), 20); g.cyl('dark', .19, .025, (x - .12, y - .187, z), (math.pi / 2, 0, 0), 20); g.cyl('ac', .05, .03, (x - .12, y - .19, z), (math.pi / 2, 0, 0), 12)
        for k in (-.3, .3): g.box('metal', (.05, .4, .05), (x + k, y + .06, z - .35), bevel=0)
        g.rod('ac', (x + .42, y + .1, z + .1), (x + .42, .0, z + .5), .025)
    def dish(self, at, r=.42, turn=.3): g = self.g; g.push(at, (math.radians(62), 0, turn)); g.cyl('dish', r * .12, .1, (0, 0, -.02), seg=24, r2=r); g.rod('metal', (0, 0, .02), (0, 0, r * .9), .015); g.box('dark', (.07, .07, .1), (0, 0, r * .9), bevel=.01); g.pop(); g.rod('metal', at, (at[0], at[1] + .4, at[2] - .3), .025)
    def plant(self, at, k=1.):
        g, r = self.g, self.r; x, y, z = at; g.cyl('pot', .1 * k, .2 * k, (x, y, z + .1 * k), seg=12, r2=.14 * k)
        for _ in range(6): g.ball('leaf', .13 * k, (x + r.uniform(-.12, .12) * k, y + r.uniform(-.1, .1) * k, z + r.uniform(.26, .5) * k), (1, 1, 1.3), 8, .18, r)
    def laundry(self, x0, x1, y, z):
        g, r = self.g, self.r; g.wire('dark', (x0, y, z), (x1, y, z), .05, .012, 5); x = x0 + .12
        while x < x1 - .3:
            w = r.uniform(.24, .5); h = r.uniform(.4, .85); m = f'cloth{r.randrange(6)}'; z1 = z - .03
            if r.random() < .3: g.prism(m, [(-w / 2, 0), (w / 2, 0), (w / 2 + .14, -.16), (w / 2 + .05, -.26), (w * .4, -.18), (w * .4, -h), (-w * .4, -h), (-w * .4, -.18), (-w / 2 - .05, -.26), (-w / 2 - .14, -.16)][::-1], .025, (x + w / 2, y, z1), (0, 0, r.uniform(-.1, .1)), .006); w += .2
            else: g.box(m, (w, .025, h), (x + w / 2, y, z1 - h / 2), (r.uniform(-.04, .04), 0, 0), .006)
            x += w + r.uniform(.05, .16)
    # ---- one flat each: local frame, x centred, z from the floor, -y is outside
    def plain(self, m):
        w, h, s = 1.7, 1.5, .95; r = self.r; self.wall(BAY, FL, w, h, s, m); self.room(w, h, (0, .26, s + h / 2)); self.frame(w, h, (0, .16, s + h / 2), r.choice(['frame', 'frame', 'frame-old']), 1, r.choice([None, h * .22]))
        self.g.box('trim', (w + .3, .3, .07), (0, -.07, s - .04), bevel=.015)
        if r.random() < .5: self.ac(r.choice([-1.05, 1.05]), r.uniform(.45, .75))
        if r.random() < .35: self.dish((r.choice([-1.2, 1.2]), -.42, 2.3), turn=r.uniform(-.2, .7))
        if r.random() < .4: [self.plant((x, -.12, s), .8) for x in (-.5, .35)]
    def balcony(self, m, d=1.25):
        g, r = self.g, self.r; self.wall(BAY, FL, 2.1, 2.25, .1, m); self.room(2.1, 2.25, (0, .28, 1.22)); self.frame(2.1, 2.25, (0, .17, 1.22), 'frame', 2, .35)
        g.box('slab', (BAY - .25, d, .16), (0, -d / 2, .0), bevel=.02); w = BAY - .35; kind = r.randrange(3)
        if kind == 0:
            for k in range(15): g.box('metal', (.035, .035, .95), (-w / 2 + w * k / 14, -d + .06, .55), bevel=0)
            for s in (-1, 1): [g.box('metal', (.035, .035, .95), (s * w / 2, -d + .06 + d * k / 5, .55), bevel=0) for k in range(5)]
            g.box('metal', (w + .08, .07, .06), (0, -d + .06, 1.05), bevel=.01); [g.box('metal', (.07, d, .06), (s * w / 2, -d / 2, 1.05), bevel=.01) for s in (-1, 1)]
        else:
            c = r.choice(['clad-teal', 'clad-mustard', 'trim', 'clad-rose', 'clad-blue']); g.box(c, (w, .07, .92), (0, -d + .05, .55), bevel=.015); [g.box(c, (.07, d - .1, .92), (s * w / 2, -d / 2, .55), bevel=.015) for s in (-1, 1)]; g.box('trim', (w + .12, .14, .07), (0, -d + .05, 1.04), bevel=.015)
        what = r.random()
        if what < .5: self.laundry(-w / 2, w / 2, -d - .12, 2.35); [g.rod('metal', (s * w / 2, 0, 2.35), (s * w / 2, -d - .15, 2.35), .02) for s in (-1, 1)]
        elif what < .8: [self.plant((x, -d + .3, .1), r.uniform(1.1, 1.7)) for x in (-1.1, -.6, .9)]
        else: self.bike((.3, -d + .32, .1))
    def bike(self, at):
        g = self.g; g.push(at)
        for x in (-.48, .48):
            for k in range(16): a, b = k * math.pi / 8, (k + 1) * math.pi / 8; g.rod('dark', (x + .3 * math.cos(a), 0, .32 + .3 * math.sin(a)), (x + .3 * math.cos(b), 0, .32 + .3 * math.sin(b)), .022, 5)
        for a, b in (((-.48, 0, .32), (-.1, 0, .72)), ((-.1, 0, .72), (.34, 0, .74)), ((.34, 0, .74), (.0, 0, .34)), ((.0, 0, .34), (-.48, 0, .32)), ((-.1, 0, .8), (.0, 0, .34)), ((.48, 0, .32), (.33, 0, .92))): g.rod('clad-brick', a, b, .026)
        g.box('dark', (.24, .1, .05), (-.12, 0, .84)); g.rod('dark', (.33, -.2, .95), (.33, .2, .95), .02); g.pop()
    def loggia(self, m, d=1.25, clad=None, wide=BAY - .16, struts=False):
        """A balcony somebody glazed. The deeper ones hang on struts: the Tbilisi classic."""
        g, r = self.g, self.r; clad = clad or 'clad-' + r.choice(['white', 'blue', 'green', 'cream', 'teal', 'wood', 'mustard', 'rose', 'brick']); g.box(m, (BAY - .03, .3, FL - .03), (0, .15, FL / 2), bevel=.012)
        w = wide; ph = r.uniform(.8, 1.05); top = FL - .22; gh = top - ph; f = r.choice(['frame', 'frame', 'frame-old', 'frame-dark'])
        g.box('slab', (w + .08, d + .05, .16), (0, -d / 2, .02), bevel=.02); g.box(clad, (w, .08, ph), (0, -d + .04, ph / 2 + .05), bevel=.012); g.box('slab' if r.random() < .5 else 'metal', (w + .16, d + .16, .1), (0, -d / 2, FL - .12), (r.uniform(-.03, .03), 0, 0), .02)
        for s in (-1, 1): g.box(clad, (.08, d, ph), (s * (w / 2 - .04), -d / 2, ph / 2 + .05), bevel=.012); self.room(d - .16, gh, (s * (w / 2 - .06), -d / 2, ph + gh / 2), (0, 0, s * math.pi / 2)); self.frame(d - .1, gh, (s * (w / 2 - .03), -d / 2, ph + gh / 2), f, 1, None, .08, s * math.pi / 2)
        if r.random() < .5:  # ribs of a corrugated sheet, or planks
            n = int(w / .16); [g.box(clad, (.07, .05, ph - .06), (-w / 2 + .1 + k * (w - .2) / (n - 1), -d - .01, ph / 2 + .05), bevel=.01) for k in range(n)]
        parts = r.choice([1, 2, 3]); pw = (w - .1) / parts
        for k in range(parts): x = -w / 2 + .05 + pw * (k + .5); self.room(pw - .06, gh, (x, -d + .1, ph + gh / 2)); self.frame(pw - .04, gh, (x, -d + .03, ph + gh / 2), f, r.choice([0, 1, 1, 2]), r.choice([None, gh * .2, gh * .28]), .08)
        if struts:
            for s in (-1, 1): g.rod('rust', (s * (w / 2 - .2), -d + .15, .0), (s * (w / 2 - .2), .0, -1.5), .055); g.rod('rust', (s * (w / 2 - .2), -d + .15, -.06), (s * (w / 2 - .2), 0, -.06), .06)
            g.rod('rust', (-w / 2 + .1, -d + .15, -.06), (w / 2 - .1, -d + .15, -.06), .06)
        if r.random() < .4: self.ac(r.choice([-.9, .9]), ph * .55, -d - .2)
        if r.random() < .3: self.dish((r.choice([-1, 1]) * w * .4, -d - .15, FL + .1), turn=r.uniform(-.2, .7))
    def flat(self, kind, m):
        r = self.r
        if kind == 'plain': self.plain(m)
        elif kind == 'balcony': self.balcony(m)
        elif kind == 'loggia': self.loggia(m)
        else: self.loggia(m, r.uniform(2.0, 2.7), wide=r.uniform(2.7, BAY + .1), struts=True)
    def facade(self, x0, bays, floors, at_y=0., owners=None):
        """Flats on a wall that starts at x0. Each column keeps its habit, every flat does it its own way.
        owners: {(bay, floor): colour name}: whole flats lit in a player's colour (instead of single random windows)."""
        g, r = self.g, self.r; self.colored = [] if owners else self.colored; owners and g.build('before'); habits = [r.choice(['plain', 'plain', 'loggia', 'loggia', 'balcony', 'kamikaze']) for _ in range(bays)]
        for i in range(bays):
            for f in range(floors):
                kind = habits[i] if r.random() < .66 else r.choice(['plain', 'balcony', 'loggia', 'loggia', 'kamikaze']); m = 'panel' if (i // 3 + f) % 5 else 'panel2'
                self.owner = (owners or {}).get((i, f)); g.push((x0 + (i + .5) * BAY, at_y, GROUND + f * FL)); self.flat(kind, m); g.pop()
                if owners:
                    for ob in g.build('flat'): ob.pass_index = 1 + f * bays + i  # which flat a pixel belongs to
        self.owner = None

def sign(g, word, pitch, base, y, group='sign', x=0.):
    """The word as square bulbs on a scaffold. `base` is the height of its feet."""
    mat('bulb', '#ffb326', .3, emit=6.2, group=group); mat('box', '#1b2b32', .5, .4); mat('scaffold', '#33464e', .5, .6)
    px, w, h = spell(word); W, H = w * pitch, h * pitch; z0 = base + 1.1; left = x - W / 2
    for c, row in px:
        p = (left + (c + .5) * pitch, y, z0 + (h - row - .5) * pitch); g.box('box', (pitch * .96, .34, pitch * .96), p, bevel=.03); g.box('bulb', (pitch * .86, .1, pitch * .86), (p[0], y - .2, p[2]), bevel=.05)
    for k in range(4): z = z0 + H * (.06 + .29 * k); g.box('scaffold', (W + 1.2, .09, .09), (x, y + .26, z), bevel=0)
    n = 10
    for k in range(n + 1):
        px_ = left - .3 + (W + .6) * k / n; g.box('scaffold', (.11, .11, H + 1.6), (px_, y + .34, base + (H + 1.6) / 2), bevel=0); g.rod('scaffold', (px_, y + .34, base + H * .8), (px_, y + 3.4, base), .05)
        if k < n: g.rod('scaffold', (px_, y + .36, base + .1), (px_ + (W + .6) / n, y + .36, base + 1.5), .03)
    return W, H, z0
