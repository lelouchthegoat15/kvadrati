"""The architect's desk of the board editor, seen from above and lit by the same street lamp: the table top, the tools on it, drawers, clip, tape.
blender -b --factory-startup -P studio.py -- <out folder> [ids...]   then: python finish-studio.py <out folder> <client/src/studio/skin>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from objects import brushed, screw

HALF = math.pi / 2
FRONT = (HALF, 0, 0)  # turns a cylinder so that it points at the camera

class Nodes:
    """Short notation for shader nodes."""
    def __init__(self, name): self.nt = bpy.data.materials[name].node_tree; self.p = self.nt.nodes['Principled BSDF']
    def __call__(self, kind, out=0, **k):
        n = self.nt.nodes.new('ShaderNode' + kind)
        for key, v in k.items():
            if key.startswith('_'): setattr(n, key[1:], v); continue
            s = n.inputs[int(key[1:])] if key[0] == 'i' and key[1:].isdigit() else n.inputs[key.replace('__', ' ')]
            if hasattr(v, 'links'): self.nt.links.new(v, s)
            else: s.default_value = v
        return n.outputs[out]
    def math(self, op, a, b=0., c=0.): return self('Math', _operation=op, i0=a, i1=b, i2=c)
    def ramp(self, v, *stops):
        n = self.nt.nodes.new('ShaderNodeValToRGB'); self.nt.links.new(v, n.inputs[0]); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (at, color) in zip(e, stops): el.position = at; el.color = lin(color)
        return n.outputs[0]
    def put(self, socket, v): self.nt.links.new(v, self.p.inputs[socket])

def walnut(name, dark, mid, light, plank=2.6, rough=.42):
    mat(name, mid, rough); q = Nodes(name); co = q('TexCoord', 3); sep = q('SeparateXYZ', 0, i0=co); nt = q.nt
    x, z = nt.nodes[-1].outputs[0], nt.nodes[-1].outputs[2]
    board = q.math('FLOOR', q.math('DIVIDE', z, plank)); tone = q('TexWhiteNoise', 0, _noise_dimensions='1D', W=board)
    shift = q.math('MULTIPLY', tone, 40.); v = q('CombineXYZ', 0, i0=q.math('ADD', q.math('MULTIPLY', x, .07), shift), i1=shift, i2=z)
    big = q('TexNoise', 0, Vector=v, Scale=.9, Detail=3.); rings = q.math('SINE', q.math('MULTIPLY', q.math('ADD', z, q.math('MULTIPLY', big, 3.2)), 9.))
    fine = q('TexNoise', 0, Vector=q('CombineXYZ', 0, i0=q.math('ADD', q.math('MULTIPLY', x, .9), shift), i1=0., i2=q.math('MULTIPLY', z, 34.)), Scale=1.6, Detail=8., Roughness=.62)
    g = q.math('ADD', q.math('MULTIPLY', rings, .075), q.math('ADD', q.math('MULTIPLY', fine, .75), q.math('MULTIPLY', q.math('SUBTRACT', tone, .5), .22)))
    q.put('Base Color', q.ramp(g, (.12, dark), (.42, mid), (.78, light)))
    q.put('Roughness', q.math('ADD', rough - .1, q.math('MULTIPLY', fine, .22))); q.put('Normal', q('Bump', 0, Strength=.22, Distance=.02, Height=fine))

# ------------------------------------------------------------------ the table

def desk(g):
    walnut('top', '#231a16', '#43342b', '#66503f', rough=.55); [g.box('top', (24, .5, 2.592), (0, .25, -7.8 + 2.6 * (i + .5)), bevel=.012) for i in range(6)]; mat('gap', '#070504', .9); g.box('gap', (24, .1, 16), (0, .4, 0))
def desk_light():
    flat_world('#3f7fa8', .16, 'all'); lamp('AREA', (-3.6, -8., 5.), 2500, '#ffdab0', 'all', 1.6, (-1.2, 0, .9)); lamp('AREA', (12, -8, -8), 900, '#4fa6e8', 'all', 5., (6, 0, -3.5))
    for o in bpy.context.scene.objects:
        if o.type == 'LIGHT': o.visible_glossy = o.name != 'AREA'  # its mirror image would be a white square

# ------------------------------------------------------------------ drawers

def paint(): mat('paint', '#1b4654', .34, vary=.04, bump=.04, scale=5., coat=.6); mat('inside', '#0c2731', .75, vary=.05, bump=.1, scale=22.); brushed('steel', '#b9bfbf', .34)
def tray(g):  # an open drawer from above: a folded steel rim around a deep, dark bottom
    paint(); w, r, d = 9.6, .34, 1.15
    for sx in (-1, 1): g.box('paint', (r, d, w), (sx * (w - r) / 2, d / 2, 0), bevel=.07); g.box('paint', (w - 2 * r + .1, d, r), (0, d / 2, sx * (w - r) / 2), bevel=.07)
    g.box('inside', (w - .2, .2, w - .2), (0, d, 0), bevel=0)
def front(g): paint(); g.box('inside', (9.6, .2, 9.6), (0, .5, 0), bevel=.05); g.box('paint', (9.36, .7, 9.36), (0, .1, 0), bevel=.16)
def holder(g):  # label frame of pressed steel, a card inside
    paint(); mat('card', '#f2ead6', .8, vary=.02, bump=.08, scale=30.); w, h, r = 9., 5., .42; g.box('card', (w - .3, .04, h - .3), (0, .06, 0), bevel=0)
    for s in (-1, 1): g.box('steel', (w, .34, r), (0, 0, s * (h - r) / 2), bevel=.1); g.box('steel', (r, .34, h - .2), (s * (w - r) / 2, 0, 0), bevel=.1)
def pull(g):  # a cup handle
    paint(); w, h, d, k = 5.2, 1.9, 1.05, 24; arc = [(-math.sin(HALF * i / k) * d, math.cos(HALF * i / k) * h) for i in range(k + 1)]
    g.add('steel', [Vector((sx * w / 2, y, z)) for sx in (-1, 1) for y, z in arc], [(i, i + 1, k + 2 + i, k + 1 + i) for i in range(k)], 0, True)
    for sx in (-1, 1): g.prism('steel', [(0, 0)] + [(-y, z) for y, z in arc], .12, (sx * w / 2, 0, 0), (0, 0, -HALF), bevel=.03)
    g.box('steel', (w + .12, .16, .16), (0, -d, .04), bevel=.06); g.box('steel', (w + .7, .12, .62), (0, -.02, h + .2), bevel=.05); [g.cyl('steel', .13, .1, (sx * (w / 2 + .05), -.1, h + .22), FRONT, 20, bevel=.03) for sx in (-1, 1)]

# ------------------------------------------------------------------ things on the table

def rule(g):  # the bar on top: a steel rule, its lower edge ground thin
    brushed('steel', '#bcc2c1', .33, .12); g.box('steel', (9.6, .34, 9.6), (0, 0, 0), bevel=.05); g.box('steel', (9.6, .3, 1.5), (0, -.12, -4.05), (math.radians(9), 0, 0), bevel=.03)
def clip(g):  # foldback clip: black sprung steel, a wire loop standing up
    mat('black', '#14191b', .3, coat=.8); brushed('wire', '#d5dad9', .2, .06); w, h = 6.6, 1.75
    g.prism('black', [(0, 0), (-.95, .1), (-.18, h), (0, h)], w, (0, 0, 0), (0, 0, -HALF), bevel=.06); g.cyl('black', .17, w, (0, -.98, .1), (0, HALF, 0), 24, bevel=.03)
    pts = [(-1.95, .15), (-1.8, 1.1), (-1.42, 2.7)] + [(-1.42 + .55 - math.cos(a) * .55, 2.7 + math.sin(a) * .55) for a in [HALF * i / 8 for i in range(1, 9)]]; pts += [(-x, z) for x, z in reversed(pts)]
    [g.rod('wire', (a[0], -1.12 + .16 * max(0, a[1] - .4), a[1]), (b[0], -1.12 + .16 * max(0, b[1] - .4), b[1]), .115, 14) for a, b in zip(pts, pts[1:])]; [g.ball('wire', .115, (x, -1.12 + .16 * max(0, z - .4), z)) for x, z in pts]
def pencil(g, L=19., r=.36):  # half red, half blue, sharpened at both ends
    mat('red', '#c8281a', .3, coat=.7); mat('blue', '#1c4fae', .3, coat=.7); mat('cedar', '#d9a56b', .7, vary=.05, bump=.1, scale=12.); mat('leadr', '#d2301d', .5); mat('leadb', '#2257c4', .5); mat('gold', '#d8a43a', .25, .9)
    for s, body, lead in ((1, 'red', 'leadr'), (-1, 'blue', 'leadb')):
        flip = (0, 0, 0) if s > 0 else (math.pi, 0, 0); g.push((0, -r, 0), flip); g.cyl(body, r, L / 2 - .3, (0, 0, L / 4 + .15), (0, 0, math.pi / 6), 6, bevel=.05); g.cyl('cedar', r * .98, 1.25, (0, 0, L / 2 + .62), (0, 0, math.pi / 6), 24, r2=.14); g.cyl(lead, .14, .42, (0, 0, L / 2 + 1.44), (0, 0, 0), 16, r2=.03); g.pop()
    g.cyl('gold', r * 1.015, .6, (0, -r, 0), (0, 0, math.pi / 6), 6, bevel=.02)
def eraser(g): mat('rubber', '#eef0ea', .75, vary=.03, bump=.12, scale=8.); mat('sleeve', '#1f4f9e', .45, coat=.3); mat('stripe', '#f4f6f2', .5); g.box('rubber', (5.2, 1.3, 2.3), (0, -.65, 0), bevel=.32); g.box('sleeve', (3.3, 1.42, 2.42), (-.75, -.66, 0), bevel=.1); g.box('stripe', (3.31, 1.44, .5), (-.75, -.66, 0), bevel=.02)
def roll(g):  # masking tape
    mat('tape', '#d9c48e', .55, vary=.04, bump=.06, scale=20., coat=.15); mat('core', '#b08a5a', .85, vary=.05, bump=.1, scale=16.); n = 96
    for m, R, q, h in (('tape', 2.6, 1.72, 1.1), ('core', 1.74, 1.5, 1.16)):
        ring = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]; v = [Vector((c * k, y, s * k)) for k, y in ((R, 0), (R, -h), (q, -h), (q, 0)) for c, s in ring]
        g.add(m, v, [(a * n + i, a * n + (i + 1) % n, b * n + (i + 1) % n, b * n + i) for a, b in ((0, 1), (1, 2), (2, 3)) for i in range(n)], .06, True)
    g.box('tape', (.05, 1.08, 1.5), (2.6, -.54, .7), (0, math.radians(-8), 0), .01)
def cup(g):  # an enamel mug of coffee from above
    mat('enamel', '#1f5262', .24, coat=.9, vary=.03); mat('inner', '#d9d8c8', .3, coat=.6); mat('coffee', '#34190d', .14, coat=1.); mat('crema', '#63391d', .5); n = 96
    def lathe(m, prof): v = [Vector((math.cos(2 * math.pi * i / n) * r, y, math.sin(2 * math.pi * i / n) * r)) for r, y in prof for i in range(n)]; g.add(m, v, [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(len(prof) - 1) for i in range(n)], 0, True)
    lathe('enamel', [(2.45, 0), (2.62, -.25), (2.66, -3.), (2.74, -3.1), (2.74, -3.22), (2.64, -3.27), (2.54, -3.2)]); lathe('inner', [(2.54, -3.2), (2.5, -3.05), (2.4, -2.1), (2.34, -1.9)]); lathe('coffee', [(.001, -2.1), (2.42, -2.1)]); lathe('crema', [(2.24, -2.103), (2.42, -2.13)])
    k = 24; pts = [(2.9 + math.sin(math.pi * i / k) ** .6 * 1.3, -2.75 + 2.1 * i / k, 0) for i in range(k + 1)]; g.push((0, 0, 0), (0, math.radians(33), 0)); [g.rod('enamel', a, b, .3, 18) for a, b in zip(pts, pts[1:])]; [g.ball('enamel', .3, p) for p in pts]; g.pop()
def tape(g, seed=1):  # a torn strip that holds the drawing
    mat('tape', '#e3d3a4', .6, vary=.05, bump=.35, scale=5.); rnd = random.Random(seed); w, h, n = 9., 3., 26; left = [(-w / 2 + rnd.uniform(0, .5), -h / 2 + h * i / n) for i in range(n + 1)]; right = [(w / 2 - rnd.uniform(0, .5), -h / 2 + h * i / n) for i in range(n + 1)]
    v = [Vector((x, 0, z)) for x, z in left] + [Vector((x, 0, z)) for x, z in right]; g.add('tape', v, [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)], 0)

def sheet(w=9.6, n=160):  # blueprint paper that was folded twice and lies almost flat again
    mat('blue', '#0f4163', .8, vary=.03, bump=.12, scale=24.); rnd = random.Random(4); v, f = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, z = (i / n - .5) * w, (j / n - .5) * w; crease = sum(math.exp(-abs(q - at) / .05) * k for q, at, k in ((x, 0, .05), (z, 0, -.045), (x, -w / 4, -.03), (x, w / 4, -.03)))
            sag = .1 * math.cos(x * math.pi / w * 2) * math.cos(z * math.pi / w * 2) + .03 * math.sin(x * 1.7 + z * .9); edge = sum(max(0, abs(q) - w / 2 + .7) ** 2 * .22 for q in (x, z)); v.append((x, -(crease + sag + edge), z))
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]; me = bpy.data.meshes.new('sheet'); me.from_pydata(v, [], f); me.materials.append(bpy.data.materials['blue']); ob = bpy.data.objects.new('sheet', me); bpy.context.scene.collection.objects.link(ob); me.shade_smooth()

def catcher(): me = bpy.data.meshes.new('c'); me.from_pydata([(-60, .001, -60), (60, .001, -60), (60, .001, 60), (-60, .001, 60)], [], [(0, 1, 2, 3)]); ob = bpy.data.objects.new('c', me); bpy.context.scene.collection.objects.link(ob); ob.is_shadow_catcher = True

SKIN = dict(tray=tray, front=front, holder=holder, rule=rule)              # stretched by border-image
THINGS = dict(pull=(pull, 9), clip=(clip, 11), pencil=(pencil, 26), eraser=(eraser, 11), roll=(roll, 12), cup=(cup, 15), tape=(tape, 11))  # lie on the table, with their shadow
if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ['wood', 'sheet', *SKIN, *THINGS]:
        reset(); g = Geo()
        if name == 'wood': desk(g); g.build(name); camera((0, -30, 0), (0, 0, 0), 20, ortho=20); desk_light(); render(f'{out}/{name}', 1920, 1200, 160); continue
        size = THINGS[name][1] if name in THINGS else 10
        if name == 'sheet': sheet()
        elif name in SKIN: SKIN[name](g)
        else: THINGS[name][0](g); catcher()
        made = g.build(name); [setattr(m, 'segments', 6) for ob in made for m in ob.modifiers if m.width > .09]; k = size / 10
        camera((0, -40, 0), (0, 0, 0), 20, ortho=size); metal = name in ('holder', 'rule', 'pull', 'clip'); flat_world('#a9b3b6' if metal else '#5f9fc4', .5, 'all')
        lamp('AREA', (-7 * k, -8 * k, 9 * k), 1500 * k * k, '#ffd3a0', 'all', (1.6 if name in THINGS else 3.4) * k, (-1 * k, 0, 1 * k)); lamp('AREA', (9 * k, -5 * k, -4 * k), 420 * k * k, '#7fd0ff', 'all', 3. * k, (1 * k, 0, -1 * k)); lamp('AREA', (0, -16 * k, 14 * k), 900 * k * k, '#ffeeda', 'all', 9. * k, (0, 0, 0))
        render(f'{out}/{name}', 900, 900, 128, clear=True)
