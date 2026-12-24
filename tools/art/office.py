"""What hangs in the office corner of the entrance hall: the breakers, lamps and seal of the electrical cabinet, the enamel sign.
blender -b --factory-startup -P office.py -- <out folder> [ids...]   then: python finish-office.py <out folder> <client/src/lobby/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from objects import brushed, screw

FRAMES = 7  # of the breaker, off to on

def carve(obs, name, cutters):
    """Cuts boxes (size, at) out of the object made of material `name`, before it is bevelled."""
    ob = next(o for o in obs if o.name.endswith('-' + name))
    for size, at in cutters:
        bpy.ops.mesh.primitive_cube_add(size=1, location=at); c = bpy.context.object; c.scale = size; c.hide_render = True; m = ob.modifiers.new('cut', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
        while ob.modifiers[0] != m: bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_move_up(modifier=m.name)

def glow(name, hot, rim, size, at=(0, 0, 0)):
    """Lets the lamp behind a piece of acrylic show: bright in the middle, darker towards the edge."""
    n, l = bpy.data.materials[name].node_tree.nodes, bpy.data.materials[name].node_tree.links; co = n.new('ShaderNodeTexCoord'); d = n.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; d.inputs[1].default_value = at; r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
    l.new(co.outputs['Object'], d.inputs[0]); l.new(d.outputs['Value'], r.inputs[0]); r.inputs['From Max'].default_value = size; r.inputs['To Min'].default_value = hot; r.inputs['To Max'].default_value = rim; l.new(r.outputs[0], n['Principled BSDF'].inputs['Emission Strength'])

def light(k=1.):
    flat_world('#7fa6b8', .5, 'all'); lamp('AREA', (-7, -8, 9), 1250 * k, '#ffd3a0', 'all', 3.4, (-1, 0, 1)); lamp('AREA', (9, -5, -4), 380 * k, '#7fd0ff', 'all', 3., (1, 0, -1)); lamp('AREA', (0, -16, 14), 700 * k, '#ffeeda', 'all', 9., (0, 0, 0))

def breaker(i):
    """One way of the board, seen from the front: grey module, two terminal screws, a lever of acrylic that lights up on the right."""
    reset(); t = i / (FRAMES - 1); e = t * t * (3 - 2 * t); on = max(0., (t - .55) / .45); g = Geo()
    mat('screw', '#b6c1c4', .28, 1.); mat('hole', '#0c1c23', .7); mat('body', '#c3cac8', .42, coat=.25, bump=.03, scale=30.); mat('nose', '#d2d8d5', .38, coat=.35, bump=.03, scale=30.); mat('well', '#0b171d', .55)
    a, b = lin('#23596b'), lin('#ff8f10'); mat('lever', '#ff8f10', .24, coat=1., emit=.02, group='all'); glow('lever', .02 + 1.5 * on, .01 + .3 * on, 2.4, (1.6, -2.4, 0)); p = bpy.data.materials['lever'].node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = [x + (y - x) * min(1, on * 1.6) for x, y in zip(a, b)]
    g.box('body', (8.7, 1.6, 5.7), (0, .8, 0), bevel=.2); g.box('nose', (6.1, 1.4, 5.3), (0, .1, 0), bevel=.22)
    [screw(g, x, z, .34, turn=.5 + x * .2 + z) for x in (-3.7, 3.7) for z in (-1.6, 1.6)]
    g.box('well', (5.4, .2, 3.3), (0, 1.5, 0), bevel=0)
    g.push((0, .35, 0), (0, 0, math.radians(-37 + 74 * e))); g.cyl('lever', 1.12, 2.7, (0, 0, 0), seg=48, bevel=.06); g.prism('lever', [(-.72, -1.2), (.72, -1.2), (.72, 1.2), (-.72, 1.2)], 2.2, (0, -1.7, 0), bevel=.2)
    [g.box('lever', (.13, .1, 1.8), (q, -2.82, 0), bevel=.04) for q in (-.32, 0, .32)]; g.pop()
    obs = g.build('breaker'); [carve(obs, n, [((5.1, 3., 3.1), (0, 0, 0))]) for n in ('nose', 'body')]
    for ob in obs:
        for m in ob.modifiers:
            if m.type == 'BEVEL' and m.width > .15: m.segments = 5
    camera((0, -30, 0), (0, 0, 0), 20, ortho=8.8); light()
    if on: lamp('POINT', (.2, -1.2, 0), 26 * on, '#ffa53a', 'all', .5)
    render(f'{out}/breaker{i}', 528, 360, 96, clear=True)

LAMPS = dict(off='#17343f', amber='#ffa51e', **PLAYERS)
def seatlamp(name):
    """A square signal lamp in a chrome bezel."""
    reset(); g = Geo(); brushed('bezel', '#c9cfce', .25, .06); mat('well', '#0a151b', .6); mat('lens', LAMPS[name], .1, coat=1., emit=.01, group='all'); name != 'off' and glow('lens', 1.9, .22, 1.15, (0, -.25, 0))
    g.box('bezel', (2.5, .5, 2.5), (0, .3, 0), bevel=.16); g.box('well', (2.02, .5, 2.02), (0, .24, 0), bevel=.06); g.box('lens', (1.86, .7, 1.86), (0, .1, 0), bevel=.42); g.build('lamp'); front(2.2); lamp('AREA', (-3, -6, 4), 60, '#ffffff', 'all', 2.)
    render(f'{out}/lamp-{name}', 156, 156, 128, clear=True)

def ring(g, m, rects, bevel=.03):
    """A frame around the middle: consecutive rectangles (half width, half height, y) are joined by four faces each."""
    v = [(sx * w, y, sz * h) for w, h, y in rects for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; g.add(m, v, [(4 * k + i, 4 * k + (i + 1) % 4, 4 * k + 4 + (i + 1) % 4, 4 * k + 4 + i) for k in range(len(rects) - 1) for i in range(4)], bevel)

def cabinet(_):
    """The open electrical cabinet: a steel frame around a deep dark back plate. Stretched in CSS."""
    reset(); g = Geo(); brushed('steel', '#b9bfbf', .38); mat('screw', '#b6c1c4', .28, 1.); mat('hole', '#0c1c23', .7); mat('back', '#12303b', .5, vary=.05, bump=.06, scale=5., coat=.25); mat('wall', '#6f7f84', .5, .35)
    ring(g, 'steel', [(4.8, 4.8, .5), (4.8, 4.8, 0), (3.98, 3.98, 0), (3.92, 3.92, .1)]); ring(g, 'wall', [(3.93, 3.93, .09), (3.7, 3.7, 1.3)], 0); g.box('back', (8, .1, 8), (0, 1.3, 0), bevel=0)
    [screw(g, sx * 4.39, sz * 4.39, .16, turn=.5 + sx * .4 + sz * .9) for sx in (-1, 1) for sz in (-1, 1)]; g.build('cabinet'); front(9.6)
    render(f'{out}/cabinet', 768, 768, 192, clear=True)

def housing(_):
    """The white housing of the meters, same plastic as the breakers."""
    reset(); g = Geo(); mat('body', '#c3cac8', .42, coat=.25, bump=.03, scale=30.); mat('screw', '#b6c1c4', .28, 1.); mat('hole', '#0c1c23', .7)
    g.box('body', (9.6, 1.6, 9.6), (0, .8, 0), bevel=.24); [screw(g, sx * 4.3, sz * 4.3, .19, turn=.3 + sx * .7 + sz * .4) for sx in (-1, 1) for sz in (-1, 1)]
    for ob in g.build('housing'):
        for m in ob.modifiers: m.segments = 5
    front(9.6); render(f'{out}/housing', 768, 768, 128, clear=True)

def rail(_):
    """One pitch of the DIN rail, standing upright."""
    reset(); g = Geo(); brushed('zinc', '#aeb6b6', .36, .1); mat('wall', '#0a151b', .7)
    for sx in (-1, 1): g.box('zinc', (.5, .12, 6), (sx * 1.5, 0, 0), bevel=.03); g.box('zinc', (.1, .8, 6), (sx * 1.24, .4, 0), bevel=.02)
    g.box('zinc', (2.5, .1, 6), (0, .75, 0), bevel=0); obs = g.build('rail'); g.box('wall', (.8, .1, 1.5), (0, .72, 0), bevel=.39); g.build('slot'); front(5.); render(f'{out}/rail', 384, 384, 96, clear=True)

def seal(_):
    """A lead seal on a twisted wire: whoever is not the host keeps their hands off."""
    reset(); g = Geo(); mat('lead', '#8d989b', .42, .85, vary=.08, bump=.25, scale=9.); mat('wire', '#c08a4a', .3, 1.); mat('dent', '#5d686c', .5, .8)
    pts = [Vector((.35 * math.sin(k * .55) * (1 if k < 9 else .3), -.1 + .12 * math.cos(k * .9), 3.4 - k * .27)) for k in range(12)]; pts2 = [Vector((-p.x * 1.1 - .05, p.y + .05, p.z)) for p in pts]
    for q in (pts, pts2):
        for a, b in zip(q, q[1:]): g.rod('wire', a, b, .055, 10)
    for x, y in ((.28, .1), (-.2, -.05)): g.rod('wire', (x * .4, 0, -1.2), (x * 2.2, y, -2.0), .055, 10)
    g.cyl('lead', 1.18, .5, (0, 0, -.35), (math.pi / 2, .25, 0), 40, bevel=.13)
    for x, z in ((-1, 1), (0, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (0, -1), (1, -1)): g.box('dent', (.26, .08, .26), (x * .36 + .02, -.24, z * .36 - .35), (0, .12, 0), .03)
    g.build('seal'); camera((0, -30, .7), (0, 0, .7), 20, ortho=6.); light(); render(f'{out}/seal', 420, 420, 128, clear=True)

def box(_):
    """The frame of a light box: dark anodised profile, a step down to the glass."""
    reset(); g = Geo(); brushed('alu', '#5b7079', .36, .12); mat('step', '#0b171d', .5, .4); mat('pane', '#02070a', .3)
    ring(g, 'alu', [(4.8, 4.8, .7), (4.8, 4.8, 0), (4.14, 4.14, 0), (4.06, 4.06, .12)], .07); ring(g, 'step', [(4.07, 4.07, .11), (3.86, 3.86, .6)], 0); g.box('pane', (8, .1, 8), (0, .6, 0), bevel=0); g.build('box'); front(9.6); render(f'{out}/box', 768, 768, 128, clear=True)

def sign(_):
    """The enamel sign from the entrance hall: white, chipped where the screws were turned too hard. The blue print is CSS."""
    reset(); g = Geo(); rng = random.Random(5); mat('white', '#eef0e8', .16, coat=1., bump=.02, scale=2.); mat('screw', '#b6c1c4', .28, 1.); mat('hole', '#0c1c23', .7); mat('iron', '#241812', .8, bump=.5, scale=30.); mat('rust', '#a5632f', .85); mat('washer', '#8d989b', .4, 1.)
    g.box('white', (9.6, .5, 9.6), (0, .25, 0), bevel=.2)
    def chip(x, z, r, k=11):
        q = [(math.cos(2 * math.pi * j / k), math.sin(2 * math.pi * j / k), rng.uniform(.62, 1.15)) for j in range(k)]; [g.add(m, [(x + c * r * v * f, y, z + d * r * v * f) for c, d, v in q], [tuple(range(k))]) for m, f, y in (('rust', 1.16, -.006), ('iron', 1., -.009))]
    for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1)): g.cyl('washer', .3, .05, (sx * 3.94, -.03, sz * 3.94), (math.pi / 2, 0, 0), 32, bevel=.015); g.push((0, -.05, 0)); screw(g, sx * 3.94, sz * 3.94, .17, turn=.4 + sx * .5 + sz * .8); g.pop()
    for x, z, r in ((-3.62, 4.13, .2), (-3.46, 4.02, .08), (4.66, -4.2, .17), (4.7, -3.9, .09), (3.7, -4.2, .13), (4.72, 4.1, .1)): chip(x, z, r)
    for ob in g.build('sign'):
        for m in ob.modifiers: m.segments = 5
    front(9.6); render(f'{out}/sign', 960, 960, 192, clear=True)

def street(_):
    """A blank wall at dusk with a wet pavement in front of it: the light boxes with the boards stand here. Split at the foot of the wall."""
    reset(); g = Geo(); rng = random.Random(4); mat('concrete', '#7f9090', .82, vary=.3, bump=.12, scale=26.); mat('seam', '#1b2a30', .9); mat('plinth', '#3f535a', .7, vary=.25, bump=.14, scale=30.); mat('metal', '#7c8d92', .42, .8); mat('ac', '#cfd7d4', .5, bump=.04); mat('dark', '#0c181d', .7); mat('grille', '#5b6b70', .5, .3); mat('pipe', '#b9c4c2', .6); mat('lamp', '#ffb347', .3, emit=9., group='all')
    mat('slab', '#34444a', .4, vary=.22, bump=.14, scale=20.); n, l = bpy.data.materials['slab'].node_tree.nodes, bpy.data.materials['slab'].node_tree.links; p = n['Principled BSDF']; co = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = .8; t.inputs['Detail'].default_value = 4; l.new(co.outputs['Object'], t.inputs['Vector']); r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs['From Min'].default_value = .44; r.inputs['From Max'].default_value = .66; r.inputs['To Min'].default_value = .05; r.inputs['To Max'].default_value = .36; l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Roughness'])
    for k in range(-2, 6): g.box('concrete', (2.77, .2, 3.), (1.72 + 2.8 * k - 1.4, .1, 1.83), bevel=.03)
    g.box('seam', (30, .1, 4), (4, .16, 2), bevel=0); g.box('plinth', (30, .3, .3), (4, .06, .15), bevel=.03)
    for i in range(-6, 16):
        for j in range(8): g.box('slab', (.985, .985, .2), (i + .5 * (j % 2), -.6 - j, -.1 + rng.uniform(-.004, .004)), (rng.uniform(-.004, .004), rng.uniform(-.004, .004), 0), .012)
    g.box('dark', (40, 20, .1), (4, -8, -.13), bevel=0)
    g.rod('pipe', (-3, -.06, 2.46), (12, -.06, 2.46), .022, 10); [g.box('metal', (.05, .05, .08), (x, -.03, 2.46), bevel=.008) for x in (.5, 1.9, 3.3, 4.7, 6.1, 7.5)]
    x, z = 7.55, 1.9; g.box('ac', (.98, .3, .66), (x, -.36, z), bevel=.035); g.cyl('dark', .255, .03, (x - .16, -.515, z), (math.pi / 2, 0, 0), 48); [g.cyl('grille', .27 - .045 * q, .012, (x - .16, -.532 - .002 * q, z), (math.pi / 2, 0, 0), 48) or g.cyl('dark', .258 - .045 * q, .013, (x - .16, -.533 - .002 * q, z), (math.pi / 2, 0, 0), 48) for q in range(5)]; [g.box('grille', (.012, .012, .52), (x - .16, -.545, z), (0, math.pi / 8 * q, 0), .002) for q in range(8)]; g.cyl('ac', .05, .03, (x - .16, -.55, z), (math.pi / 2, 0, 0), 24, bevel=.008)
    [g.box('grille', (.2, .01, .018), (x + .32, -.512, z - .2 + q * .05), bevel=.002) for q in range(9)]; [g.box('metal', (.05, .5, .05), (x + q, -.26, z - .37), bevel=.006) for q in (-.33, .33)]; g.rod('pipe', (x + .5, -.3, z + .12), (x + .62, -.1, z + .12), .024, 10); g.rod('pipe', (x + .62, -.1, z + .12), (x + .62, -.06, 2.44), .024, 10); g.rod('pipe', (x + .5, -.28, z - .2), (x + .56, -.06, .5), .014, 8)
    for _ in range(26): a = rng.uniform(0, 6.3); u, v = rng.uniform(-.2, 8.6), rng.choice((rng.uniform(-.35, -.12), rng.uniform(-5.5, -.4))); mat(f'leaf{_ % 3}', ('#c9731d', '#d99a2b', '#8f4a1f')[_ % 3], .7); g.box(f'leaf{_ % 3}', (.1, .06, .004), (u, v, .02), (rng.uniform(-.4, .4), rng.uniform(-.4, .4), a), 0)
    g.build('street'); camera((4.2, -20, 3.4), (4.2, 0, 3.4), math.degrees(2 * math.atan(4.2 / 20)), shift=(0, (.775 - 3.4) / 8.4))
    flat_world('#2d6d92', .3, 'all'); lamp('SPOT', (-1.9, -4.2, 5.4), 900, '#ffae57', 'all', .3, (2.3, 0, .9), spot=78); lamp('AREA', (11, -8, .8), 170, '#4fb4ea', 'all', 4., (5, 0, .8)); render(f'{out}/street', 1680, 870, 256)

def front(width): camera((0, -30, 0), (0, 0, 0), 20, ortho=width + .4); light(); bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value = lin('#a9b3b6')

ALL = {**{n.__name__: (n, None) for n in (cabinet, housing, rail, seal, box, sign, street)}, **{f'breaker{i}': (breaker, i) for i in range(FRAMES)}, **{f'lamp-{n}': (seatlamp, n) for n in LAMPS}}
if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in [n for n in ALL if any(n.startswith(i) for i in ids)] if ids else ALL: make, arg = ALL[name]; make(arg)
