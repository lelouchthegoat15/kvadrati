"""The key cabinet and the notice case of the right column, seen straight from the front. 1 unit = 10 px on screen.
blender -b --factory-startup -P wall.py -- <out folder> [ids...]   then: python finish-wall.py <out folder> <client/src/panels/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from objects import *

def ring_of(cx, cz, r, n=48, a0=0., a1=math.tau): return [(cx + math.cos(a0 + (a1 - a0) * i / n) * r, cz + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + (a1 - a0 < math.tau - 1e-6))]

def sheet(m, outlines, thick, bevel=.05):
    """Flat piece cut along closed outlines (x, z); the ones inside are holes."""
    c = bpy.data.curves.new('sheet', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = thick / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = 2; c.offset = -bevel
    for pts in outlines:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, (x, z) in zip(s.points, pts): p.co = (x, z, 0, 1)
    c.materials.append(bpy.data.materials[m]); o = bpy.data.objects.new('sheet', c); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (math.pi / 2, 0, 0); return o

def tube(m, pts, r, closed=False):
    c = bpy.data.curves.new('tube', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = 4; s.use_endpoint_u = not closed; s.use_cyclic_u = closed; s.resolution_u = 8
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    c.materials.append(bpy.data.materials[m]); o = bpy.data.objects.new('tube', c); bpy.context.scene.collection.objects.link(o); return o

def wall(depth):
    """The back of the cabinet: only the shadows on it stay in the picture."""
    me = bpy.data.meshes.new('wall'); me.from_pydata([(-60, depth, -60), (60, depth, -60), (60, depth, 60), (-60, depth, 60)], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new('wall', me); bpy.context.scene.collection.objects.link(o); o.is_shadow_catcher = True

# ------------------------------------------------------------------ keys: they hang from the origin, the bottom of the hook

def teeth(x, top, bottom, cuts):
    """Right edge of a blade from the shoulder down to the tip."""
    step = (top - bottom) / len(cuts); return [q for i, c in enumerate(cuts) for z in [top - step * i] for q in ((x - c, z - step * .28), (x - c, z - step * .62), (x - .1, z - step * .95))]

def key_flat(cap_only=False):
    """A flat key whose head sits in a plastic cap; the browser gives the cap the colour of the set."""
    if not cap_only:
        blade = [(-.6, -2.2), (-.6, -8.3), (-.18, -8.85), (.2, -8.55)] + teeth(.6, -2.95, -8.3, [.1, .42, .18, .5, .26, .44])[::-1] + [(.6, -2.2)]; sheet('brass', [blade], .24, bevel=.045)
        g = Geo(); g.box('groove', (.1, .05, 5.), (-.2, -.125, -5.6), bevel=.01); g.box('groove', (.07, .05, 4.4), (.02, -.125, -5.3), bevel=.01); g.build('grooves')
    mat('cap', '#8a8a8a', .3, coat=.8); r = 1.5; body = [(x * 1.02, z) for x, z in ring_of(0, -1.18, r, 48, math.radians(-62), math.radians(242))] + [(-.82, -3.05), (.82, -3.05)]
    sheet('cap', [body, ring_of(0, -.3, .44, 28)], .52, bevel=.13); sheet('cap', [ring_of(0, -1.5, .78, 40), ring_of(0, -1.5, .66, 40)], .62, bevel=.03)

def key_lever():
    """The old kind: a loop, a round shaft and a bit."""
    tube('nickel', [(math.cos(a) * 1.22, 0, -1.02 + math.sin(a) * 1.16) for a in [math.tau * i / 20 for i in range(20)]], .2, True)
    g = Geo(); g.cyl('nickel', .25, 6.2, (0, 0, -5.2), seg=20, bevel=.05); g.cyl('nickel', .43, .32, (0, 0, -2.4), seg=20, bevel=.08); g.cyl('nickel', .38, .24, (0, 0, -2.95), seg=20, bevel=.06); g.ball('nickel', .27, (0, 0, -8.35)); g.build('lever')
    sheet('nickel', [[(-x, z) for x, z in ((.1, -6.1), (1.36, -6.1), (1.36, -6.44), (.84, -6.44), (.84, -6.72), (1.36, -6.72), (1.36, -7.1), (.98, -7.1), (.98, -7.45), (1.36, -7.45), (1.36, -8.0), (.1, -8.0))]], .22, bevel=.03)  # points away from the label

def key_service():
    """The technician's key: an eye, a T handle and a square socket."""
    tube('nickel', [(math.cos(a) * .42, 0, -.36 + math.sin(a) * .42) for a in [math.tau * i / 16 for i in range(16)]], .13, True)
    g = Geo(); g.cyl('nickel', .46, 2.8, (0, 0, -1.2), (0, math.pi / 2, 0), 22, bevel=.14); g.cyl('nickel', .27, 6., (0, 0, -4.5), seg=22, bevel=.05); g.cyl('nickel', .56, 1.7, (0, 0, -7.9), seg=24, bevel=.1); g.box('dark', (.42, .2, .95), (0, -.55, -8.05), bevel=.04); g.build('service')

def metals():
    brushed('brass', '#ffd08a', .34, .08, bump=.04); brushed('nickel', '#ccd2d2', .28, .1, bump=.05); mat('dark', '#0b1a20', .6); mat('groove', '#4a3416', .6)

def light(k=1., world=.5, sky='#a9b3b6', cool=420):
    flat_world(sky, world, 'all'); lamp('AREA', (-7, -8, 9), 1500 * k, '#ffd3a0', 'all', 3.4, (-1, 0, 1)); lamp('AREA', (9, -5, -4), cool, '#7fd0ff', 'all', 3., (1, 0, -1)); lamp('AREA', (0, -16, 14), 900 * k, '#ffeeda', 'all', 9., (0, 0, 0))

# ------------------------------------------------------------------ pictures: name -> (width px, height px, centre x, centre z, build, light)

KEYS = dict(flat=key_flat, lever=key_lever, service=key_service)
def a_key(kind):
    def make(): metals(); KEYS[kind](); wall(.75)
    return make
def cap(): metals(); key_flat(True)

def hook(kind=None):
    """The hook alone, or only what a key that hangs on it leaves to be seen."""
    def make():
        metals()
        if kind:
            before = set(bpy.data.objects); KEYS[kind]()
            for o in set(bpy.data.objects) - before: o.is_holdout = True
        yaw = math.radians(34); path = [(0, .5, 1.0), (0, .2, .95), (0, .08, .5), (0, .1, .1), (0, -.05, -.16), (0, -.38, -.22), (0, -.68, -.05), (0, -.78, .3), (0, -.8, .52)]; pts = [(y * math.sin(yaw), y * math.cos(yaw), z) for _, y, z in path]
        tube('nickel', pts, .12); g = Geo(); g.ball('nickel', .15, pts[-1]); g.box('nickel', (.9, .16, .95), (.28, .5, 1.25), bevel=.07); g.cyl('dark', .12, .1, (.28, .39, 1.42), (math.pi / 2, 0, 0), 14); g.build('foot'); wall(.6)
    return make

def tag():
    """Clear plastic label holder without colour; the browser tints it, and the middle grey stays the colour itself. The key hangs in front of the wide side."""
    mat('tag', '#8a8a8a', .22, coat=1.); g = Geo(); w, h = 10.4, 8.8; x0, x1, z0, z1 = -w / 2 + 1.5, w / 2 - .34, -h / 2 + .34, h / 2 - .34
    V = [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2), (x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)]
    V += [(x, .5, z) for x, _, z in V[:4]] + [(x, .3, z) for x, _, z in V[4:]]
    g.add('tag', V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 13, 12), (5, 6, 14, 13), (6, 7, 15, 14), (7, 4, 12, 15), (1, 0, 8, 9), (2, 1, 9, 10), (3, 2, 10, 11), (0, 3, 11, 8), (12, 13, 14, 15)], .12); ob = g.build('tag')[0]
    b = ob.modifiers.new('round', 'BEVEL'); b.width = .6; b.segments = 8; b.limit_method = 'VGROUP'; v = ob.vertex_groups.new(name='corner'); v.add([0, 1, 2, 3, 8, 9, 10, 11], 1., 'ADD'); b.vertex_group = 'corner'; ob.modifiers.move(1, 0)

def case():
    """The steel cabinet: a front plate with the title, the opening below it, a dark back."""
    brushed('steel', '#b9bfbf', .42); mat('back', '#0b2733', .75, vary=.04, bump=.03, scale=5.); g = Geo(); W, H = 10., 10.; rim, head, slope, deep = 1.1, 4.6, .34, 1.8
    outer = [(-W, -H), (W, -H), (W, H), (-W, H)]; front = [(-W + rim, -H + rim), (W - rim, -H + rim), (W - rim, H - head), (-W + rim, H - head)]; back = [(-W + rim + slope, -H + rim + slope), (W - rim - slope, -H + rim + slope), (W - rim - slope, H - head - slope), (-W + rim + slope, H - head - slope)]
    V = [(x, 0, z) for x, z in outer] + [(x, 0, z) for x, z in front] + [(x, deep, z) for x, z in back] + [(x, 1., z) for x, z in outer]; q = lambda a, b: [(a + i, a + (i + 1) % 4, b + (i + 1) % 4, b + i) for i in range(4)]
    g.add('steel', V, q(0, 4) + q(4, 8) + [(b, a, d, c) for a, b, c, d in q(0, 12)], .07); g.box('back', (2 * W, .2, 2 * H), (0, deep + .1, 0), bevel=0)
    for x, z in ((-W + .56, -H + .56), (W - .56, -H + .56), (-W + .66, H - .66), (W - .66, H - .66)): screw(g, x, z, .28, .5 + x * .3 + z * .7)
    g.build('case')

def rail(on):
    """One rail of the cabinet with a strip lamp in its lower edge."""
    def make():
        brushed('steel', '#e6e6e0' if on else '#8b9294', .36); mat('well', '#081820', .5); mat('strip', '#ffb52e' if on else '#0f2a35', .2, coat=1., emit=5. if on else 0., group='all'); g = Geo()
        g.box('steel', (24, .5, 2.7), (0, 0, .35), bevel=.09); g.box('well', (23.9, .4, .6), (0, .06, -1.24), bevel=.05); g.box('strip', (23.3, .3, .32), (0, -.12, -1.25), bevel=.1); g.build('rail'); wall(.45)
    return make

def seal():
    """Red wax with the squares of the game pressed into it."""
    import random
    mat('wax', '#b3201a', .3, vary=.05, bump=.25, scale=3., coat=.5); rnd = random.Random(4); g = Geo(); n = 40; wob = [rnd.uniform(-.09, .12) for _ in range(8)]
    edge = lambda k, i: k * (1 + sum(wob[j] * math.sin((j + 2) * math.tau * i / n + j) for j in range(5)) * .32)
    blob = bpy.data.metaballs.new('wax'); blob.resolution = blob.render_resolution = .05; ob = bpy.data.objects.new('wax', blob); bpy.context.scene.collection.objects.link(ob); blob.materials.append(bpy.data.materials['wax'])
    for i in range(n): a = math.tau * i / n; e = blob.elements.new(); e.co = (math.cos(a) * edge(1.42, i), 0, math.sin(a) * edge(1.42, i)); e.radius = .62
    g.cyl('wax', 1.45, .3, (0, -.02, 0), (math.pi / 2, 0, 0), 48, bevel=.05)
    for x, z in ((-.42, .42), (.42, -.42)): g.box('wax', (.68, .2, .68), (x, -.2, z), bevel=.06)
    for x, z in ((.42, .42), (-.42, -.42)): [g.box('wax', s, (x + dx, -.2, z + dz), bevel=.04) for s, dx, dz in (((.68, .16, .13), 0, .28), ((.68, .16, .13), 0, -.28), ((.13, .16, .68), .28, 0), ((.13, .16, .68), -.28, 0))]
    g.build('seal'); wall(.35)

def clip():
    """The spring clip that holds the paper I have to answer."""
    metals(); g = Geo(); g.box('nickel', (5.6, .5, 1.5), (0, 0, -.2), bevel=.14); g.cyl('nickel', .34, 5.2, (0, -.1, .62), (0, math.pi / 2, 0), 20, bevel=.06); g.box('nickel', (2.2, .24, 1.2), (0, -.1, 1.25), bevel=.1); g.cyl('dark', .3, .3, (0, -.2, 1.35), (math.pi / 2, 0, 0), 24); g.build('clip'); wall(.4)

KEY, HOOK = (44, 112, 0, -4.2), (32, 36, 0, .5)
ALL = {f'key-{k}': (*KEY, a_key(k)) for k in KEYS} | {f'on-{k}': (*HOOK, hook(k)) for k in KEYS} | {
    'cap': (*KEY, cap), 'hook': (*HOOK, hook()), 'tag': (108, 92, 0, 0, tag), 'case': (200, 200, 0, 0, case, dict(k=.62, world=.62, cool=200)), 'rail': (244, 48, 0, -.4, rail(False), dict(k=.36, world=.55, sky='#8ea2ac', cool=140)), 'railon': (244, 48, 0, -.4, rail(True), dict(k=1.25, world=.7, sky='#d8d2c4', cool=120)),
    'seal': (52, 52, .1, -.1, seal), 'clip': (96, 64, .3, -.1, clip)}

if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ALL:
        w, h, cx, cz, make, *lit = ALL[name]; reset(); mat('screw', '#b6c1c4', .28, 1.); mat('hole', '#0c1c23', .7); make(); light(**(lit[0] if lit else {})); camera((cx, -30, cz), (cx, 0, cz), 20, ortho=max(w, h) / 10); render(f'{out}/{name}', w * 4, h * 4, 192, clear=True)
