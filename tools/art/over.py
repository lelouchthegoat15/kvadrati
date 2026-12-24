"""The last evening of a game: the block of hero.py with an empty name board on the roof and a podium of three small houses in the yard.
The name, the colour of the flats, the players and the confetti are drawn live by client/src/home/Scene.tsx.
blender -b --factory-startup -P over.py -- <out folder> <wide|tall> <width> <samples> [passes...]
then: python hero-pack.py <out folder> <tmp> wide-over tall-over, and tmp/<shape>-over-<layer>.webp -> client/src/panels/skin/over-<shape>-<layer>.webp"""
import json, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); at = sys.argv.index('--') + 1; out, shape, width, samples, *groups = sys.argv[at:]
sys.path.insert(0, here); sys.argv[at:] = [out, shape, 'over', width, samples, *groups]
import block

# The twelve flats that are plain colour on the home page have people in them tonight. Their own dice: the rest of the facade must not change.
tonight, somebody = random.Random(5), block.Block.room
def room(self, *a):
    if not self.owner: return somebody(self, *a)
    owner, usual, self.owner, self.r = self.owner, self.r, None, tonight; somebody(self, *a); self.owner, self.r = owner, usual
block.Block.room = room

DIGITS = {1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'], 2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'], 3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.']}

def board():
    """An empty scaffold as wide as the house. `field` is what the lamps throw on the roof and the wet ground; it cannot be seen itself."""
    W, H, y, base = 42.4, 11.2, 1.6, ROOF + .3; z0 = base + 1.1; n = 12; mat('scaffold', '#33464e', .5, .6); mat('field', '#ffb326', .3, emit=1., group='sign')
    for k in range(5): g.box('scaffold', (W + 1.2, .09, .09), (0, y + .26, z0 + H * (.04 + .23 * k)), bevel=0)
    for k in range(n + 1):
        x = -W / 2 - .3 + (W + .6) * k / n; g.box('scaffold', (.12, .12, H + 1.5), (x, y + .34, base + (H + 1.5) / 2), bevel=0); g.rod('scaffold', (x, y + .34, base + H * .78), (x, y + 3.8, base), .05)
        if k < n: g.rod('scaffold', (x, y + .36, base + .1), (x + (W + .6) / n, y + .36, base + 1.5), .03)
    f = Geo(); f.pane('field', W * .9, H * .7, (0, y - .3, z0 + H / 2)); f.build('field')[0].visible_camera = False
    return W, H, z0

STAGE = []
def podium():
    k = .78 if tall else 1.
    for x, w, d, h, p, n, r in ((0, 6.3, 5.4, 4.75, .6, 1, 3.15), (-6.05, 5.4, 4.7, 3.45, .43, 2, 2.15), (6.05, 5.4, 4.7, 2.75, .34, 3, 1.95)):
        x, w, d, h, p, r = x * k, w * k, d * k, h * k, p * k, r * (.95 if tall else 1.); y = yc + .6; g.push((x, y, 0)); STAGE.append([round(x, 3), round(y - d * .12, 3), round(h + .13, 3), round(r, 3)])
        g.box('panel', (w, d, h), (0, 0, h / 2), bevel=.04); g.box('trim', (w + .26, d + .26, .16), (0, 0, h + .05), bevel=.03); g.box('panel2', (w + .14, d + .14, .22), (0, 0, .11), bevel=.03)
        cols = int((w - .3) / p); cols -= 1 - cols % 2; rows = 7; z1 = h - (h - .22 - rows * p) / 2 + .05
        for c in range(cols):
            for q in range(rows):
                cx, i = (c - (cols - 1) / 2) * p, c - (cols - 5) // 2; lit = 0 <= i < 5 and DIGITS[n][q][i] == '#'
                g.box('number' if lit else 'glass', (p * .74, .05, p * .74), (cx, -d / 2 - (.03 if lit else .0), z1 - (q + .5) * p), bevel=.02 if lit else .008)
        for s in (-1, 1):  # windows on the sides too
            for c in range(int((d - .4) / (p * 1.5))): [g.box('glass', (.05, p * .8, p * .74), (s * w / 2, -d / 2 + .5 + c * p * 1.5, z1 - (q + .5) * p), bevel=.008) for q in range(rows)]
        g.pop()
    if not tall: die(-11.2, yc + 5.2, 2.6, .5, (2, 5, 3, 4)); die(11.5, yc + 3.6, 2.6, -.42, (6, 3, 6, 1))

src = open(f'{here}/hero.py', encoding='utf-8').read()
def swap(old, new):
    global src; assert src.count(old) == 1, old; src = src.replace(old, new)
swap("word = {'ka': 'kvadrati', 'en': 'KVADRATI'}[lang]; pitch = .75 if lang == 'ka' else .88\nW, H, z0 = sign(g, word, pitch, ROOF + .3, 1.6)", 'W, H, z0 = board()')
swap('k = .8 if tall else 1.; die(-3.1 * k, yc + .5, 3.7 * k, .34, (5, 6, 3, 4)); die(3.3 * k, yc - 1.2, 3.7 * k, -.52, (4, 2, 6, 1))', "mat('number', '#ffb326', .3, emit=5.5, group='players'); podium()")
swap('if (i * 7) % 5 in (1, 3) and not corner and i % 6 != 2:', 'if (i * 7) % 5 in (1, 3) and not corner and i % 6 != 2 and cy < NY - 1:')  # the front row belongs to those who lost
exec(compile(src, 'hero.py', 'exec'))
# Where everybody stands: metres of the scene (x, y, height, radius of the ball), and the numbers of the camera to put them into the picture.
path_ = f'{out}/{shape}-over.json'; m = json.load(open(path_)); m.update(cam=[W_, HGT, zhi, zhi - zlo], board=[W, H], wall=[X0, GROUND, BAY, FL], stage=STAGE, front=[round(R0 - (NY - .5) * T, 3), .42, 1.12 if not tall else 1.0, T]); json.dump(m, open(path_, 'w'))
