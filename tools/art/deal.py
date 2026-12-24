"""What lies on the deal table, seen straight from above and lit by the same street lamp as every other object.
bl.sh deal.py <out folder> <folder with the prints of deal-print.py> [ids...]   then: python finish-deal.py <out folder> <client/src/panels/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from objects import *

# ------------------------------------------------------------------ materials

def nodes(name): nt = bpy.data.materials[name].node_tree; return nt.nodes, nt.links, nt.nodes['Principled BSDF']

def wood(name='wood', dark='#1c120c', mid='#3a261a', light='#5d402b', rough=.5, board=3.2):
    """Smoked walnut, oiled: boards along x, each cut from another place of the tree."""
    mat(name, mid, rough); n, l, p = nodes(name); co = n.new('ShaderNodeTexCoord'); xyz = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'], xyz.inputs[0]); x, z = xyz.outputs[0], xyz.outputs[2]
    def m(op, a, b=None, c=None):
        q = n.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b, c)):
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            elif v is not None: l.new(v, q.inputs[i])
        return q.outputs[0]
    place = m('ADD', m('DIVIDE', z, board), .5); no = m('FLOOR', place); seam = m('MULTIPLY', m('ABSOLUTE', m('SUBTRACT', m('FRACT', m('ADD', place, .5)), .5)), board)  # distance to the joint
    at = n.new('ShaderNodeCombineXYZ'); l.new(m('MULTIPLY_ADD', no, 11.3, x), at.inputs[0]); l.new(m('MULTIPLY_ADD', no, 5.7, z), at.inputs[2])
    def noise(scale, detail, sx, sz, distort=0.):
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, 1, sz); l.new(at.outputs[0], mp.inputs[0]); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; t.inputs['Distortion'].default_value = distort; l.new(mp.outputs[0], t.inputs['Vector']); return t.outputs[0]
    rings = m('POWER', m('FRACT', m('MULTIPLY', noise(.5, 2.5, .11, 1., .35), 22.)), 2.2)  # year rings cut lengthwise: slowly darker, then a sharp edge
    fibre = noise(1., 8, .55, 58.); fine = noise(1., 3, 1.4, 150.); pores = m('LESS_THAN', noise(1., 2, 1.7, 92.), .36); tone = m('ADD', noise(.35, 3, .3, .7), m('MULTIPLY', m('SINE', m('MULTIPLY', no, 2.4)), .06))
    k = m('ADD', m('ADD', m('MULTIPLY', fibre, .62), m('MULTIPLY', fine, .22)), m('MULTIPLY_ADD', tone, .5, m('MULTIPLY_ADD', rings, -.17, -.14)))
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .26, lin(dark); e[1].position, e[1].color = .78, lin(light); q = e.new(.5); q.color = lin(mid); l.new(k, r.inputs[0])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; l.new(m('MAXIMUM', m('MULTIPLY', pores, .5), m('LESS_THAN', seam, .018)), mx.inputs[0]); l.new(r.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.12, .1, .09, 1); l.new(mx.outputs[2], p.inputs['Base Color'])
    l.new(m('MULTIPLY_ADD', fibre, .3, rough - .16), p.inputs['Roughness']); b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .2; b.inputs['Distance'].default_value = .03; l.new(m('ADD', m('SUBTRACT', fibre, m('MULTIPLY', pores, .6)), m('MULTIPLY', m('MINIMUM', m('DIVIDE', seam, .05), 1.), 1.6)), b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])

def printed(name, path, rough=.72, coat=0., bump=.05):
    mat(name, '#ffffff', rough, coat=coat, bump=bump, scale=30.); n, l, p = nodes(name); t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.extension = 'EXTEND'; l.new(t.outputs[0], p.inputs['Base Color'])

# ------------------------------------------------------------------ shapes

def leaf(m, w, h, lift, nx=60, nz=40, r=0., at=(0, 0, 0), turn=0.):
    """A sheet of paper: `lift(u, v)` is how far it rises from the table, u and v from 0 to 1 (v upwards)."""
    me = bpy.data.meshes.new('leaf'); v, f, uv = [], [], []; c, s = math.cos(turn), math.sin(turn)
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, t = i / nx, j / nz; x, z = (u - .5) * w, (t - .5) * h; v.append((at[0] + x * c - z * s, at[1] - .012 - lift(u, t), at[2] + x * s + z * c)); uv.append((u, t))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; f.append((a, a + 1, a + nx + 2, a + nx + 1))
    me.from_pydata(v, [], f); me.materials.append(bpy.data.materials[m]); layer = me.uv_layers.new(name='UV'); layer.data.foreach_set('uv', [q for face in f for i in face for q in uv[i]]); me.shade_smooth()
    ob = bpy.data.objects.new('leaf', me); bpy.context.scene.collection.objects.link(ob); return ob

def round_slab(g, m, w, h, t, r, y=0., bevel=.02, seg=8, at=(0, 0)):
    pts = [(at[0] + sx * (w / 2 - r) + r * math.cos(a), at[1] + sz * (h / 2 - r) + r * math.sin(a)) for k, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in [math.pi / 2 * (k + i / seg) for i in range(seg + 1)]]
    g.prism(m, pts, t, (0, y, 0), bevel=bevel)

def ground():
    """Only what falls onto it is kept: the shadow."""
    me = bpy.data.meshes.new('ground'); me.from_pydata([(-40, .01, -40), (40, .01, -40), (40, .01, 40), (-40, .01, 40)], [], [(0, 1, 2, 3)]); ob = bpy.data.objects.new('ground', me); bpy.context.scene.collection.objects.link(ob); ob.is_shadow_catcher = True

def smile(k, a=.05, b=.03): return lambda u, v: a * (.5 + .5 * math.sin(u * 5.1 + k)) + b * (.5 + .5 * math.sin(v * 3.7 + u * 2.4 + k * 1.7)) + .05 * max(0, u - .8) * (1 + k % 2) + .05 * max(0, .16 - u)

# ------------------------------------------------------------------ the light

def light(k=1., soft=1., sky=.5, world='#5f9fc4', fill=900):
    """The set-up of objects.py, scaled: k = size of the object compared with 10."""
    q = k * k; flat_world(world, sky, 'all'); lamp('AREA', (-7 * k, -8 * k, 9 * k), 1500 * q, '#ffd3a0', 'all', 3.4 * k * soft, (-k, 0, k)); lamp('AREA', (9 * k, -5 * k, -4 * k), 420 * q, '#7fd0ff', 'all', 3. * k, (k, 0, -k)); lamp('AREA', (0, -16 * k, 14 * k), fill * q, '#ffeeda', 'all', 9. * k, (0, 0, 0))
    bpy.data.lights['AREA.001'].use_shadow = False  # shadows come from the lamp only

def shoot(out, name, w, h, scale, samples=128): camera((0, -30, 0), (0, 0, 0), 20, ortho=scale); render(f'{out}/{name}', w, h, samples, clear=True)

# ------------------------------------------------------------------ objects

def table(out, prints, name='table', w=16., h=9.6, px=1600):
    wood(); g = Geo(); round_slab(g, 'wood', w - .06, h - .06, .5, .16, .25, .06, 10); g.build('table'); flat_world('#4d86ac', .22, 'all')
    lamp('AREA', (-w * .34, -6.8, h * .5), 640, '#ffcb96', 'all', 3.6, (-w * .14, 0, h * .08)); lamp('AREA', (w * .62, -4.6, -h * .62), 240, '#69b8f0', 'all', 3.6, (w * .3, 0, -h * .2)); lamp('AREA', (0, -16, 9), 640, '#ffe2bf', 'all', 9., (0, 0, 0))
    shoot(out, name, px, round(px * h / w), max(w, h), 200)

def money(value):
    def make(out, prints): printed('note', f'{prints}/n{value}.png'); leaf('note', 9.3, 4.425, smile(value * .37), 90, 44); ground(); light(1., .8); shoot(out, f'n{value}', 700, 360, 10.2)
    return make

def bundle(out, prints):
    """Ten of the largest, strapped."""
    printed('note', f'{prints}/n1000.png'); mat('side', '#d9cdb8', .8); mat('strap', '#e8e2d2', .8, bump=.1, scale=20.); mat('mark', '#a5261c', .7); g = Geo(); g.box('side', (9.3, .5, 4.425), (0, -.24, 0), bevel=.05); g.box('strap', (1.3, .56, 4.5), (1.16, -.25, 0), bevel=.03); [g.box('mark', (.1, .02, 4.46), (1.16 + dx, -.54, 0), bevel=0) for dx in (-.5, .5)]; g.build('bundle')
    leaf('note', 9.24, 4.37, lambda u, v: .49 - .01 * abs(u - .4), 40, 20); ground(); light(1., .8); shoot(out, 'bundle', 760, 420, 11.6)

def coin(value, face, edge):
    """A coin with a square hole. What else."""
    def make(out, prints):
        mat('face', face, .3, 1., bump=.05, scale=14.); mat('edge', edge, .36, 1.); n = 96; ro, ri = 4.4, 1.15
        ring = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]; hole = [(ri * c / max(abs(c), abs(s)), ri * s / max(abs(c), abs(s))) for c, s in ring]; g = Geo()
        def band(m, a, b, ya, yb): g.add(m, [(x, ya, z) for x, z in a] + [(x, yb, z) for x, z in b], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0, True)
        c = lambda r: [(x * r, z * r) for x, z in ring]; k = lambda q: [(x * q, z * q) for x, z in hole]
        band('edge', c(ro), c(ro), 0, -.42); band('edge', c(ro), c(ro - .12), -.42, -.5); band('edge', c(ro - .12), c(ro - .42), -.5, -.5); band('edge', c(ro - .42), c(ro - .52), -.5, -.38); band('face', c(ro - .52), k(1.32), -.38, -.38); band('edge', k(1.32), k(1.26), -.38, -.5); band('edge', k(1.26), k(1.06), -.5, -.5); band('edge', k(1.06), hole, -.5, -.4); band('edge', hole, hole, -.4, 0)
        g.build('coin')
        for ob in list(bpy.context.scene.objects): ob.data.update() if ob.type == 'MESH' else None
        for sx in (-1, 1):
            t = bpy.data.curves.new('digit', 'FONT'); t.body = str(value); t.size = 2.5; t.extrude = .07; t.bevel_depth = .025; t.align_x = t.align_y = 'CENTER'; t.materials.append(bpy.data.materials['edge']); o = bpy.data.objects.new('digit', t); o.location = (sx * 2.62, -.4, 0); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.scene.collection.objects.link(o)
        ground(); light(1., .8, .8, '#b4b3aa'); shoot(out, f'c{value}', 440, 440, 11.6)
    return make

def level(out, prints):
    """A spirit level: on a table that leans, the bubble goes to whoever is better off."""
    brushed('steel', '#c3c8c6', .32); mat('rubber', '#15262d', .6, bump=.1, scale=20.); mat('well', '#0a1418', .5); mat('ink', '#0b1f1a', .5); mat('liquid', '#a5dd12', .16, coat=1., emit=.1, group='all'); mat('rim', '#8d989b', .3, 1.); g = Geo(); w, h = 20., 2.5
    round_slab(g, 'steel', w - 1.7, h, .9, .12, -.45, .07); [round_slab(g, 'rubber', 1.05, h + .1, 1.0, .22, -.5, .09, at=(sx * (w / 2 - .52), 0)) for sx in (-1, 1)]
    round_slab(g, 'rim', 9.9, 1.72, .05, .86, -.91, .02, 14); round_slab(g, 'well', 9.6, 1.42, .05, .71, -.93, .01, 14); g.build('level')
    t = Geo(); t.cyl('liquid', .55, 8.5, (0, -.86, 0), (0, math.pi / 2, 0), 48); [t.ball('liquid', .55, (sx * 4.25, -.86, 0), seg=32) for sx in (-1, 1)]; t.build('vial')
    m = Geo(); [m.cyl('ink', .566, .09, (x, -.86, 0), (0, math.pi / 2, 0), 48) for x in (-2.9, -1.06, 1.06, 2.9)]; [m.box('ink', (.05, .02, .34), (sx * (6.1 + i * .42), -.905, h / 2 - .24 - (.09 if i % 2 else 0)), bevel=0) for sx in (-1, 1) for i in range(7)]; m.build('marks')
    ground(); light(1.3, .8, .7, '#a9b3b6'); shoot(out, 'level', 1440, 330, 23.6, 256)

ALL = dict(table=table, tall=lambda o, p: table(o, p, 'tall', 7., 14., 700), bundle=bundle, c1=coin(1, '#b8793c', '#d99a55'), c2=coin(2, '#aeb8ba', '#d5dcdc'), level=level, **{f'n{v}': money(v) for v in (5, 10, 20, 50, 100, 200, 500, 1000)})
if __name__ == '__main__':
    out, prints, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ALL: reset(); ALL[name](out, prints)
