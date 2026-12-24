"""The piece of facade behind the join form: twelve flats, one per player colour, as one dusk pass and twelve light passes.
KV_JOIN=<folder of join-rooms.py> bash art/bl.sh join.py <out folder> <wide|tall> <width> <samples> [colours...]   then: python finish-join.py"""
import sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import block
from block import Block, BAY, FL

out, shape, width, samples, *colors = sys.argv[sys.argv.index('--') + 1:]; ROOMS = os.environ['KV_JOIN']; os.makedirs(out, exist_ok=True)
COLS, ROWS = (3, 4) if shape == 'tall' else (4, 3); TOP, FOOT = (1.32, 4.6) if shape == 'tall' else (1.5, 3.1); names = list(PLAYERS); rng = random.Random(7)
s = reset(); g = Geo(); block.materials(rng)
for n in names: mat('home-' + n, '#101010', .22, coat=.6, emit=dict(red=1.7, orange=1.35, yellow=1.8, green=2.1, sky=1.35, blue=2., brown=2., white=1.2).get(n, 1.6), group='p-' + n, image=f'{ROOMS}/room-{n}.png')
for i in range(6): bpy.data.materials[f'cloth{i}'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = lin('#d9ddd6'); bpy.data.materials[f'cloth{i}'].node_tree.nodes['Hue/Saturation/Value'].inputs['Color'].default_value = lin(['#d9ddd6', '#c9b48a', '#8fa9ae'][i % 3])

class Home(Block):
    """One flat each, by hand: every function returns the edge the player looks over, as (x, y, z)."""
    def lit(self, w, h, at, rot=(0, 0, 0), uv=(0, 0, 1, 1)): self.g.pane('home-' + self.owner, w, h, at, rot, uv)
    def window(self, m, f='frame', sill='trim', w=2.3, h=1.72, z=.92):
        self.wall(BAY, FL, w, h, z, m); self.lit(w, h, (0, .24, z + h / 2)); self.frame(w, h, (0, .15, z + h / 2), f, 2, h * .2, .08); self.g.box(sill, (w + .36, .44, .09), (0, -.13, z - .045), bevel=.02); return 0, -.34, z
    def glazed(self, m, clad, f='frame', d=1.0, ph=.98, ribs=True, w=BAY - .22):
        g = self.g; top = FL - .3; gh = top - ph; g.box(m, (BAY - .03, .3, FL - .03), (0, .15, FL / 2), bevel=.012); g.box('slab', (w + .1, d + .06, .16), (0, -d / 2, .02), bevel=.02); g.box('slab', (w + .22, d + .2, .11), (0, -d / 2 - .02, FL - .2), (.02, 0, 0), .02); g.box(clad, (w, .08, ph), (0, -d + .04, ph / 2 + .05), bevel=.012)
        if ribs: n = int(w / .15); [g.box(clad, (.065, .05, ph - .08), (-w / 2 + .09 + k * (w - .18) / (n - 1), -d - .012, ph / 2 + .05), bevel=.012) for k in range(n)]
        for q in (-1, 1): g.box(clad, (.08, d, ph), (q * (w / 2 - .04), -d / 2, ph / 2 + .05), bevel=.012); self.lit(d - .16, gh, (q * (w / 2 - .06), -d / 2, ph + gh / 2), (0, 0, q * math.pi / 2), (.0, 0, .3, 1)); self.frame(d - .1, gh, (q * (w / 2 - .03), -d / 2, ph + gh / 2), f, 1, None, .08, q * math.pi / 2)
        self.lit(w - .16, gh, (0, -d + .1, ph + gh / 2)); self.frame(w - .1, gh, (0, -d + .03, ph + gh / 2), f, 3, gh * .24, .085); g.box('trim' if f == 'frame' else f, (w + .1, .2, .07), (0, -d - .02, ph + .02), bevel=.015); return 0, -d - .1, ph + .05
    def open(self, m, clad, d=1.25, ph=.98, wash=None, plants=()):
        g = self.g; self.wall(BAY, FL, 2.72, 2.36, .1, m); self.lit(2.72, 2.36, (0, .26, 1.28)); self.frame(2.72, 2.36, (0, .16, 1.28), 'frame', 2, .52, .08); w = BAY - .3; g.box('slab', (w + .1, d, .16), (0, -d / 2, .0), bevel=.02)
        g.box(clad, (w, .08, ph), (0, -d + .05, ph / 2 + .06), bevel=.02); [g.box(clad, (.08, d - .1, ph), (q * w / 2, -d / 2, ph / 2 + .06), bevel=.02) for q in (-1, 1)]; g.box('trim', (w + .16, .18, .08), (0, -d + .05, ph + .08), bevel=.02); [g.box('trim', (.18, d, .08), (q * w / 2, -d / 2, ph + .08), bevel=.02) for q in (-1, 1)]
        if wash: x0, x1 = wash; self.laundry(x0, x1, -d - .16, 2.42); [g.rod('metal', (x, 0, 2.42), (x, -d - .2, 2.42), .02) for x in (x0 - .04, x1 + .04)]
        [self.plant((x, -d + .28, ph - .12), k) for x, k in plants]; return 0, -d - .06, ph + .12

b = Home(g, rng); edge = {}
FLATS = dict(red=lambda: b.window('panel'), orange=lambda: b.glazed('panel', 'clad-teal'), yellow=lambda: b.window('panel', 'frame-old'), lime=lambda: b.open('panel', 'clad-cream', wash=(-1.42, -.7)),
             green=lambda: b.glazed('panel', 'clad-white', 'frame-dark', ribs=False), aqua=lambda: b.window('panel2'), sky=lambda: b.open('panel', 'clad-mustard', plants=((-1.2, 1.1), (1.15, .9))), blue=lambda: b.glazed('panel', 'clad-wood', d=1.1),
             violet=lambda: b.open('panel', 'clad-blue', wash=(.72, 1.42)), pink=lambda: b.window('panel', 'frame'), brown=lambda: b.glazed('panel2', 'clad-green', 'frame-old'), white=lambda: b.window('panel', 'frame-dark'))
X0 = -COLS * BAY / 2; cell = lambda i: (X0 + (i % COLS + .5) * BAY, (ROWS - 1 - i // COLS) * FL)
for i, n in enumerate(names): x, z = cell(i); b.owner = n; g.push((x, 0, z)); e = FLATS[n](); g.pop(); edge[n] = (x + e[0], e[1], z + e[2])
for n, (x, y, z) in edge.items(): o = lamp('POINT', (x, y - .75, z + .85), 34, PLAYERS[n], 'p-' + n, .35); o.visible_camera = o.visible_glossy = False  # what falls out of the window onto the wall around it
W, H = COLS * BAY, ROWS * FL
# the things people have screwed onto their wall over the years
def at(n, f): x, z = cell(names.index(n)); g.push((x, 0, z)); f(); g.pop()
at('yellow', lambda: b.ac(1.02, .02)); at('aqua', lambda: b.ac(-1.0, .02)); at('red', lambda: b.dish((-1.36, -.42, 2.44), .36, .5)); at('yellow', lambda: [b.plant((x, -.16, .9), .8) for x in (-.92, .88)]); at('pink', lambda: [b.plant((x, -.16, .9), .85) for x in (-.9, -.5, .92)]); at('white', lambda: b.dish((1.42, -.42, 1.3), .34, -.2)); at('red', lambda: b.plant((.95, -.16, .9), .8))
# parapet with its antennas, and the ground floor the door panel hangs on
g.box('panel', (W - .02, .4, TOP - .1), (0, .2, H + TOP / 2 - .02), bevel=.02); g.box('trim', (W + .34, .75, .18), (0, .05, H + TOP - .1), bevel=.03); g.box('trim', (W + .1, .3, .1), (0, -.04, H + .02), bevel=.02)
for x, h in ((W * .5 - .9, .92), (-W * .5 + .55, .6)): g.rod('metal', (x, .5, H + TOP - .1), (x, .5, H + TOP + h), .035); [g.rod('metal', (x - w, .5, H + TOP + h - .06 - .17 * k), (x + w, .5, H + TOP + h - .06 - .17 * k), .02) for k, w in enumerate((.5, .4, .3))]
b.dish((W * .5 - 2.2, .1, H + TOP + .34), .4, .4)
for i in range(COLS): g.box('panel2', (BAY - .02, .36, FOOT), (X0 + (i + .5) * BAY, .18, -FOOT / 2 - .02), bevel=.012)
g.box('trim', (W + .06, .5, .16), (0, .0, -.06), bevel=.03); g.wire('dark', (X0 - .1, -.06, H + .35), (X0 + BAY * 1.02, -.05, H - .1), .12, .018, 12); g.wire('dark', (X0 + BAY * 1.02, -.05, H - .1), (X0 + BAY * 1.02, -.05, -FOOT), 0, .018, 2); g.wire('dark', (X0 + W + .1, -.06, H - FL + .1), (X0 + BAY * (COLS - 1), -.06, H - FL + .06), .1, .018, 8)
mat('void', '#040709', 1); g.box('void', (W - .06, .04, H + FOOT - .1), (0, .46, (H - FOOT) / 2))  # nothing shines through the joints
g.build('facade')

flat_world('#4c86a8', .2, 'dusk'); lamp('AREA', (-9.5, -8.5, H + 3), 1080, '#ffb769', 'dusk', 2.2, (-1.5, 0, H * .6)); lamp('AREA', (14, -9, -1), 420, '#6fbcf5', 'dusk', 8, (2, 0, H * .3))
M = .24; x0, x1 = -W / 2 - M, W / 2 + M; z0, z1 = -FOOT + .06, H + TOP + 1.0; D = 40; mid = H * .52
fw, fh = x1 - x0, z1 - z0; cam = camera((0, -D, mid), (0, 0, mid), 2 * math.degrees(math.atan(fw / 2 / D)), shift=(0, ((z0 + z1) / 2 - mid) / fw)); cam.data.sensor_fit = 'HORIZONTAL'; w_px = int(width); h_px = round(w_px * fh / fw); s.render.resolution_x, s.render.resolution_y = w_px, h_px
P = lambda x, y, z: [round(100 * v, 2) for v in project((x, y, z))[:2]]
json.dump(dict(ratio=round(fw / fh, 4), foot=P(0, 0, 0)[1], roof=P(0, 0, H + TOP)[1], floor=P(0, 0, H)[1], cells=[P(X0, 0, H), P(X0 + W, 0, 0)], edges={n: P(*edge[n]) for n in names}), open(f'{out}/{shape}.json', 'w'))
if colors == ['measure']: sys.exit()
for n in colors or ['base', *names]: only('dusk' if n == 'base' else 'p-' + n); render(f'{out}/{shape}-{n}', w_px, h_px, int(samples), clear=True)
