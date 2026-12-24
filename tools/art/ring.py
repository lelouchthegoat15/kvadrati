"""Surfaces of the ring: glaze, sign enamel and steel for the tiles, the kerb, the shutter, the walls of the four corners.
Same street lamp as everywhere: warm from the upper left, blue dusk from the lower right.
blender -b --factory-startup -P ring.py -- <out folder> [ids...]   then: python finish-ring.py <out folder> <client/src/board/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from objects import brushed, screw

# ---- sheets as large as the whole ring: every tile shows its own part, so the light runs over all of them
def evening(k=1.): flat_world('#5f9fc4', .34 * k, 'all'); lamp('AREA', (-5.8, -3.6, 6.0), 620 * k, '#ffc98a', 'all', 1.7, (-3.2, 0, 3.2)); lamp('AREA', (9, -9, -6), 620 * k, '#6fb8e8', 'all', 5., (2, 0, -2)); lamp('AREA', (-10, -14, 12), 1500 * k, '#ffdcb4', 'all', 5., (0, 0, 0))
def waves(name, scale, strength):
    """Uneven glaze: slow waves that bend the reflections."""
    m = bpy.data.materials[name].node_tree; n, l, p = m.nodes, m.links, m.nodes['Principled BSDF']; co = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 3; b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = .1
    l.new(co.outputs['Object'], t.inputs['Vector']); l.new(t.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal']); l.new(b.outputs[0], p.inputs['Coat Normal'])
def glaze(g): mat('glaze', '#2f4d58', .34, vary=.2, scale=22., coat=1.); waves('glaze', 2.2, .3); g.box('glaze', (12, .4, 12), (0, .2, 0), bevel=0); evening()
def sign(g): mat('sign', '#15508c', .3, vary=.08, scale=18., coat=1.); waves('sign', 1.4, .12); g.box('sign', (12, .4, 12), (0, .2, 0), bevel=0); evening()
def steel(g): brushed('steel', '#a9b1b1', .42, .12); g.box('steel', (12, .4, 12), (0, .2, 0), bevel=0); evening(.8)

def street(k=1.): flat_world('#5f9fc4', .42, 'all'); lamp('AREA', (-7, -8, 9), 1500 * k, '#ffd3a0', 'all', 3.4, (-1, 0, 1)); lamp('AREA', (9, -5, -4), 420, '#7fd0ff', 'all', 3., (1, 0, -1))
def kerb(g):  # stone frame, open in the middle
    mat('stone', '#a7aca2', .7, vary=.1, bump=.3, scale=7.); w = .8
    for k in range(4): g.push((0, 0, 0), (0, k * math.pi / 2, 0)); g.prism('stone', [(-5 + w, 5 - w), (5 - w, 5 - w), (5, 5), (-5, 5)], 1.1, (0, .5, 0), bevel=.17); g.pop()
    street(1.1)
def shutter(g):  # roller shutter: slats and the bar at the bottom
    mat('slat', '#8d9a9c', .42, .55, vary=.06, bump=.05); mat('gap', '#0b151a', .9); g.box('gap', (10, .2, 10), (0, .5, 0), bevel=0); n = 8; h = 10 / n
    for i in range(n): g.box('slat', (10, .5, h * .9), (0, .1, 5 - h * (i + .5)), (.22, 0, 0), .13)
    street(1.1)
def rivet(g): brushed('steel', '#b9bfbf', .38); mat('screw', '#c6d1d4', .28, 1.); mat('hole', '#0c1c23', .7); screw(g, 0, 0, 3.6, .7); street(1.2)

# ---- the walls behind the corner pictures, each with its own light. at() = place on the tile, 0..1 from the top left; the pictures stand there in board.css
at = lambda x, y: ((x - .5) * 10, (.5 - y) * 10)
def start(g):  # plaster by the entrance; the picture is a backlit sign
    mat('wall', '#4d6a66', .85, vary=.12, bump=.45, scale=11.); g.box('wall', (12, .4, 12), (0, .2, 0), bevel=0); mat('tube', '#2bf09a', .3, emit=30., group='all')
    g.prism('tube', [at(.5 + (x / 512 - .5) * .58, .34 + (y / 512 - .5) * .58) for x, y in ((34, 194), (272, 194), (272, 80), (486, 264), (272, 446), (272, 348), (34, 348))], .06, (0, -.42, 0), bevel=.01)
    flat_world('#4f8fb5', .2, 'all'); lamp('AREA', (-7.5, -5, 7.5), 1150, '#ffc58a', 'all', 1.2, (-2.5, 0, 1.5)); lamp('AREA', (3, -7, -6), 200, '#3fe0a0', 'all', 3., (0, 0, -2))
def shaft(g):  # raw concrete, rails, cables, cold light from the cabin
    mat('raw', '#66757c', .9, vary=.2, bump=.6, scale=9.); mat('rail', '#8b9ba1', .3, .9); mat('dark', '#0d181d', .8); mat('box', '#c9f0ff', .4, emit=11., group='all'); g.box('raw', (12, .4, 12), (0, 1.8, 0), bevel=0); cx, cz = at(.27, .635)
    for s in (-1, 1): g.box('rail', (.2, .3, 12), (cx + s * 2.55, .9, 0), bevel=.04); g.box('rail', (.44, .1, 12), (cx + s * 2.55, 1.1, 0), bevel=.02)
    for z in (-4.2, -1.2, 1.8, 4.8): g.box('raw', (12, .5, .34), (0, 1.5, z), bevel=.03)
    g.box('raw', (.5, 1.4, 12), (cx + 3.1, 1.1, 0), bevel=.05); g.box('box', (3.6, .1, 4.2), (cx, .7, cz), bevel=0); [g.rod('dark', (cx + x, .5, 0), (cx + x, .5, 7), .06) for x in (-.5, -.2, .2, .5)]
    flat_world('#4f8fb5', .16, 'all'); lamp('AREA', (cx, -4, 7), 260, '#bfe9ff', 'all', 1.6, (cx, 0, 2)); lamp('AREA', (-8, -7, 8), 460, '#ffc58a', 'all', 2., (0, 0, 0))
def stairs(g):  # seen from above: a landing for the name, then worn concrete steps going down to the right
    mat('step', '#a9b0aa', .8, vary=.12, bump=.35, scale=9.); mat('edge', '#7f8c8d', .4, .8); n = 5; w = 1.12; x0 = -.6
    g.box('step', (10, 3, 6), (x0 - 5, 1.5, 0), bevel=.05); g.box('edge', (.12, .06, 6), (x0 - .2, 0, 0), bevel=.02)
    for i in range(n): x = x0 + w * (i + .5); g.box('step', (w, 3, 6), (x, 2. + i * .5, 0), bevel=.05); g.box('edge', (.12, .06, 6), (x + w / 2 - .2, .5 + i * .5, 0), bevel=.02)
    flat_world('#5f9fc4', .8, 'all'); lamp('AREA', (-13, -10.5, 5), 4200, '#ffd3a0', 'all', 2.2, (0, 0, 0)); lamp('AREA', (-4, -12, 6), 700, '#ffdcb4', 'all', 5., (0, 0, 0))
def holiday(g):  # broad daylight: a plastered terrace in the sun with the shadow of a palm
    mat('plaster', '#f3cf95', .9, vary=.05, bump=.35, scale=9.); mat('floor', '#fff0d2', .85, vary=.05, bump=.25, scale=8.); g.box('plaster', (14, .4, 14), (0, .2, 0), bevel=0); fz = at(0, .6)[1]; g.box('floor', (14, 3, 6), (0, -1.0, fz - 3), bevel=.05); mat('leaf', '#2c6a45', .8); d = Vector((.55, .62, -.56)).normalized()
    def frond(x, z, turn, size, bow):
        for i in range(21):
            t = i / 20; a0 = turn - bow * t; p = (x + size * t * math.cos(turn - bow * t * .5), z + size * t * math.sin(turn - bow * t * .5)); L = size * .5 * math.sin(math.pi * min(1, .14 + t * .86)) ** .7
            for s in (-1, 1):
                a = a0 + s * (1.05 - .5 * t); e = (p[0] + L * math.cos(a), p[1] + L * math.sin(a)); q = (-math.sin(a) * L * .055, math.cos(a) * L * .055); m = ((p[0] + e[0]) / 2, (p[1] + e[1]) / 2)
                g.add('leaf', [Vector((u, 0, w)) - d * 7 for u, w in (p, (m[0] + q[0], m[1] + q[1]), e, (m[0] - q[0], m[1] - q[1]))], [(0, 1, 2, 3)])
    [frond(-5.4, 5.6, a, k, b) for a, k, b in ((-.12, 8.4, .5), (-.62, 7.2, .3), (-1.12, 5.6, .1), (.1, 6., .8))]
    for ob in g.build('palm'):
        if 'leaf' in ob.name: ob.visible_camera = False
    flat_world('#9fd0ee', .85, 'all'); s = lamp('SUN', (0, 0, 9), 4.4, '#ffdf9f', 'all', math.radians(2.2)); s.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
def goto(g):  # steel lift doors under a red lamp
    brushed('steel', '#aab3b4', .36, .14); mat('seam', '#0b151a', .9); g.box('seam', (12, .3, 12), (0, .4, 0), bevel=0)
    for s in (-1, 1): g.box('steel', (5.94, .4, 12), (s * 3.0, .1, 0), bevel=.05)
    flat_world('#5f9fc4', .2, 'all'); lamp('AREA', (0, -5.4, 5.6), 900, '#ff2f14', 'all', 3., (0, 0, 1.4)); lamp('AREA', (-8, -9, 1), 420, '#ffd0a0', 'all', 3., (-1, 0, -3)); lamp('AREA', (9, -5, -4), 300, '#7fd0ff', 'all', 3., (1, 0, -1))

SIZE = dict(glaze=(1000, 1000), sign=(1000, 1000), steel=(1000, 1000), kerb=(900, 900), stairs=(720, 216), rivet=(200, 200))
ALL = dict(glaze=glaze, sign=sign, steel=steel, kerb=kerb, shutter=shutter, rivet=rivet, start=start, shaft=shaft, stairs=stairs, holiday=holiday, goto=goto)
if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ALL:
        reset(); g = Geo(); ALL[name](g); g.build(name); camera((0, -30, 0), (0, 0, 0), 20, ortho=10); w, h = SIZE.get(name, (480, 480)); render(f'{out}/{name}', w, h, 200, clear=name in ('kerb', 'rivet'))
