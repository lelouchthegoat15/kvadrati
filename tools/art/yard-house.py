"""The lobby: the house of the join form (join.py) seen from its courtyard. One dusk pass with all windows dark, and one light pass per flat.
The dusk pass is WIDE times as wide as high, for wide boards: its middle is the square that all measures are about.
KV_JOIN=<folder of join-rooms.py> bash art/bl.sh yard-house.py <out folder> <pixels> <samples> [passes...]   then: python finish-yard.py"""
import os, sys, math, json, random
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); own = sys.argv[sys.argv.index('--') + 1:]; out, px, samples, *want = own; os.makedirs(out, exist_ok=True)
def part(name, a, b, but=()):  # a piece of another scene, with some changes: old text, new text
    t = open(f'{here}/{name}', encoding='utf8').read(); t = t[t.index(a):t.index(b)]
    for old, new in but: assert old in t, old; t = t.replace(old, new)
    return compile(t, name, 'exec')
sys.argv = [*sys.argv[:sys.argv.index('--')], '--', out, 'wide', '100', '1']; exec(part('join.py', 'import sys', "flat_world('#4c86a8'", but=[('(1.5, 3.1)', '(.62, 3.1)'), ('b.dish((W * .5 - 2.2, .1, H + TOP + .34), .4, .4)', '')]))  # a low parapet: the sign stands on it
G = -1.35; rng = random.Random(5)  # the ground, seen from the floor of the lowest flats
def wet(name, color, scale, a=.40, b=.60):
    mat(name, color, .5, vary=.12, bump=.16, scale=9); nt = bpy.data.materials[name].node_tree; p = nt.nodes['Principled BSDF']; co = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 4; ra = nt.nodes.new('ShaderNodeMapRange')
    ra.inputs['From Min'].default_value = a; ra.inputs['From Max'].default_value = b; ra.inputs['To Min'].default_value = .06; ra.inputs['To Max'].default_value = .42; nt.links.new(co.outputs['Object'], no.inputs['Vector']); nt.links.new(no.outputs[0], ra.inputs[0]); nt.links.new(ra.outputs[0], p.inputs['Roughness'])
wet('asphalt', '#26343b', .34); mat('curb', '#a4b0ae', .8, vary=.1, bump=.2); mat('paving', '#76868a', .7, vary=.2, bump=.2); mat('trunk', '#4a3a30', .9, bump=.3); mat('foliage', '#c98a2e', .75, vary=.45, bump=.9, scale=26); mat('foliage2', '#8f5a22', .75, vary=.45, bump=.9, scale=26)
mat('head', '#fff0cf', .4, emit=60., group='dusk'); mat('car-red', '#b8402c', .25, .1, coat=1.); mat('car-white', '#d6dcda', .25, .1, coat=1.); mat('light', '#ffe2a8', .4, emit=2.6, group='dusk')
g.box('asphalt', (400, 260, .2), (0, -60, G - .1), bevel=0); g.box('curb', (W + 9, .22, .2), (0, -2.3, G + .02), bevel=.03)
for i in range(26): [g.box('paving', (.86, .9, .1), (-11.2 + i * .9, -.68 - .95 * k, G + .03), bevel=.02) for k in range(2)]
def bench(x): g.box('clad-wood', (2.2, .5, .08), (x, -1.3, G + .56)); g.box('clad-wood', (2.2, .08, .42), (x, -1.04, G + .92), (.15, 0, 0)); [g.box('dark', (.1, .46, .5), (x + q, -1.3, G + .3)) for q in (-.9, .9)]
bench(-4.95); bench(4.95)
def car(x, y, turn, color):
    g.push((x, y, G + .02), (0, 0, turn)); c = 'car-' + color; g.box(c, (4.1, 1.75, .62), (0, 0, .62), bevel=.14); g.prism(c, [(-1.55, 0), (1.2, 0), (.72, .62), (-1.25, .62)], 1.5, (0, 0, .92), bevel=.09); g.prism('glass', [(-1.42, 0), (1.05, 0), (.66, .5), (-1.18, .5)], 1.56, (0, 0, .98), bevel=.03)
    for q in (-1.3, 1.3): [(g.cyl('dark', .34, .22, (q, w, .34), (math.pi / 2, 0, 0), 20, bevel=.03), g.cyl('metal', .17, .24, (q, w, .34), (math.pi / 2, 0, 0), 14)) for w in (-.8, .8)]
    for w in (-.6, .6): g.box('light', (.05, .34, .16), (2.05, w, .7), bevel=.02); g.box('clad-brick', (.05, .34, .14), (-2.05, w, .7), bevel=.02)
    g.pop()
car(-8.5, -4.6, .12, 'white'); car(8.7, -5.0, math.pi - .1, 'red')
def tree(x, y, h, spread):
    top = Vector((x, y, h + G)); g.rod('trunk', (x, y, G), top, .16, 10); crowns = []
    for _ in range(5): a = rng.uniform(0, 6.3); q = top + Vector((1.2 * spread * math.cos(a), 1.2 * spread * math.sin(a), rng.uniform(-.6, 1.6) * spread)); g.rod('trunk', top - Vector((0, 0, 1.)), q, .07, 6); crowns.append(q)
    for q in crowns:
        for _ in range(60): d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, .8))).normalized() * rng.uniform(.5, 1.25) * spread; g.ball(rng.choice(('foliage', 'foliage', 'foliage2')), rng.uniform(.12, .3) * spread, q + d, (1, 1, .7), 7, .3, rng)
tree(9.3, -1.6, 4.4, 1.15); tree(-9.9, 1.5, 5.4, 1.2)
g.cyl('metal', .1, 7.4, (-7.72, -3.3, G + 3.7), r2=.06, seg=16); g.rod('metal', (-7.72, -3.3, G + 7.3), (-6.7, -3.3, G + 7.7), .045); g.box('metal', (.8, .34, .14), (-6.45, -3.3, G + 7.74)); g.box('head', (.66, .26, .06), (-6.45, -3.3, G + 7.65), bevel=0)
mat('scaffold', '#33464e', .5, .6); ROOF = H + TOP; [g.box('scaffold', (11.2, .08, .08), (0, .30, ROOF + z), bevel=0) for z in (.42, 1.2, 1.98, 2.6)]  # the name of the board hangs here
for k in range(10): x = -5.4 + 1.2 * k; g.box('scaffold', (.1, .1, 2.8), (x, .38, ROOF + 1.36), bevel=0); g.rod('scaffold', (x, .38, ROOF + 2.0), (x, 2.6, ROOF), .045)
g.build('court')
rng = random.Random(7); g.push((-88, 0, G)); exec(part('hero.py', '# ---- the city behind', '# ---- sky: dusk', but=[('(58, 7, 13, 9), (84, 8, 15, 13), ', '(70, 3, 6, 8), '), ('.26 if y < 150', '.5 if y < 150'), ('(46, 71, 100,', '(100,')])); g.pop(); exec(part('hero.py', '# ---- sky: dusk', 'FRAME = dict('))
[lamp('AREA', (x, -.7, ROOF + 1.2), 60, '#ffb23c', 'dusk', 2., (x, -.2, H - 1)) for x in (-3.4, 0, 3.4)]; lamp('SPOT', (-6.45, -3.3, G + 7.6), 2600, '#ffb35c', 'dusk', .3, (-3.2, -.6, 0), spot=150); lamp('AREA', (-9.5, -9.5, H + 3), 560, '#ffb769', 'dusk', 2.2, (-1.5, 0, H * .6)); lamp('AREA', (14, -9, 3), 380, '#6fbcf5', 'dusk', 8, (2, 0, H * .3)); in_group('sky', sky, .36)
SIDE = 16.4; WIDE = 1.6; LOW = -3.85; D = 40; EYE_ = 3.6; px = int(px)
def view(k): camera((0, -D, EYE_), (0, 0, EYE_), 2 * math.degrees(math.atan(SIDE * k / 2 / D)), shift=(0, (LOW + SIDE / 2 - EYE_) / (SIDE * k))); s.render.resolution_x, s.render.resolution_y = round(px * k), px; return round(px * k), px
view(1)
P = lambda x, y, z: [round(100 * v, 2) for v in project((x, y, z))[:2]]
json.dump(dict(cells=[P(X0, 0, H), P(X0 + W, 0, 0)], roof=P(0, 0, H + TOP), ground=P(0, 0, G), edges={n: P(*edge[n]) for n in names}), open(f'{out}/house.json', 'w'))
if want == ['measure']: sys.exit()
for n in want or ['base', *names]: only(*(('sky', 'city', 'dusk') if n == 'base' else ('p-' + n,))); render(f'{out}/house-{n}', *view(WIDE if n == 'base' else 1), int(samples), clear=False)
