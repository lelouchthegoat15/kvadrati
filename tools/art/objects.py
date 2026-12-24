"""Interface objects seen straight from the front, lit by the same street lamp. Stretched in CSS with border-image.
blender -b --factory-startup -P objects.py -- <out folder> [ids...]   then: python finish-objects.py <out folder> <client/src/ui/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def brushed(name, color, rough=.34, streak=.16, metal=1., bump=.12):
    """Metal brushed sideways, with a few finger marks."""
    mat(name, color, rough, metal); nt = bpy.data.materials[name].node_tree; n, l = nt.nodes, nt.links; p = n['Principled BSDF']; co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, 1, 90); l.new(co.outputs['Object'], mp.inputs[0])
    a = n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 3; a.inputs['Detail'].default_value = 8; l.new(mp.outputs[0], a.inputs['Vector']); r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = rough - streak; r.inputs['To Max'].default_value = rough + streak; l.new(a.outputs[0], r.inputs[0])
    b = n.new('ShaderNodeTexNoise'); b.inputs['Scale'].default_value = .5; b.inputs['Detail'].default_value = 6; l.new(co.outputs['Object'], b.inputs['Vector']); m = n.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; l.new(b.outputs[0], m.inputs[0]); m.inputs[1].default_value = .28; m.inputs[2].default_value = -.14; s = n.new('ShaderNodeMath'); l.new(r.outputs[0], s.inputs[0]); l.new(m.outputs[0], s.inputs[1]); l.new(s.outputs[0], p.inputs['Roughness'])
    q = n.new('ShaderNodeBump'); q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .01; l.new(a.outputs[0], q.inputs['Height']); l.new(q.outputs[0], p.inputs['Normal'])

def screw(g, x, z, r=.17, turn=.6):
    g.cyl('hole', r * 1.22, .1, (x, .0, z), (math.pi / 2, 0, 0), 28); g.cyl('screw', r, .12, (x, -.06, z), (math.pi / 2, 0, 0), 28, r2=r * .86, bevel=.02); g.box('hole', (r * 1.4, .04, r * .26), (x, -.115, z), (0, turn, 0), .006); g.box('hole', (r * .26, .04, r * 1.4), (x, -.115, z), (0, turn, 0), .006)

def plate(g, face, w, h, t=.5, r=.1, screws=True, rim=None):
    g.box(face, (w, t, h), (0, t / 2, 0), bevel=r)
    if rim: g.box(rim, (w + .14, t, h + .14), (0, t / 2 + .1, 0), bevel=r)
    if screws: [screw(g, sx * (w / 2 - .46), sz * (h / 2 - .46), turn=.5 + sx * .4 + sz * .9) for sx in (-1, 1) for sz in (-1, 1)]

def steel(g): brushed('steel', '#b9bfbf', .38); plate(g, 'steel', 9.6, 9.6)
def enamel(g): mat('enamel', '#1a4a5b', .3, vary=.05, bump=.05, scale=5., coat=.7); mat('rim', '#0b2530', .4, .3); plate(g, 'enamel', 9.6, 9.6, screws=False)
def enamelscrews(g): mat('enamel', '#1a4a5b', .3, vary=.05, bump=.05, scale=5., coat=.7); plate(g, 'enamel', 9.6, 9.6)
def night(g): mat('night', '#10323e', .42, vary=.05, bump=.05, scale=5., coat=.45); plate(g, 'night', 9.6, 9.6, screws=False)  # the calm one, for big panels
def door(g):  # one letterbox: a green enamel door in its frame, slot on top, lock on the right
    mat('frame', '#0c2731', .5, .2); mat('door', '#2a6f66', .32, vary=.06, bump=.06, scale=4., coat=.6); g.box('frame', (9.6, .4, 9.6), (0, .3, 0), bevel=.06); g.box('door', (9.2, .4, 9.2), (0, .05, 0), bevel=.12)
def key(g):
    brushed('keytop', '#d3d6d4', .34, .1); mat('well', '#0a1a21', .6); g.box('well', (9.4, .3, 9.4), (0, .5, 0), bevel=.9); g.box('keytop', (8.3, 1.5, 8.3), (0, -.1, .1), bevel=1.05); g.box('keytop', (6.9, .3, 6.9), (0, -.8, .1), bevel=.3)
def button(color, emit):  # acrylic with a lamp behind it, on or off
    def make(g): mat('well', '#0a1a21', .6); g.box('well', (9.6, .5, 9.6), (0, .7, 0), bevel=.6); mat('cap', color, .24, coat=1., emit=emit, group='all'); g.box('cap', (9.0, 1.7, 9.0), (0, -.05, .06), bevel=.6)
    return make
def glass(g):  # a dark display window
    mat('bezel', '#0a1a21', .35, .5); mat('pane', '#050f14', .08, coat=1.); g.box('bezel', (9.6, .6, 9.6), (0, .3, 0), bevel=.3); g.box('pane', (8.9, .3, 8.9), (0, .16, 0), bevel=.1)
def paper(g):  # an official sheet that has been folded once
    mat('paper', '#f3efe2', .85, vary=.03, bump=.18, scale=26.); g.box('paper', (9.6, .05, 9.6), (0, 0, 0), bevel=.01)

ALL = dict(steel=steel, enamel=enamel, enamelscrews=enamelscrews, night=night, door=door, key=key, glass=glass, paper=paper, on=button('#ff8f10', .5), off=button('#1f5568', 0.), red=button('#e2401f', .22), green=button('#1fae78', .3))
if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ALL:
        reset(); mat('screw', '#b6c1c4', .28, 1.); mat('hole', '#0c1c23', .7); g = Geo(); ALL[name](g); made = g.build(name); [setattr(m, 'segments', 7) for ob in made for m in ob.modifiers if m.width > .15]; camera((0, -30, 0), (0, 0, 0), 20, ortho=10)
        flat_world('#a9b3b6' if name in ('steel', 'key') else '#5f9fc4', .5, 'all'); lamp('AREA', (-7, -8, 9), 1500, '#ffd3a0', 'all', 3.4, (-1, 0, 1)); lamp('AREA', (9, -5, -4), 420, '#7fd0ff', 'all', 3., (1, 0, -1)); lamp('AREA', (0, -16, 14), 900, '#ffeeda', 'all', 9., (0, 0, 0))
        render(f'{out}/{name}', 768, 768, 128, clear=True)
