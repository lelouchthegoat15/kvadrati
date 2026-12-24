"""The buildings on the board: 1 to 4 floors and the tower, cut out, feet on the bottom edge.
blender -b --factory-startup -P towers.py -- <out folder> [1..5]   then: python finish-board.py <out folder> <client/src/board/skin>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

W, D, F = 3.3, 2.5, 1.02
def paint():
    mat('wall', '#d5dcd6', .7, vary=.05, bump=.08, scale=9.); mat('band', '#8fa09f', .7); mat('trim', '#f4f6f2', .5); mat('dark', '#14303b', .5); mat('metal', '#93a5aa', .35, .8); mat('door', '#7a4a2a', .5)
    mat('lit', '#ff9d1c', .4, emit=1.25, group='all'); mat('lit2', '#ffcf78', .4, emit=1.3, group='all'); mat('beacon', '#ff3a22', .3, emit=9., group='all'); mat('roof', '#3f5a63', .8)
    for m in ('lit', 'lit2'): bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.01, .01, .01, 1)

def storey(g, z, w, d, n, first=False, seed=0):
    """One floor: a slab, a wall, lit windows in deep frames on the front and on the right side."""
    g.box('wall', (w, d, F - .1), (0, 0, z + F / 2 + .03), bevel=.03); g.box('band', (w + .12, d + .12, .12), (0, 0, z + .05), bevel=.03)
    pitch = w / n; ww = pitch * .64; wh = F * .56; zc = z + F * .57
    for i in range(n):
        x = -w / 2 + pitch * (i + .5)
        if first and i == n // 2: g.box('trim', (ww + .16, .16, .92), (x, -d / 2 - .02, z + .48), bevel=.02); g.box('door', (ww * .92, .12, .8), (x, -d / 2 - .08, z + .45), bevel=.015); continue
        g.box('dark', (ww + .14, .1, wh + .14), (x, -d / 2 - .02, zc), bevel=.02); g.box('lit2' if (i * 3 + seed) % 4 == 1 else 'lit', (ww, .06, wh), (x, -d / 2 - .07, zc), bevel=.01); g.box('dark', (.05, .05, wh), (x, -d / 2 - .11, zc), bevel=0)
    m = 2 if d > 1.6 else 1
    for i in range(m):
        y = -d / 2 + d / m * (i + .5); s = d / m * .56; g.box('dark', (.1, s + .14, wh + .14), (w / 2 + .02, y, zc), bevel=.02); g.box('lit', (.06, s, wh), (w / 2 + .07, y, zc), bevel=.01)

def top(g, z, w, d, small=False):
    g.box('trim', (w + .2, d + .2, .16), (0, 0, z + .08), bevel=.03); g.box('roof', (w - .1, d - .1, .1), (0, 0, z + .15), bevel=.01)
    if small: return
    g.box('wall', (.9, .8, .5), (-.55, .3, z + .4), bevel=.03); g.box('trim', (1., .9, .08), (-.55, .3, z + .68), bevel=.02); g.rod('metal', (.9, .2, z + .1), (.9, .2, z + 1.05), .03); [g.rod('metal', (.9 - q, .2, z + h), (.9 + q, .2, z + h), .022) for q, h in ((.3, .95), (.2, .78))]

def block(g, n):
    for f in range(n): storey(g, f * F, W, D, 3, f == 0, f)
    top(g, n * F, W, D)

def tower(g):
    z = 0
    for k, (floors, w, d, n) in enumerate(((3, 3.1, 2.4, 3), (2, 2.2, 1.8, 2), (1, 1.4, 1.2, 1))):
        for f in range(floors): storey(g, z, w, d, n, k == 0 and f == 0, f + k); z += F
        top(g, z, w, d, True); z += .16
    g.box('metal', (.5, .5, .3), (0, 0, z + .15), bevel=.04); g.cyl('metal', .07, 1.1, (0, 0, z + .75), r2=.03); g.ball('beacon', .16, (0, 0, z + 1.36))

if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or '12345':
        reset(); paint(); g = Geo(); tower(g) if name == '5' else block(g, int(name)); g.build(name)
        yaw, pitch = math.radians(24), math.radians(17); c = Vector((0, 0, 3.05)); v = Vector((math.cos(pitch) * math.sin(yaw), -math.cos(pitch) * math.cos(yaw), math.sin(pitch))); camera(c + v * 40, c, 20, ortho=8.6)
        flat_world('#7fa9bf', .55, 'all'); lamp('AREA', (-7, -10, 10), 2300, '#ffdcb4', 'all', 3., (0, 0, 2)); lamp('AREA', (9, -4, 4), 260, '#8fd0f5', 'all', 3., (0, 0, 2)); lamp('AREA', (0, 9, 10), 500, '#9fdcff', 'all', 3., (0, 0, 3))
        render(f'{out}/b{name}', 860, 860, 128, clear=True)
