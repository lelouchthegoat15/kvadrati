"""The courtyard from straight above: wet asphalt, lamp light, puddles that mirror the lit windows. Dark and calm in the middle.
blender -b --factory-startup -P yard.py -- <out folder> [pixels] [samples] [width : height]   then: python finish-board.py <out folder> <client/src/board/skin>
Wider than high it is yard-wide: what stands at the sides moves outwards by X, and the puddles lie elsewhere, so that the ground under the lamp stays dry."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

out, *rest = sys.argv[sys.argv.index('--') + 1:]; px = int(rest[0]) if rest else 700; samples = int(rest[1]) if len(rest) > 1 else 64; ratio = float(rest[2]) if len(rest) > 2 else 1.; picture = 'yard-wide' if ratio > 1 else 'yard'
os.makedirs(out, exist_ok=True); s = reset(); rng = random.Random(11); S = 28.; H = S / 2; X = H * (ratio - 1)

# ---- the ground: asphalt with patches, wet in places, faded lines of a football pitch
def ground():
    m = bpy.data.materials.new('asphalt'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; co = n.new('ShaderNodeTexCoord')
    def noise(scale, detail=6, rough=.55, at=(0, 0, 0)):
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; t.inputs['Roughness'].default_value = rough; mp = n.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = at; l.new(co.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], t.inputs['Vector']); return t.outputs[0]
    def rng_(x, a, b, c, d, smooth=True):
        r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP' if smooth else 'LINEAR'; r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b; r.inputs['To Min'].default_value = c; r.inputs['To Max'].default_value = d; l.new(x, r.inputs[0]); return r.outputs[0]
    def math_(op, a, b):
        q = n.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: l.new(v, q.inputs[i])
        return q.outputs[0]
    def mix(f, a, b):
        q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; l.new(f, q.inputs['Factor'])
        for i, v in ((6, a), (7, b)):
            if isinstance(v, str): q.inputs[i].default_value = lin(v)
            else: l.new(v, q.inputs[i])
        return q.outputs[2]
    flat = n.new('ShaderNodeMapping'); flat.inputs['Scale'].default_value = (1 / ratio, 1, 1); l.new(co.outputs['Object'], flat.inputs[0]); d = n.new('ShaderNodeVectorMath'); d.operation = 'LENGTH'; l.new(flat.outputs[0], d.inputs[0]); far = rng_(d.outputs['Value'], 5.5, 13., 0., 1.)
    grain = noise(34., 3); big = noise(.22, 5, .6, (4, 2, 0)); stain = noise(1.1, 7, .6, (1, 7, 0))
    base = mix(rng_(grain, .35, .7, 0, 1), '#20333b', '#3d525a'); base = mix(rng_(big, .42, .6, 0, .7), base, '#1c2c33'); base = mix(rng_(stain, .56, .7, 0, .55), base, '#16252b')
    pud = noise(.21, 2.2, .45, (X - 12.54, 2.4, 0) if X else (9.3, 3.1, 0)); wet = rng_(math_('ADD', pud, math_('MULTIPLY', far, .125)), .645, .69, 0., 1.); l.new(mix(wet, base, '#0e1d24'), p.inputs['Base Color'])
    damp = rng_(noise(.5, 6, .6, (2, 5, 0)), .38, .64, .5, .22); l.new(math_('ADD', math_('MULTIPLY', damp, math_('SUBTRACT', 1., math_('POWER', wet, .5))), math_('MULTIPLY', wet, .05)), p.inputs['Roughness'])
    b = n.new('ShaderNodeBump'); b.inputs['Distance'].default_value = .02; l.new(math_('MULTIPLY', math_('SUBTRACT', 1., wet), .55), b.inputs['Strength']); l.new(math_('ADD', grain, math_('MULTIPLY', stain, .6)), b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal']); l.new(math_('ADD', 1.6, math_('MULTIPLY', math_('POWER', wet, 5.), 1.)), p.inputs['IOR'])
    _m = m; return _m
g = Geo(); import kit; kit._mats['asphalt'] = ground(); g.box('asphalt', (S + 2 * X + 6, S + 6, .2), (0, 0, -.1), bevel=0); g.build('ground')

# old paint: rough, thin, worn away in places
def paint(name, color, a=.46, b=.60, k=.55):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = .5; co = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 2.3; t.inputs['Detail'].default_value = 9; t.inputs['Roughness'].default_value = .75; l.new(co.outputs['Object'], t.inputs['Vector'])
    r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b; r.inputs['To Max'].default_value = k; l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Alpha']); kit._mats[name] = m
paint('line', '#cfdcd8', .40, .58, .34); paint('chalk', '#f3d9c0', .30, .62, .55)
z = .004; t = .12
def stroke(m, x0, y0, x1, y1, w=t): g.box(m, (max(abs(x1 - x0), 0) + w, max(abs(y1 - y0), 0) + w, .004), ((x0 + x1) / 2, (y0 + y1) / 2, z), bevel=0)
E = 11.6; [stroke('line', -E - X, q, E + X, q) for q in (-E, 0, E)]; [stroke('line', q, -E, q, E) for q in (-E - X, E + X)]
def ring(m, x, y, r, a0=0, a1=360, w=t):
    n = 72; pts = [(math.radians(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]; v = [(x + (r + s * w / 2) * math.cos(a), y + (r + s * w / 2) * math.sin(a), z) for a in pts for s in (-1, 1)]; g.add(m, v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)])
ring('line', 0, 0, 3.9)
for q in (-1, 1): stroke('line', -4.4, q * E, -4.4, q * (E - 3.4)); stroke('line', 4.4, q * E, 4.4, q * (E - 3.4)); stroke('line', -4.4, q * (E - 3.4), 4.4, q * (E - 3.4))
# hopscotch in chalk, on the left
hx, hy, c = -10.2 - X, -8.6, .92
for k, cells in enumerate(((0,), (0,), (-.5, .5), (0,), (-.5, .5), (0,))):
    for q in cells:
        x, y = hx + q * c, hy + k * c; [stroke('chalk', x - c / 2, y + e * c / 2, x + c / 2, y + e * c / 2, .06) for e in (-1, 1)]; [stroke('chalk', x + e * c / 2, y - c / 2, x + e * c / 2, y + c / 2, .06) for e in (-1, 1)]
g.build('paint')

# ---- things at the edges
mat('iron', '#56666c', .45, .7, vary=.1, bump=.2, scale=20); mat('hole', '#0a1519', .8); mat('glass', '#0a1a22', .05, coat=1.); mat('rubber', '#10191d', .7); mat('wood', '#8a5a34', .6, vary=.2); mat('metal', '#7f9095', .4, .8); mat('lampglass', '#ffd9a0', .3, emit=26., group='all'); mat('tail', '#c42a16', .3); mat('head', '#e9f2f0', .2)
for name, col in dict(red='#9c2a20', white='#c3cbc6', teal='#2b7a78', night='#1f3a5a').items(): mat('car-' + name, col, .4, .1, coat=.25)
for i, col in enumerate(('#c9731d', '#d99a2b', '#9c4a1c', '#7d7a2a')): mat(f'leaf{i}', col, .7, vary=.2)
def manhole(x, y, r=.62):
    g.cyl('hole', r * 1.14, .02, (x, y, .004), seg=40); g.cyl('iron', r, .05, (x, y, .01), seg=40, bevel=.02)
    for i in range(-3, 4):
        for j in range(-3, 4):
            if i * i + j * j < 10: g.box('iron', (r * .16, r * .16, .03), (x + i * r * .25, y + j * r * .25, .045), bevel=.01)
def drain(x, y): g.box('hole', (1.3, .5, .02), (x, y, .004)); [g.box('iron', (.06, .46, .05), (x - .6 + k * .15, y, .02), bevel=.01) for k in range(9)]; [g.box('iron', (1.36, .06, .06), (x, y + q * .25, .02), bevel=.01) for q in (-1, 1)]
manhole(8.9 + X * .6, 5.2); manhole(-5.6 - X * .6, -11.9, .5); drain(4.2, -12.9); drain(-12.9 - X, 2.5)
def car(x, y, turn, color, k=1.):
    g.push((x, y, .02), (0, 0, turn), k); c = 'car-' + color; g.box(c, (4.1, 1.75, .62), (0, 0, .62), bevel=.2); g.prism(c, [(-1.55, 0), (1.2, 0), (.72, .62), (-1.25, .62)], 1.5, (0, 0, .92), bevel=.12); g.prism('glass', [(-1.42, 0), (1.05, 0), (.66, .5), (-1.18, .5)], 1.56, (0, 0, .98), bevel=.03)
    g.prism('glass', [(.74, .6), (1.2, .05), (1.23, .08), (.77, .63)], 1.32, (0, 0, .92), bevel=.01); g.prism('glass', [(-1.27, .6), (-1.55, .05), (-1.58, .08), (-1.3, .63)], 1.32, (0, 0, .92), bevel=.01)
    for q in (-1.3, 1.3): [g.cyl('rubber', .34, .22, (q, w, .34), (math.pi / 2, 0, 0), 20, bevel=.03) for w in (-.82, .82)]
    for w in (-.6, .6): g.box('head', (.1, .36, .16), (2.03, w, .72), bevel=.03); g.box('tail', (.1, .36, .14), (-2.03, w, .72), bevel=.03)
    [g.box(c, (.16, .2, .12), (.72, w, 1.02), bevel=.03) for w in (-.95, .95)]; g.pop()
car(12.7 + X, -9.6, 1.55, 'red'); car(12.9 + X, -3.9, 1.6, 'white')
for y in (-12.4, -6.8, -1.2): stroke('line', 11.75 + X, y, 14 + X, y, .09)
g.push((-7.6 - X, 13.0, 0), (0, 0, .03)); [g.box('wood', (2.6, .15, .06), (0, -.22 + k * .2, .5), bevel=.02) for k in range(3)]; [g.box('metal', (.08, .7, .5), (q, 0, .25), bevel=.01) for q in (-1.05, 1.05)]; g.pop()
g.cyl('metal', .11, 6.4, (-13.2 - X, 13.2, 3.2), seg=16); g.rod('metal', (-13.2 - X, 13.2, 6.3), (-12.0 - X, 12.0, 6.6), .05); g.push((-11.8 - X, 11.8, 6.6), (0, 0, -math.pi / 4)); g.box('metal', (.95, .42, .14), bevel=.05); g.pop()
for _ in range(round(330 * ratio)):  # leaves, blown to the edges
    a = rng.uniform(0, 2 * math.pi); r = rng.uniform(9, 15) if rng.random() < .8 else rng.uniform(5, 10); x, y = r * math.cos(a) * 1.15 * ratio, r * math.sin(a) * 1.15
    if abs(x) > H + X or abs(y) > H: continue
    q = rng.uniform(.07, .15); g.push((x, y, .02), (rng.uniform(-.3, .3), rng.uniform(-.3, .3), rng.uniform(0, 6))); g.add(f'leaf{rng.randrange(4)}', [(-q, 0, 0), (-q * .3, -q * .55, .01), (q, 0, .02), (-q * .3, q * .55, .01)], [(0, 1, 2, 3)]); g.pop()
def crown(x, y, k):
    for _ in range(1500):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, .7))).normalized() * rng.uniform(.5, 2.3) * k * rng.uniform(.8, 1.1); q = rng.uniform(.12, .24); g.push(Vector((x, y, 4.6)) + d, (rng.uniform(-.7, .7), rng.uniform(-.7, .7), rng.uniform(0, 6))); g.add(f'leaf{rng.choice((0, 0, 1, 2, 3))}', [(-q, 0, 0), (-q * .3, -q * .6, .01), (q, 0, .02), (-q * .3, q * .6, .01)], [(0, 1, 2, 3)]); g.pop()
crown(13.9 + X, 13.4, 1.25); crown(-14.2 - X, -14.0, 1.2)
g.build('things')

# ---- what the puddles mirror: a facade hanging overhead, seen by reflections only
mat('win', '#ffab3d', .5, emit=5.5, group='all'); mat('win2', '#8fd0ff', .5, emit=3.2, group='all')
for i in range(-10 - round(X / 1.5), 11 + round(X / 1.5)):
    for j in range(-10, 11):
        if rng.random() < (.3 if X else .5): g.box('win2' if rng.random() < .14 else 'win', (.5, .66, .02), (i * 1.5, j * 1.4, 24), bevel=0)
for ob in g.build('mirror'): ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = False
flat_world('#4f8fb5', .30, 'all')
nt = bpy.context.scene.world.node_tree; lp = nt.nodes.new('ShaderNodeLightPath'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .30; mr.inputs['To Max'].default_value = .62; nt.links.new(lp.outputs['Is Glossy Ray'], mr.inputs[0]); nt.links.new(mr.outputs[0], nt.nodes['Background'].inputs[1])  # the sky in the puddles is brighter than its light
lamp('SPOT', (-11.8 - X, 11.8, 6.5), 9500, '#ffb35c', 'all', .22, (-6.5 - X, 6.5, 0), spot=150); lamp('SPOT', (14.5 + X, -14.5, 7), 2600, '#ffb866', 'all', .3, (9 + X, -9, 0), spot=130); lamp('AREA', (12, 10, 16), 900, '#6fb8e8', 'all', 10, (0, 0, 0)).visible_glossy = False
camera((0, 0, 30), (0, .0001, 0), 20, ortho=S * ratio); bpy.context.scene.camera.rotation_euler = (0, 0, 0)
render(f'{out}/{picture}', round(px * ratio), px, samples)
