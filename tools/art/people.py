"""Parts of the doorbell board and the amplifier, seen straight from the front under the same street lamp.
bash art/bl.sh people.py <out folder> [ids...]   then: python finish-people.py <out folder> <client/src/lobby/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from objects import brushed, screw

def turned(name, color, rough=.3, aniso=.75):
    """Metal from the lathe: the light stands on it like the hands of a clock."""
    mat(name, color, rough, 1.); nt = bpy.data.materials[name].node_tree; n, l = nt.nodes, nt.links; p = n['Principled BSDF']; t = n.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Y'; l.new(t.outputs[0], p.inputs['Tangent']); p.inputs['Anisotropic'].default_value = aniso
    co = n.new('ShaderNodeTexCoord'); w = n.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.rings_direction = 'Y'; w.inputs['Scale'].default_value = 5.5; w.inputs['Distortion'].default_value = .6; w.inputs['Detail'].default_value = 4; l.new(co.outputs['Object'], w.inputs['Vector']); b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .05; b.inputs['Distance'].default_value = .02; l.new(w.outputs[1], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])

def lathe(g, m, profile, seg=128):
    """Turns (radius, y) points around the axis towards the viewer."""
    v = [(r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg)) for r, y in profile for i in range(seg)]
    g.add(m, v, [(k * seg + i, k * seg + (i + 1) % seg, (k + 1) * seg + (i + 1) % seg, (k + 1) * seg + i) for k in range(len(profile) - 1) for i in range(seg)], 0., True)

def ring(g):  # the steel collar a bell button sits in, with the dark gap where its lamp shines out
    turned('collar', '#c3c8c7'); mat('well', '#04090c', .5); lathe(g, 'collar', [(4.8, 1.), (4.8, .12), (4.68, -.08), (4.5, -.16), (4.12, -.16), (3.98, -.08), (3.9, .1), (3.86, .9)]); lathe(g, 'well', [(3.9, .7), (.01, .7)])
def cap(g):  # a bell nobody has: the steel blank
    ring(g); turned('blank', '#b4bab9', .34); lathe(g, 'blank', [(3.42, .7), (3.42, -.18), (3.3, -.38), (3.08, -.46), (2.5, -.46), (2.3, -.36), (.01, -.16)])
def shade(g): mat('ball', '#ffffff', 1.); bpy.data.materials['ball'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; g.ball('ball', 4.75, (0, 0, 0), seg=96)
def shine(g): mat('ball', '#000000', .3, coat=1.); bpy.data.materials['ball'].node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .09; g.ball('ball', 4.75, (0, 0, 0), seg=96)
def fader(g):  # the cap of a slider: ribbed aluminium with a white line
    brushed('alu', '#d9dbd8', .3, .08); mat('line', '#fff3cf', .5); mat('gap', '#10181c', .6); g.box('alu', (5.2, 1.5, 9.3), (0, 0, 0), bevel=.55)
    for s in (-1, 1): [g.box('gap', (3.9, .2, .16), (0, -.72, s * (1.25 + .8 * k)), bevel=.02) for k in range(3)]
    g.box('gap', (4.5, .2, .8), (0, -.70, 0), bevel=.03); g.box('line', (4.3, .2, .42), (0, -.74, 0), bevel=.03)
def lens(g):  # the camera above the bells
    turned('collar', '#8f9a9c', .36); mat('glass', '#03080b', .06, coat=1.); mat('iris', '#0d2430', .25, .6); lathe(g, 'collar', [(4.8, 1.), (4.8, .1), (4.62, -.1), (3.9, -.1), (3.7, .15)]); g.ball('glass', 3.75, (0, 1.2, 0), (1, .62, 1), 64)

ALL = dict(ring=ring, cap=cap, shade=shade, shine=shine, fader=fader, lens=lens)
if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ALL:
        reset(); g = Geo(); ALL[name](g); made = g.build(name); [setattr(m, 'segments', 6) for ob in made for m in ob.modifiers if m.width > .15]; camera((0, -30, 0), (0, 0, 0), 20, ortho=10)
        flat_world('#a9b3b6' if name in ('ring', 'cap', 'fader', 'lens') else '#5f9fc4', .5, 'all'); lamp('AREA', (-7, -8, 9), 1500, '#ffd3a0', 'all', 5.2 if name == 'shine' else 3.4, (-1, 0, 1)); lamp('AREA', (9, -5, -4), 420, '#7fd0ff', 'all', 3., (1, 0, -1))
        if name != 'shine': lamp('AREA', (0, -16, 14), 900, '#ffeeda', 'all', 9., (0, 0, 0))
        render(f'{out}/{name}', 640, 640, 192, clear=True)
