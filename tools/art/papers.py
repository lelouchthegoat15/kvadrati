"""What is laid over the courtyard: two phones, the sheet on the entrance door, the auction desk under its lamp, small metal.
bash bl.sh papers.py <out folder> [ids...]   then: python papers-finish.py <out folder> <client/src/board/skin>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from objects import brushed
import bmesh

def rrect(w, h, r, n=12):
    """Rounded rectangle, counterclockwise."""
    pts = []
    for cx, cz, a0 in ((w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180)):
        pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cz + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return pts

def front_light(k=1., sky='#5f9fc4'):
    """The street lamp from the upper left, blue dusk from the lower right (the same as in objects.py)."""
    flat_world(sky, .5 * k, 'all'); lamp('AREA', (-7, -8, 9), 1500 * k, '#ffd3a0', 'all', 3.4, (-1, 0, 1)); lamp('AREA', (9, -5, -4), 420 * k, '#7fd0ff', 'all', 3., (1, 0, -1)); lamp('AREA', (0, -16, 14), 900 * k, '#ffeeda', 'all', 9., (0, 0, 0))

# ------------------------------------------------------------------ phones

def phone(path):  # a new one: black glass in a metal frame
    g = Geo(); brushed('frame', '#dfe4e4', .3, .06, bump=.04); mat('glass', '#020507', .06, coat=1.); mat('gap', '#000000', .9)
    g.prism('frame', rrect(7.0, 13.6, 1.12), .95, bevel=.2); g.prism('gap', rrect(6.8, 13.4, 1.02), .1, (0, -.45, 0), bevel=0); g.prism('glass', rrect(6.74, 13.34, .99), .12, (0, -.47, 0), bevel=.05)
    g.box('frame', (.16, .34, 1.5), (3.5, 0, 3.3), bevel=.05); g.box('frame', (.16, .34, .9), (-3.5, 0, 4.0), bevel=.05); g.box('frame', (.16, .34, .9), (-3.5, 0, 2.8), bevel=.05)
    made = g.build('phone'); [setattr(m, 'segments', 6) for ob in made for m in ob.modifiers]; camera((0, -30, .0), (0, 0, .0), 20, ortho=13.76); front_light(1., '#a9b3b6'); render(path, 736, 1376, 160, clear=True)

def phoneold(path):  # the old one from the hall cupboard: white plastic, a slot, a thick forehead
    g = Geo(); mat('shell', '#dfe2dc', .3, coat=.8); brushed('rim', '#c3c9ca', .22, .05, bump=.03); mat('glass', '#04090b', .06, coat=1.); mat('slot', '#15191b', .5); mat('lens', '#0a1420', .05, coat=1.)
    g.prism('rim', rrect(7.0, 13.6, 1.0), .7, (0, .15, 0), bevel=.12); g.prism('shell', rrect(6.78, 13.38, .9), .9, (0, -.02, 0), bevel=.2); g.prism('glass', rrect(6.34, 11.5, .1), .06, (0, -.47, .25), bevel=.02)
    g.prism('slot', rrect(1.25, .15, .07), .05, (0, -.47, 6.38), bevel=.01); g.cyl('slot', .13, .05, (-1.15, -.47, 6.38), (math.pi / 2, 0, 0), 24); g.cyl('lens', .08, .06, (-1.15, -.48, 6.38), (math.pi / 2, 0, 0), 20)
    g.cyl('rim', .52, .04, (0, -.46, -6.1), (math.pi / 2, 0, 0), 40); g.cyl('shell', .46, .06, (0, -.46, -6.1), (math.pi / 2, 0, 0), 40)
    g.box('rim', (.16, .34, .8), (-3.5, 0, 4.2), bevel=.05); g.box('rim', (.16, .34, .8), (-3.5, 0, 3.0), bevel=.05)
    made = g.build('phone'); [setattr(m, 'segments', 6) for ob in made for m in ob.modifiers]; camera((0, -30, .0), (0, 0, .0), 20, ortho=13.76); front_light(.72); render(path, 736, 1376, 160, clear=True)

# ------------------------------------------------------------------ the sheet on the door

def grid(name, material, nx, nz, f):
    """A bent sheet: f(u, v) -> point, u and v from 0 to 1."""
    v = [f(i / nx, j / nz) for j in range(nz + 1) for i in range(nx + 1)]; q = nx + 1
    me = bpy.data.meshes.new(name); me.from_pydata([p[:] for p in v], [], [(j * q + i, j * q + i + 1, (j + 1) * q + i + 1, (j + 1) * q + i) for j in range(nz) for i in range(nx)]); me.materials.append(bpy.data.materials[material]); me.shade_smooth()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def paper_mat(name, color='#fbf9f1'):
    mat(name, color, .82, vary=.02, bump=.22, scale=22.); p = bpy.data.materials[name].node_tree.nodes['Principled BSDF']; p.inputs['Subsurface Weight'].default_value = .12

def shadow_wall(y=.0):
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, y, 0), rotation=(math.pi / 2, 0, 0)); bpy.context.object.is_shadow_catcher = True

W, H, STRIP, N, TORN = 10., 10.4, 2.5, 8, 5   # the sheet without its strips, the strips, how many, the one that is gone
def notice(path):
    rng = random.Random(7); paper_mat('sheet'); s = smooth = lambda x: max(0, min(1, x)) ** 2 * (3 - 2 * max(0, min(1, x)))
    ph = [rng.uniform(0, 6) for _ in range(6)]
    def lift(x, z):  # how far the sheet stands off the door: flat under the tape, loose at the sides and below
        u, t = x / (W / 2), (H / 2 - z) / H   # -1..1, 0 at the top
        return -(.03 + .30 * t * t + 1.5 * s((u - .35) / .65) ** 1.6 * s((t - .45) / .55) ** 1.6 + .34 * s((-u - .55) / .45) * s((t - .5) / .5) + .10 * s((abs(u) - .7) / .3) * s((.25 - t) / .25)
                 + .035 * math.sin(3.1 * u + 2.2 * t * 3 + ph[0]) * t + .03 * math.sin(7 * t + ph[1] + u) * t)
    def sheet(u, v): x = (u - .5) * W; z = -H / 2 + v * H; return Vector((x * (1 - .004 * abs(lift(x, z))), lift(x, z), z))
    grid('sheet', 'sheet', 70, 74, sheet)
    w = W / N
    for i in range(N):
        x0 = -W / 2 + w * i; bend = rng.uniform(.25, 1.0) * (1 if i % 3 else .45); twist = rng.uniform(-.55, .55); side = rng.uniform(-.10, .10); long = STRIP if i != TORN else .32
        def strip(u, v, x0=x0, bend=bend, twist=twist, side=side, long=long, i=i):
            t = 1 - v; x = x0 + .012 + u * (w - .024); root = lift(x, -H / 2); z = -H / 2 - long * t
            if i == TORN: z = -H / 2 - (.12 + .20 * abs(math.sin(u * 9 + 1)) + .1 * u) * t; return Vector((x, root - .05 * t, z))
            c = x0 + w / 2; dx = x - c; a = twist * t ** 1.3; return Vector((c + dx * math.cos(a) + side * t * t, root - bend * .55 * t ** 1.7 + dx * math.sin(a), z + .10 * bend * t * t))
        grid(f'strip{i}', 'sheet', 8, 20, strip)
    shadow_wall(.02); camera((0, -40, -1.05), (0, 0, -1.05), 20, ortho=14.6); front_light(1.12); render(path, 880, 1168, 256, clear=True)

# ------------------------------------------------------------------ the auction desk

def stage(path):  # light on black: the interface adds it to the dark courtyard
    s = bpy.context.scene; g = Geo(); mat('shade', '#2a7a6d', .3, coat=.8); mat('inner', '#f3ead6', .6); mat('cable', '#28343a', .5); mat('bulb', '#ffe0a0', .4, emit=46., group='all'); brushed('ring', '#a9b1b0', .3)
    mat('wood', '#6e5038', .3, vary=.14, bump=.2, scale=7., coat=.4); mat('edge', '#3a2415', .4, vary=.1, bump=.1, scale=7., coat=.3); up = 6.35
    n = bpy.data.materials['wood'].node_tree; q = n.nodes.new('ShaderNodeTexCoord'); m = n.nodes.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = (.35, 6., 6.); n.links.new(q.outputs['Object'], m.inputs[0]); [n.links.new(m.outputs[0], t.inputs['Vector']) for t in n.nodes if t.type == 'TEX_NOISE']
    g.box('wood', (17.2, 4.4, .30), (0, .3, 0), bevel=.05); g.box('edge', (16.8, .3, 1.6), (0, -1.7, -.9), bevel=.03)
    g.cyl('cable', .04, 6, (0, .2, up + 4.1), seg=10); g.cyl('ring', .2, .34, (0, .2, up + 1.18), seg=28, bevel=.03); g.cyl('shade', 1.7, 1.0, (0, .2, up + .5), seg=72, r2=.22); g.cyl('inner', 1.66, .96, (0, .2, up + .46), seg=72, r2=.2); g.ball('bulb', .40, (0, .2, up - .04), seg=32)
    made = g.build('stage'); [setattr(ob, 'visible_shadow', False) for ob in made if 'bulb' in ob.name]
    for ob in made:  # the shade is hollow
        if ob.name.startswith(('stage-shade', 'stage-inner')): bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 8 and f.normal.z < -.5], context='FACES'); bm.to_mesh(ob.data); bm.free()
    bpy.ops.mesh.primitive_torus_add(location=(0, .2, up), major_radius=1.7, minor_radius=.05, major_segments=72); bpy.context.object.data.materials.append(bpy.data.materials['shade'])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, .5, 3.9), scale=(30, 9, 9)); air = bpy.context.object; v = bpy.data.materials.new('air'); v.use_nodes = True; nt = v.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); p = nt.nodes.new('ShaderNodeVolumeScatter'); p.inputs['Density'].default_value = .012; p.inputs['Anisotropy'].default_value = .1; p.inputs['Color'].default_value = lin('#fff3e0'); nt.links.new(p.outputs[0], o.inputs['Volume']); air.data.materials.append(v)
    flat_world('#1d4a63', .01, 'all'); sp = lamp('SPOT', (0, .2, up + .55), 21000, '#ffd596', 'all', .3, (0, .2, 0), spot=84); sp.data.spot_blend = .22; lamp('AREA', (-6, -9, 12), 260, '#ffd3a0', 'all', 2., (0, 0, up)); lamp('AREA', (9, -9, 5), 90, '#4aa8e0', 'all', 3., (0, 0, up)); s.cycles.volume_bounces = 1; s.cycles.max_bounces = 8
    camera((0, -40, 3.1 + 6.6), (0, 0, 3.1), 20, ortho=18.2); render(path, 1400, 760, 512)

def gavelparts(g):
    mat('walnut', '#6a4229', .26, vary=.1, bump=.12, scale=9., coat=.8); brushed('band', '#d8b25a', .28, .05, bump=.02); ry = (0, math.pi / 2, 0)
    g.cyl('walnut', .62, 1.5, (0, 0, 0), ry, 44, bevel=.06); [g.cyl('walnut', .72, .34, (s * .92, 0, 0), ry, 44, bevel=.09) for s in (-1, 1)]; [g.cyl('band', .645, .12, (s * .5, 0, 0), ry, 44, bevel=.02) for s in (-1, 1)]

def gavel(path):  # seen from the front: the head over its block, the handle goes back to the right
    g = Geo(); g.push((-1.6, 0, 0), (0, math.radians(90), 0)); gavelparts(g); g.pop(); ry = (0, math.pi / 2, 0)
    g.cyl('walnut', .15, 4.6, (1.3, 0, 0), ry, 24, r2=.2, bevel=.02); g.cyl('walnut', .25, .5, (3.6, 0, 0), ry, 24, r2=.2, bevel=.06); g.cyl('band', .19, .1, (-.95, 0, 0), ry, 24)
    g.build('gavel'); camera((0, -30, 5), (.55, 0, 0), 20, ortho=6.6); front_light(1., '#b98a5e'); render(path, 760, 420, 160, clear=True)
def block(path):
    g = Geo(); mat('walnut', '#6a4229', .26, vary=.1, bump=.12, scale=9., coat=.8); g.cyl('walnut', 1.5, .42, (0, 0, .21), seg=64, bevel=.09); g.cyl('walnut', 1.2, .16, (0, 0, .48), seg=64, bevel=.05)
    g.build('block'); camera((0, -30, 5), (0, 0, .25), 20, ortho=3.6); front_light(1., '#b98a5e'); render(path, 420, 160, 128, clear=True)

# ------------------------------------------------------------------ small metal

def fastener(path):  # the two-pronged strip that holds a sheet in its folder
    g = Geo(); brushed('tin', '#cfd3cf', .3, .12); mat('hole', '#1a1d1c', .8); g.prism('tin', rrect(.62, 7.6, .28), .10, (0, 0, 0), bevel=.04)
    for s in (-1, 1): g.prism('tin', rrect(.40, 2.9, .19), .07, (0, -.11, s * 1.5), bevel=.03); g.cyl('tin', .34, .12, (0, -.09, s * 3.0), (math.pi / 2, 0, 0), 32, bevel=.04); g.cyl('hole', .10, .14, (0, -.10, s * 3.0), (math.pi / 2, 0, 0), 20)
    for s in (-1, 1): g.box('tin', (.62, .12, .34), (0, -.17, s * .55), bevel=.05)
    g.build('fastener'); shadow_wall(.06); camera((0, -30, 0), (0, 0, 0), 20, ortho=8.4); front_light(.9, '#a9b3b6'); render(path, 128, 896, 160, clear=True)

ALL = dict(phone=phone, phoneold=phoneold, notice=notice, stage=stage, gavel=gavel, block=block, fastener=fastener)
if __name__ == '__main__':
    out, *ids = sys.argv[sys.argv.index('--') + 1:]; os.makedirs(out, exist_ok=True)
    for name in ids or ALL: reset(); ALL[name](f'{out}/{name}')
