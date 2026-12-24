"""The home page scene as separate light passes (hero-pack.py turns them into textures for client/src/home/Scene.tsx).
blender -b --factory-startup -P hero.py -- <out folder> <wide|tall> <ka|en> <width> <samples> [passes...]"""
import sys, os, json, random, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import block
from block import Block, BAY, FL, GROUND, sign

out, shape, lang, width, samples = sys.argv[sys.argv.index('--') + 1:][:5]; groups = sys.argv[sys.argv.index('--') + 6:]
width, samples = int(width), int(samples); tall = shape == 'tall'; rng = random.Random(41)
s = reset(); g = Geo(); block.materials(rng)
X0, BAYS, FLOORS = -21.45, 13, 4; X1 = X0 + BAYS * BAY; ROOF = GROUND + FLOORS * FL
mat('asphalt', '#2a3a42', .5, vary=.12, bump=.18, scale=9); mat('curb', '#a4b0ae', .8, vary=.1, bump=.2); mat('paving', '#6f7f82', .8, vary=.18, bump=.2); mat('paint', '#cfd8d4', .7); mat('roof', '#3b4a50', .9, vary=.15, bump=.3)
mat('mini', '#ffb040', .4, emit=1.7, group='yard'); mat('tile', '#d9dfda', .55, vary=.05, bump=.06); mat('tile2', '#aebcb8', .6, vary=.05); mat('die', '#f6efdc', .32, coat=.5); mat('pip', '#1a2a31', .4); mat('trunk', '#4a3a30', .9, bump=.3); mat('foliage', '#3f7f58', .75, vary=.5, bump=.9, scale=26); mat('foliage2', '#c98a2e', .75, vary=.45, bump=.9, scale=26)
mat('head', '#fff0cf', .4, emit=30., group='yard'); mat('door-light', '#ffe2a8', .4, emit=4., group='yard'); mat('shop', '#ffffff', .4, emit=3.2, group='yard', image=block.ATLAS)
for name, c in dict(red='#b8402c', white='#d6dcda', teal='#2c7d80', yellow='#e3a72f', night='#22323a').items(): mat('car-' + name, c, .25, .1, coat=1.)
# wet ground: puddles mirror the lights
nt = bpy.data.materials['asphalt'].node_tree; p = nt.nodes['Principled BSDF']; co = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .16; no.inputs['Detail'].default_value = 4; ra = nt.nodes.new('ShaderNodeMapRange')
ra.inputs['From Min'].default_value = .42; ra.inputs['From Max'].default_value = .62; ra.inputs['To Min'].default_value = .07; ra.inputs['To Max'].default_value = .55; nt.links.new(co.outputs['Object'], no.inputs['Vector']); nt.links.new(no.outputs[0], ra.inputs[0]); nt.links.new(ra.outputs[0], p.inputs['Roughness'])

# ---- the block
OWNERS = dict(zip([(1, 3), (4, 3), (8, 3), (11, 3), (2, 2), (6, 2), (9, 2), (12, 1), (0, 1), (4, 1), (7, 0), (10, 0)], ['aqua', 'red', 'sky', 'orange', 'yellow', 'pink', 'lime', 'violet', 'white', 'blue', 'green', 'brown']))
b = Block(g, rng, on=1.); b.facade(X0, BAYS, FLOORS, owners=OWNERS)
g.box('panel2', (X1 - X0, 12, ROOF), ((X0 + X1) / 2, 6.31, ROOF / 2)); g.box('trim', (X1 - X0 + .5, .7, .34), ((X0 + X1) / 2, -.05, GROUND + .02)); g.box('trim', (X1 - X0 + .6, 13, .3), ((X0 + X1) / 2, 6.2, ROOF + .1)); g.box('panel', (X1 - X0 + .3, .25, .8), ((X0 + X1) / 2, .1, ROOF + .55)); g.box('roof', (X1 - X0, 12, .1), ((X0 + X1) / 2, 6.3, ROOF + .3))
for i in range(BAYS):  # ground floor: shop, two entrances, barred windows, garages
    x = X0 + (i + .5) * BAY; g.push((x, 0, 0)); g.box('clad-rose' if i < 3 else 'panel2', (BAY - .02, .3, GROUND), (0, .16, GROUND / 2), bevel=.01)
    if i in (0, 1, 2):
        c, k = rng.randrange(8), 2; g.pane('shop', 2.7, 2.2, (0, -.03, 1.55), uv=(c / 8, k / 5, (c + 1) / 8, (k + 1) / 5)); b.frame(2.7, 2.2, (0, -.06, 1.55), 'frame-dark', 1)
        for k in range(8): g.box('clad-brick' if k % 2 else 'trim', (BAY / 8, 1.5, .05), (-BAY / 2 + BAY * (k + .5) / 8, -.72, 3.0), (.42, 0, 0), .005)
    elif i in (5, 9):
        g.box('dark', (1.9, .12, 2.7), (0, 0, 1.36)); g.pane('door-light', .72, 2.1, (-.43, -.07, 1.3)); g.pane('door-light', .72, 2.1, (.43, -.07, 1.3)); g.box('slab', (3.0, 2.0, .16), (0, -.9, 3.0)); [g.cyl('metal', .06, 3.0, (q, -1.75, 1.5)) for q in (-1.3, 1.3)]
        g.box('head', (.5, .18, .1), (0, -.5, 2.88)); lamp('POINT', (x, -.9, 2.7), 130, '#ffc987', 'yard', .15); g.box('metal', (.34, .1, .56), (1.25, -.04, 1.45)); g.box('door-light', (.2, .02, .1), (1.25, -.1, 1.6), bevel=0); [g.box('slab', (2.6 - k * .0, .4, .16), (0, -.9 - .3 * k, .24 - .16 * k)) for k in range(2)]
    elif i in (7, 11, 12):
        g.box('clad-' + ('green' if i == 7 else 'blue'), (2.8, .1, 2.6), (0, -.03, 1.35), bevel=.01); [g.box('dark', (2.8, .03, .02), (0, -.09, .4 + .3 * k), bevel=0) for k in range(8)]
    else:
        b.room(1.7, 1.4, (0, -.02, 2.0)); b.frame(1.7, 1.4, (0, -.05, 2.0), 'frame-old', 1); [g.box('metal', (.03, .03, 1.5), (-.75 + .3 * k, -.16, 2.0), bevel=0) for k in range(6)]; [g.box('metal', (1.6, .03, .03), (0, -.16, 1.3 + .7 * k), bevel=0) for k in range(3)]
    g.pop()
# ---- roof
word = {'ka': 'kvadrati', 'en': 'KVADRATI'}[lang]; pitch = .75 if lang == 'ka' else .88
W, H, z0 = sign(g, word, pitch, ROOF + .3, 1.6)
g.box('panel', (5.5, 4.5, 3.0), (-16.6, 8, ROOF + 1.8)); g.box('trim', (6, 5, .2), (-16.6, 8, ROOF + 3.4)); g.box('dark', (.9, .1, 1.9), (-15.1, 5.72, ROOF + 1.3)); g.box('door-light', (.5, .06, .14), (-15.1, 5.7, ROOF + 2.55), bevel=0)
for x, y, h in ((-20.6, 3, 9.5), (-13, 9, 12), (20.4, 5, 10.5), (12, 9, 11)):
    g.rod('metal', (x, y, ROOF), (x, y, ROOF + h), .05); [g.rod('metal', (x - w, y, ROOF + h - .3 - .5 * k), (x + w, y, ROOF + h - .3 - .5 * k), .025) for k, w in enumerate((.9, .7, .5, .35))]
for x in (-20.9, 19.6, 20.9): b.dish((x, .6, ROOF + 1.5), .55, rng.uniform(-.3, .6))
g.cyl('clad-teal', 1.2, 1.9, (16.5, 8, ROOF + 2.3), seg=28); [g.rod('metal', (16.5 + q, 8 + w, ROOF + .2), (16.5 + q, 8 + w, ROOF + 1.4), .06) for q in (-.9, .9) for w in (-.9, .9)]
# ---- the yard
g.box('asphalt', (400, 220, .2), (0, -80, -.1), bevel=0); g.box('curb', (X1 - X0 + 6, 3.0, .3), ((X0 + X1) / 2, -1.6, .02)); mat('lawn', '#20443a', .95, vary=.3, bump=.6, scale=30)
T, NX, NY = (2.3, 9, 9) if tall else (2.72, 12, 8); R0 = -5.4; ring = []; SETS = ['#e2502f', '#f0a21e', '#2f9e63', '#2f7fc4', '#1f9a94', '#e0637a', '#ecc94e', '#9a5a30']
for i, c in enumerate(SETS): mat(f'set{i}', c, .35, vary=.05, coat=.5)
path = [(i, 0) for i in range(NX - 1)] + [(NX - 1, j) for j in range(NY - 1)] + [(NX - 1 - i, NY - 1) for i in range(NX - 1)] + [(0, NY - 1 - j) for j in range(NY - 1)]
for i, (cx, cy) in enumerate(path):
    corner = cx in (0, NX - 1) and cy in (0, NY - 1); inner = (0, -1) if cy == 0 else (0, 1) if cy == NY - 1 else (1, 0) if cx == 0 else (-1, 0); x, y = (cx - (NX - 1) / 2) * T, R0 - (cy + .5) * T; ring.append((x, y))
    g.box('tile' if i % 6 != 2 or corner else 'tile2', (T - .07, T - .07, .34), (x, y, .17), bevel=.05)
    if not corner and i % 6 != 2: ix, iy = inner; g.box(f'set{(i // 4) % 8}', (T - .2 if iy else .86, T - .2 if ix else .86, .1), (x + ix * (T / 2 - .53), y + iy * (T / 2 - .53), .37), bevel=.03)
    if (i * 7) % 5 in (1, 3) and not corner and i % 6 != 2:  # somebody lives here: floors with lit windows, in the owner's colour below
        own = list(PLAYERS)[(i * 5) % 12]; ix, iy = inner; g.box('win-' + own, (T + .02, T + .02, .07), (x, y, .27), bevel=.01); lv = 1 + (i * 3) % 4 + (i % 11 == 4) * 2; px_, py_ = x + ix * .34, y + iy * .34
        for f_ in range(lv):
            q = 1.2 if lv < 5 else 1.24 - .075 * f_; g.box('slab' if lv < 5 else 'clad-cream', (q, q, .6), (px_, py_, .72 + .64 * f_), bevel=.03); g.box('slab', (q + .1, q + .1, .05), (px_, py_, 1.03 + .64 * f_), bevel=.01)
            for turn in range(4): g.push((px_, py_, .72 + .64 * f_), (0, 0, turn * math.pi / 2)); [g.box('mini', (.2, .03, .28), (w_, -q / 2 - .005, 0), bevel=0) for w_ in (-.36, 0, .36)]; g.pop()
    if corner: g.box({(0, 0): 'set1', (1, 0): 'set3', (1, 1): 'set2', (0, 1): 'set0'}[(min(cx, 1), min(cy, 1))], (T * .74, T * .74, .1), (x, y, .37), bevel=.03)
yc = R0 - NY * T / 2
def die(x, y, size, turn, faces):
    g.push((x, y, size / 2 + .02), (0, 0, turn)); g.box('die', (size,) * 3, bevel=size * .13)
    spots = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}; o = size * .25; q = size * .17
    for n, rot in zip(faces, ((0, 0, 0), (math.pi / 2, 0, 0), (math.pi / 2, 0, math.pi / 2), (math.pi / 2, 0, -math.pi / 2))):
        g.push((0, 0, 0), rot); [g.box('pip', (q, q, .04), (a * o, c * o, size / 2), bevel=.02) for a, c in spots[n]]; g.pop()
    g.pop()
k = .8 if tall else 1.; die(-3.1 * k, yc + .5, 3.7 * k, .34, (5, 6, 3, 4)); die(3.3 * k, yc - 1.2, 3.7 * k, -.52, (4, 2, 6, 1))
for x, y in ((-18.2, -5.0), (18.2, -5.0), (-19.4, -24.5), (19.4, -24.5)):
    g.cyl('metal', .12, 6.6, (x, y, 3.3), r2=.07); side = -1 if x > 0 else 1; g.rod('metal', (x, y, 6.5), (x + side * 1.5, y, 6.9), .05); g.box('metal', (.9, .4, .16), (x + side * 1.7, y, 6.95)); g.box('head', (.75, .3, .06), (x + side * 1.7, y, 6.85), bevel=0); lamp('SPOT', (x + side * 1.7, y, 6.7), 5200, '#ffb866', 'yard', .25, (x + side * 2.6, y, 0), spot=140)
def car(x, y, turn, color, k=1.):
    g.push((x, y, .02), (0, 0, turn), k); c = 'car-' + color; g.box(c, (4.1, 1.75, .62), (0, 0, .62), bevel=.14); g.prism(c, [(-1.55, 0), (1.2, 0), (.72, .62), (-1.25, .62)], 1.5, (0, 0, .92), bevel=.09); g.prism('glass', [(-1.42, 0), (1.05, 0), (.66, .5), (-1.18, .5)], 1.56, (0, 0, .98), bevel=.03)
    for q in (-1.3, 1.3): [(g.cyl('dark', .34, .22, (q, w, .34), (math.pi / 2, 0, 0), 20, bevel=.03), g.cyl('metal', .17, .24, (q, w, .34), (math.pi / 2, 0, 0), 14)) for w in (-.8, .8)]
    for w in (-.6, .6): g.box('door-light', (.05, .34, .16), (2.05, w, .7), bevel=.02); g.box('clad-brick', (.05, .34, .14), (-2.05, w, .7), bevel=.02)
    g.pop()
for x, y, t, c in ((-24.2, -4.6, .03, 'teal'), (-20.6, -9.5, 1.5, 'red'), (21.4, -9.0, 1.6, 'white'), (21.6, -15.2, 1.52, 'yellow'), (-21.2, -16.0, 1.55, 'white'), (25.5, -11.6, 1.57, 'night')): car(x, y, t, c)
def tree(x, y, h, spread=1.):
    top = Vector((x + rng.uniform(-.4, .4), y, h)); g.rod('trunk', (x, y, 0), top, .2, 10); m = 'foliage2' if rng.random() < .3 else 'foliage'; crowns = []
    for _ in range(5): a = rng.uniform(0, 6.3); q = top + Vector((1.5 * spread * math.cos(a), 1.5 * spread * math.sin(a), rng.uniform(-.7, 1.7) * spread)); g.rod('trunk', top - Vector((0, 0, 1.2)), q, .08, 6); crowns.append(q)
    for q in crowns:
        for _ in range(34): d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, .8))).normalized() * rng.uniform(.7, 1.45) * spread; g.ball(m, rng.uniform(.2, .46) * spread, q + d, (1, 1, .7), 8, .22, rng)
for t in ((-26, -9, 5.4, 1.25), (-31, -17, 6, 1.45), (-25.5, -25, 5.4, 1.3), (26.5, -8, 5.6, 1.3), (32, -14, 6.2, 1.5), (26, -23, 5.4, 1.3), (-37, -5, 7, 1.6), (38, -4, 7.2, 1.6), (34, -29, 6, 1.5), (-34, -31, 6, 1.5), (-44, -14, 7, 1.6), (45, -13, 7, 1.6)): tree(*t)
# washing line, basketball hoop, bench, string of twelve bulbs = twelve players
b.laundry(23.5, 29, -4.0, 2.6); [g.rod('metal', (x, -4.0, 0), (x, -4.0, 2.7), .05) for x in (23.4, 29.1)]
for x in (-8.4, 6.8): g.box('clad-wood', (2.2, .5, .08), (x, -2.4, .62)); g.box('clad-wood', (2.2, .08, .4), (x, -2.12, .98), (.15, 0, 0)); [g.box('dark', (.1, .46, .5), (x + q, -2.4, .36)) for q in (-.9, .9)]
names = list(PLAYERS)
for side in (-1, 1):
    a, c = Vector((side * 18.2, -5.0, 6.4)), Vector((0, -.6, 11.2)); g.wire('dark', a, c, .9, .022, 14)
    for k in range(6): t = (k + .7) / 6.4; q = a.lerp(c, t) - Vector((0, 0, .9 * 4 * t * (1 - t))); n = names[k + (6 if side > 0 else 0)]; g.ball('win-' + n, .2, q - Vector((0, 0, .22)), (1, 1, 1.25), 12); g.cyl('dark', .07, .14, q - Vector((0, 0, .02)), seg=10)
g.build('yard')

# ---- the city behind, fading into the haze
FOG.update(on=True, start=112, scale=185, color='#5f93a6', k=.40)
mat('far', '#5d7580', .9, vary=.25); mat('far2', '#7d8f92', .9, vary=.25); mat('far-ground', '#22363f', .9); mat('hill', '#1d3b3d', 1., vary=.2, bump=.4, scale=.4); mat('mast', '#b9c4c4', .6)
for i, c in enumerate(['#ffc873', '#ffb04e', '#ffe0a8', '#9fd0ff']): mat(f'far-lit{i}', c, .5, emit=[3.4, 3, 3, 2.4][i], group='city')
mat('mast-light', '#ff4030', .4, emit=60., group='city'); mat('mast-white', '#dff0ff', .4, emit=16., group='city'); g.box('far-ground', (3000, 1600, .2), (0, 830, -.3), bevel=0)
def house(x, y, w, d, h, turn, dens):
    m = rng.choice(['far', 'far2']); g.push((x, y, 0), (0, 0, turn)); g.box(m, (w, d, h), (0, 0, h / 2), bevel=0); g.box(m, (w * .3, d * .4, 2.4), (rng.uniform(-.3, .3) * w, 0, h + 1.2), bevel=0)
    for f in range(int(h / 3) - 1):
        for k in range(int(w / 3.2)):
            if rng.random() < (.05 if abs(x) < .235 * (100 + y) and y < 420 else dens): g.pane(f'far-lit{rng.choice((0, 0, 0, 1, 1, 2, 2, 3))}', 1.5, 1.4, (-w / 2 + 1.6 + k * 3.2, -d / 2 - .06, 3.2 + f * 3))
    g.pop()
for row, (y, lo, hi, n) in enumerate(((58, 7, 13, 9), (84, 8, 15, 13), (118, 8, 18, 18), (165, 9, 22, 26), (235, 10, 26, 36), (330, 10, 30, 46), (460, 10, 34, 56), (640, 10, 38, 64), (800, 10, 40, 60))):
    span = 70 + y * 1.1
    for k in range(n): x = -span + 2 * span * (k + rng.random()) / n; house(x, y + rng.uniform(-8, 8), rng.uniform(12, 30), 12, rng.uniform(lo, hi), rng.uniform(-.25, .25), .26 if y < 150 else .34)
n, m_ = 90, 16; v = []; f = []  # the hill with the mast on top, west of the city
for j in range(m_):
    for i in range(n): x = -1500 + 3000 * i / (n - 1); t = j / (m_ - 1); ridge = 44 + 44 * math.exp(-((x - 330) / 230) ** 2) + 20 * math.exp(-((x + 620) / 300) ** 2) + 9 * math.sin(x * .011) + 5 * math.sin(x * .031 + 1); v.append((x, 860 + 420 * t, ridge * math.sin(t * math.pi * .5) ** 1.3 + rng.uniform(-2, 2) * t))
for j in range(m_ - 1): f += [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for i in range(n - 1)]
g.add('hill', v, f, 0, True)
for _ in range(420): x = rng.gauss(260, 330); t = rng.uniform(.05, .75); ridge = 44 + 44 * math.exp(-((x - 330) / 230) ** 2) + 20 * math.exp(-((x + 620) / 300) ** 2); g.pane(f'far-lit{rng.randrange(3)}', 3.4, 2.6, (x, 852 + 420 * t, ridge * math.sin(t * math.pi * .5) ** 1.3 + 3))
tx, ty, tz = 330, 1270, 84; g.cyl('mast', 3.4, 60, (tx, ty, tz + 30), r2=1.5); g.rod('mast', (tx + 26, ty, tz - 6), (tx + 2, ty, tz + 34), 1.5); g.cyl('mast', 6, 5, (tx, ty, tz + 36), seg=16); g.cyl('mast', .9, 34, (tx, ty, tz + 74)); [g.cyl('mast-white', 1.9, 1.0, (tx, ty - 3.2, tz + 6 + 6 * k), seg=8) for k in range(8)]; g.ball('mast-light', 2.0, (tx, ty - 2, tz + 92)); g.ball('mast-light', 1.7, (tx, ty - 5, tz + 41))
wx, wz = 214, 74  # the big wheel on the ridge
for k in range(26): a = k * 2 * math.pi / 26; g.ball('far-lit1' if k % 2 else 'mast-white', 1.0, (wx + 15 * math.cos(a), 1240, wz + 17 + 15 * math.sin(a)), seg=8)
g.build('city')
for _ in range(34): y = rng.choice((46, 71, 100, 140, 200, 280)) + rng.uniform(-5, 5); x = rng.uniform(-1, 1) * (62 + y * .95); lamp('POINT', (x, y, 5), rng.uniform(.5, 1.3) * 11 * y, rng.choice(('#ff9a45', '#ffb066', '#ffd09a')), 'city', 1.2)

# ---- sky: dusk with the last light behind the hill
w = bpy.data.worlds.new('sky'); s.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sep.inputs[0])
def ramp(stops, src):
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (pos, c) in zip(e, stops): q.position = pos; q.color = lin(c)
    l.new(src, r.inputs[0]); return r.outputs[0]
cool = ramp([(0, '#5f93a6'), (.03, '#7fb0b8'), (.10, '#4f8fa8'), (.26, '#27607f'), (.55, '#123a58'), (1, '#0a2036')], sep.outputs['Z']); warm = ramp([(0, '#f2a469'), (.022, '#f6b87e'), (.06, '#d9b79a'), (.12, '#86aeb4'), (.26, '#2f6b8a'), (.55, '#123a58'), (1, '#0a2036')], sep.outputs['Z'])
# streaks of cloud: grey-blue on top, still lit from below near the horizon
cl = n.new('ShaderNodeTexNoise'); cl.inputs['Scale'].default_value = 2.1; cl.inputs['Detail'].default_value = 7; cl.inputs['Roughness'].default_value = .58; cl.inputs['Distortion'].default_value = .5; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1., 1., 7.5); mp.inputs['Location'].default_value = (.9, .2, .35); l.new(tc.outputs['Generated'], mp.inputs[0]); l.new(mp.outputs[0], cl.inputs['Vector'])
cr = n.new('ShaderNodeMapRange'); cr.interpolation_type = 'SMOOTHSTEP'; cr.inputs['From Min'].default_value = .47; cr.inputs['From Max'].default_value = .68; cr.inputs['To Max'].default_value = .85; l.new(cl.outputs[0], cr.inputs[0]); cloud = ramp([(0, '#f7b27a'), (.05, '#f0936a'), (.10, '#b8737a'), (.18, '#4f6683'), (.5, '#1d3f5c'), (1, '#0a2036')], sep.outputs['Z'])
dot = n.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = Vector((.30, .95, 0)).normalized(); l.new(tc.outputs['Generated'], dot.inputs[0]); near = n.new('ShaderNodeMapRange'); near.interpolation_type = 'SMOOTHSTEP'; near.inputs['From Min'].default_value = .82; near.inputs['From Max'].default_value = 1.0; l.new(dot.outputs['Value'], near.inputs[0])
mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(near.outputs[0], mx.inputs['Factor']); l.new(cool, mx.inputs[6]); l.new(warm, mx.inputs[7]); mc = n.new('ShaderNodeMix'); mc.data_type = 'RGBA'; l.new(cr.outputs[0], mc.inputs['Factor']); l.new(mx.outputs[2], mc.inputs[6]); l.new(cloud, mc.inputs[7]); l.new(mc.outputs[2], bg.inputs[0])
def sky(v): bg.inputs[1].default_value = v
in_group('sky', sky, .5)
lamp('SUN', (0, 0, 50), .55, '#a9cfe6', 'sky', math.radians(14), (26, 40, 0))
FRAME = dict(wide=(100., 2.0, (-12.6, 37.4)), tall=(46., .5, (-50, 42)))[shape]
D, HGT = 100, 28.; W_, ratio, (zlo, zhi) = FRAME; cam = camera((0, -D, HGT), (0, 0, HGT), 2 * math.degrees(math.atan(W_ / 2 / D)), 1.1, D - 14, (0, ((zlo + zhi) / 2 - HGT) / W_)); cam.data.sensor_fit = 'HORIZONTAL'
w_px, h_px = width, int(width / ratio) // 2 * 2; s.render.resolution_x, s.render.resolution_y = w_px, h_px; os.makedirs(out, exist_ok=True)
corner_ = lambda i, f: project((X0 + i * BAY, -.9, GROUND + f * FL))
json.dump(dict(ring=[project((x, y, .42)) for x, y in ring], sign=[project((-W / 2, 1.4, z0 + H)), project((W / 2, 1.4, z0))], flats=[corner_(0, FLOORS)[:2], corner_(BAYS, 0)[:2]], bays=BAYS, floors=FLOORS, owners={v: k for k, v in OWNERS.items()}), open(f'{out}/{shape}-{lang}.json', 'w'))
if groups == ['measure']: sys.exit()
PASSES = dict(base=('sky', 'city'), yard=('yard',), sign=('sign',), flats=('flats-a', 'flats-b', 'flats-c'), players=('players',))
for name in groups or [*PASSES, 'depth', 'flat']:
    if name in PASSES: only(*PASSES[name]); render(f'{out}/{shape}-{lang}-{name}', w_px, h_px, samples); continue
    only(); cam.data.dof.use_dof = False; m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; e = n.new('ShaderNodeEmission'); c = n.new('ShaderNodeCameraData' if name == 'depth' else 'ShaderNodeObjectInfo'); d = n.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[0].default_value = 60  # nearness, or 60 / number of the flat
    l.new(c.outputs['View Z Depth' if name == 'depth' else 'Object Index'], d.inputs[1]); l.new(d.outputs[0], e.inputs[1]); l.new(e.outputs[0], n['Material Output'].inputs[0]); bpy.context.view_layer.material_override = m; s.cycles.use_denoising = False; s.cycles.pixel_filter_type = 'BOX'; s.cycles.filter_width = .01 if name == 'flat' else 1.5; render(f'{out}/{shape}-{lang}-{name}', w_px, h_px, 1 if name == 'flat' else 8)
