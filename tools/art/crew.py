"""The players' character: a lacquered ball with an empty screen, its sixteen headpieces and a shoe.
bash art/bl.sh crew.py <out folder> <pixels per final pixel> <samples> [body foot pigeon ...]   then: python finish-crew.py <out folder> <client/src/ui/skin> <proof folder>
The ball has radius 1, sits at the origin and looks along -y into a camera without perspective, so everything drawn at the same scale fits."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

CELL = 448 / 216   # the 224 px cell of the body in ball radii
g = Geo(); rad = math.radians; pi = math.pi

# ------------------------------------------------------------------ soft forms

def put(mats, verts, faces, slots=None, sharp=48):
    """A smooth mesh in one or several materials at the current place of `g`."""
    me = bpy.data.meshes.new(mats[0]); M = g.stack[-1]; me.from_pydata([(M @ Vector([float(c) for c in v]))[:] for v in verts], [], faces); [me.materials.append(bpy.data.materials[m]) for m in mats]
    if slots: me.polygons.foreach_set('material_index', slots)
    me.shade_smooth(); me.set_sharp_from_angle(angle=rad(sharp)); ob = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(ob); return ob
def loft(mats, rings, slot=None, caps=(True, True), closed=False, sharp=48):
    """Skin over closed loops with the same number of points. slot(k, j): which material the face gets."""
    n, m = len(rings[0]), len(rings); v = [p for r in rings for p in r]; f, s = [], []
    for k in range(m if closed else m - 1):
        for j in range(n): f.append((k * n + j, k * n + (j + 1) % n, (k + 1) % m * n + (j + 1) % n, (k + 1) % m * n + j)); s.append(slot(k, j) if slot else 0)
    if not closed:
        first, last = s[0], s[-1]
        if caps[0]: f.append(tuple(range(n))[::-1]); s.append(first)
        if caps[1]: f.append(tuple(range((m - 1) * n, m * n))); s.append(last)
    return put(mats, v, f, s, sharp)
def curve(pts, n):
    """n points on a smooth line through pts, in as many columns as they have."""
    p = np.array(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for t in np.linspace(0, len(p) - 1, n): i = min(int(t), len(p) - 2); u = t - i; a, b, c, d = q[i:i + 4]; out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)
def sweep(mats, pts, n=48, seg=40, axis=(0, 1, 0), power=2., slot=None, closed=False, wave=None):
    """A soft tube through pts = (x, y, z, half width in the plane of the line, half width along `axis`). power above 2 makes it boxy, slot(t) picks the material along the way."""
    c = curve(pts, n) if not closed else np.array(pts, float); B = np.array(axis, float); pos, ra, rb = c[:, :3], c[:, 3], c[:, 4]; tan = (np.roll(pos, -1, 0) - np.roll(pos, 1, 0)) if closed else np.gradient(pos, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    rows = [(pos[i], tan[i], ra[i], rb[i], i / (len(pos) - 1)) for i in range(len(pos))]
    if not closed:   # round ends
        e0, e1 = min(ra[0], rb[0]), min(ra[-1], rb[-1]); phi = [rad(x) for x in (88, 76, 62, 47, 31, 15)]
        rows = [(pos[0] - tan[0] * e0 * math.sin(x), tan[0], ra[0] * math.cos(x), rb[0] * math.cos(x), 0.) for x in phi] + rows + [(pos[-1] + tan[-1] * e1 * math.sin(x), tan[-1], ra[-1] * math.cos(x), rb[-1] * math.cos(x), 1.) for x in phi[::-1]]
    sq = lambda x: math.copysign(abs(x) ** (2 / power), x); rings = []
    for p, t, a, b, u in rows:
        N = np.cross(t, B); ring = []
        for j in range(seg): w = 2 * pi * j / seg; k = 1 + (wave(u, w) if wave else 0); ring.append(p + N * a * k * sq(math.cos(w)) + B * b * k * sq(math.sin(w)))
        rings.append(ring)
    return loft(mats, rings, (lambda k, j: slot(rows[k][4])) if slot else None, closed=closed)
def lathe(mats, profile, n=0, seg=120, k=(1, 1), shape=None, slot=None, sharp=48):
    """Turns (radius, z) points around the z axis; n rounds the profile off. shape(angle from the front, r, z) -> r, z."""
    pr = curve(profile, n) if n else profile; rings = []
    for r, z in pr:
        ring = []
        for j in range(seg): a = 2 * pi * j / seg; q, h = shape(a, r, z) if shape else (r, z); ring.append((q * math.sin(a) * k[0], -q * math.cos(a) * k[1], h))
        rings.append(ring)
    return loft(mats, rings, slot, sharp=sharp)
def pillow(mats, edge, spine, depth, back, n=120, slot=None):
    """A flat soft shape: edge = (x, z) around it, spine = (x, z) along its middle, back(x, z) = how deep it lies."""
    e = np.array(edge, float); e = curve(np.vstack([e[-2:], e, e[:3]]), (len(e) + 4) * 24 + 1)[48:-48]; e = e[np.linspace(0, len(e), n, endpoint=False).astype(int)]; m = curve(spine, 80); near = m[np.argmin(((e[:, None] - m[None]) ** 2).sum(-1), 1)]
    for _ in range(12): near = (np.roll(near, 1, 0) + near + np.roll(near, -1, 0)) / 3
    rings = []
    for s, side in [(.001 + .999 * t, 1) for t in np.linspace(0, 1, 26) ** .8] + [(t, -.35) for t in (.97, .9, .6, .001)]: rings.append([(x, back(x, z) - side * depth * (1 - s ** 4) ** .5, z) for x, z in near + (e - near) * s])
    return loft(mats, rings, slot, sharp=180)
def lacquer(name, color, rough=.3): return mat(name, color, rough, coat=1.)
def cloth(name, color, sheen=.5):
    mat(name, color, .85, bump=.05, scale=70.); p = bpy.data.materials[name].node_tree.nodes['Principled BSDF']; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Sheen Roughness'].default_value = .4; return name
def head(tilt=10, roll=0, yaw=0): g.push(rot=(rad(tilt), rad(roll), 0)); g.push(rot=(0, 0, rad(yaw)))   # tilt: towards the viewer, roll: to the right
def metal(name, color, rough=.24): mat(name, color, rough, .78)
def rubber(name='rubber', color='#1a2025'): mat(name, color, .55); bpy.data.materials[name].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .25
def black(name, color='#101417', rough=.3):
    """Lacquer that mirrors little, so that it stays black under an open sky."""
    mat(name, color, rough, coat=.5); p = bpy.data.materials[name].node_tree.nodes['Principled BSDF']; p.inputs['IOR'].default_value = 1.22; p.inputs['Coat IOR'].default_value = 1.22; return name
def socket(r=.17):
    rubber(); lathe(['rubber'], [(r * .6, .93), (r * 1.12, .95), (r * 1.18, 1.), (r * 1.02, 1.045), (r * .6, 1.05)], 24, 64)

# ------------------------------------------------------------------ the body

def outline(n=360, power=3.):
    """The edge of the screen on the ball: x 15..85 %, y 25..71 % of the cell."""
    low, high = math.asin(-.21 * CELL), math.asin(.25 * CELL); mid, B = (low + high) / 2, (high - low) / 2; A = math.asin(.35 * CELL / math.cos(mid)); out = []
    for i in range(n): t = 2 * pi * i / n; r = (abs(math.cos(t) / A) ** power + abs(math.sin(t) / B) ** power) ** (-1 / power); lon, lat = r * math.cos(t), mid + r * math.sin(t); out.append((math.cos(lat) * math.sin(lon), -math.cos(lat) * math.cos(lon), math.sin(lat)))
    P = np.array(out); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); N = np.cross(T, P); N /= np.linalg.norm(N, axis=1, keepdims=True); return P, N, np.array((0, -math.cos(mid), math.sin(mid)))
def body(shell):
    P, N, C = outline(); unit = lambda a: a / np.linalg.norm(a, axis=-1, keepdims=True); edge = lambda d, h: unit(P + N * d) * (1 + h); back = np.array((0, 1., 0))
    def to(Q, target, s): w = np.arccos(np.clip(Q @ target, -1, 1))[:, None]; return (np.sin((1 - s) * w) * Q + np.sin(s * w) * target) / np.sin(w)
    if N[0][0] < 0: N = -N
    lacquer('shell', shell, .28); mat('lip', '#4a565d', .32, .35, coat=.4); mat('glass', '#020406', .05, coat=1.)
    first = unit(P + N * .034); loft(['shell'], [edge(.004, -.07), edge(.005, -.03), edge(.009, -.013), edge(.017, -.004), edge(.026, -.0008)] + [to(first, back, s) for s in np.linspace(0, .985, 90) ** 1.25], caps=(False, True), sharp=80)
    lip = [(.002, -.07), (.001, -.004), (-.003, .009), (-.011, .017), (-.022, .0185), (-.033, .014), (-.041, .003), (-.044, -.02), (-.044, -.05)]; loft(['lip'], [edge(*x) for x in lip], caps=(False, False), sharp=80)
    inner = unit(P - N * .042); loft(['glass'], [to(inner, C, s) * (.984 + .008 * s) for s in np.linspace(0, .996, 60)], sharp=80)

# ------------------------------------------------------------------ the headpieces: z = 1 is the top of the head

def pigeon():
    head(8); g.push((.04, 0, .965), (0, 0, rad(22))); lacquer('grey', '#93a5b8', .42); lacquer('dark', '#3a4757', .4); lacquer('light', '#ccd7e0', .42); lacquer('green', '#17a27a', .3); lacquer('violet', '#8d62c4', .3); lacquer('beak', '#e9a183', .4); lacquer('cere', '#fbf8ee', .4); lacquer('eye', '#ff8412', .2); lacquer('pupil', '#0b0e11', .1); lacquer('toe', '#f4694f', .4); lacquer('cap', '#56667a', .4)
    sweep(['grey', 'dark', 'light', 'green', 'violet'], [(.98, 0, .185, .05, .19), (.70, 0, .205, .10, .20), (.38, 0, .27, .225, .265), (.05, 0, .335, .325, .335), (-.23, 0, .41, .335, .335), (-.40, 0, .565, .25, .26), (-.455, 0, .665, .205, .21), (-.47, 0, .72, .19, .195)], 100, 64, slot=lambda t: 1 if t < .12 else 0 if t < .655 else 4 if t < .735 else 3 if t < .87 else 1)
    g.ball('cap', .208, (-.485, 0, .735), (1.03, .97, .93), 56); sweep(['beak'], [(-.65, 0, .735, .066, .06), (-.77, 0, .705, .044, .04), (-.855, 0, .655, .017, .018)], 18, 28); g.ball('cere', .055, (-.688, 0, .785), (1.25, 1.2, .8), 24)
    for s in (-1, 1):
        g.push((-.545, s * .176, .765), (0, 0, s * rad(-16))); g.ball('eye', .073, (0, 0, 0), (1, .5, 1), 32); g.ball('pupil', .042, (-.010, s * .024, -.008), (1, .6, 1), 24); g.ball('cere', .015, (-.030, s * .046, .012), seg=16); g.ball('cap', .085, (.004, 0, .046), (1.08, .66, .52), 32); g.pop()
        sweep(['light', 'dark'], [(-.30, s * .275, .46, .115, .06), (-.08, s * .328, .43, .20, .072), (.18, s * .315, .36, .205, .07), (.46, s * .245, .285, .14, .058), (.74, s * .155, .235, .05, .036)], 84, 48, slot=lambda t: 1 if .52 < t < .63 or .74 < t < .85 or t > .93 else 0)
        for k in (-1, 0, 1): sweep(['toe'], [(-.12, s * .14, .055, .042, .042), (-.30, s * .14 + k * .072, .02, .037, .037), (-.38, s * .14 + k * .10, -.02, .032, .032)], 10, 18)
def cat():
    lacquer('coal', '#363f48', .42); lacquer('pink', '#ff8aac', .5); v = np.linspace(0, 1, 60) ** .85; half = curve([(0, 1), (.2, .94), (.4, .82), (.6, .64), (.8, .40), (.92, .21), (1, .03)], 200); half = np.interp(v, half[:, 0], half[:, 1])
    for s in (-1, 1):
        head(8, s * 35, s * -10); rings = []; m, k = 26, 7
        for t, w in zip(v, half):   # one level of the ear: round at the back, hollow in front; the lines of the mesh follow the edge of the pink
            q = .76 * max(1 - (t / .84) ** 2.4, 0) ** .5 + .02; u = np.concatenate([np.cos(np.linspace(0, math.acos(q), k + 1)), np.linspace(q, -q, m - 2 * k + 1)[1:-1], -np.cos(np.linspace(math.acos(q), 0, k + 1))]); W, b, lean, side, z = .36 * w, .19 * w ** .8, -.05 * t * t, s * .04 * t * t, .90 + .70 * t
            rings.append([(W * x + side, .075 + b * max(1 - x * x, 0) ** .5 + lean, z) for x in u] + [(W * x + side, -.01 + b * .62 * (1 - abs(x) ** 2.6) + lean, z) for x in u[::-1]])
        loft(['coal', 'pink'], rings, lambda i, j: 1 if m + 1 + k <= j <= 2 * m - k and v[i] < .84 else 0, sharp=70); g.pop(); g.pop()
def dog():
    """Two flat ears that lie over the edge of the ball and hang down to the middle of the screen."""
    cloth('ear', '#8a4a1f', .25); cloth('inside', '#dba267', .25); drape = lambda x, z: -(.5 * ((1.03 - x * x - z * z) + ((1.03 - x * x - z * z) ** 2 + .02) ** .5)) ** .5 - .015
    edge = [(.36, .90), (.55, 1.00), (.80, .99), (1.02, .83), (1.18, .58), (1.265, .32), (1.225, .12), (1.08, .05), (.95, .13), (.90, .32), (.875, .48), (.80, .63), (.66, .735), (.48, .80)]; n = 160
    for s in (-1, 1):   # the lighter lining shows along the side towards the face and runs out at both ends
        pillow(['ear', 'inside'], [(s * x, z) for x, z in edge], [(s * x, z) for x, z in ((.50, .90), (.78, .85), (.97, .62), (1.06, .34), (1.075, .17))], .07, drape, n, lambda k, j: 1 if 13 <= k < 26 and 25 - k < 6.5 * math.sin(min(max((j / n - .56) / .34, 0), 1) * pi) ** .7 else 0)
def ac():
    head(7, -5); mat('white', '#eef2ef', .34, coat=.7); mat('well', '#0f1c22', .6); mat('blade', '#5d7580', .4, coat=.5); mat('wire', '#f4f7f5', .3, coat=.8); mat('foot', '#2a343a', .5); mat('label', '#2f9fd6', .35, coat=.6); W, H, D, z = 1.26, .74, .50, 1.44
    g.box('white', (W, D, H), (0, 0, z), bevel=.07); g.box('white', (W + .03, D + .03, .09), (0, 0, z + H / 2 - .02), bevel=.035)
    for x in (-.4, .4): g.box('foot', (.13, D + .06, .16), (x, 0, z - H / 2 - .06), bevel=.03)
    y = -D / 2; cx, cz, R = -.18, z - .025, .295; T = lambda r, w, m, dy: sweep([m], [(cx + r * math.cos(a), y - dy, cz + r * math.sin(a), w, w) for a in np.linspace(0, 2 * pi, 72, endpoint=False)], seg=14, closed=True)
    g.cyl('well', R, .03, (cx, y - .005, cz), (pi / 2, 0, 0), 64); T(R, .03, 'white', .01); T(.20, .0125, 'wire', .045); T(.115, .0125, 'wire', .055)
    for i in range(5): a = 2 * pi * i / 5 + .3; g.box('blade', (.20, .012, .13), (cx + .15 * math.cos(a), y - .024, cz + .15 * math.sin(a)), (rad(18), -a, 0), bevel=.005)
    for i in range(8): a = 2 * pi * i / 8; g.rod('wire', (cx + .05 * math.cos(a), y - .055, cz + .05 * math.sin(a)), (cx + R * math.cos(a), y - .02, cz + R * math.sin(a)), .010, 8)
    g.cyl('wire', .062, .04, (cx, y - .055, cz), (pi / 2, 0, 0), 40, bevel=.012); [g.box('well', (.25, .02, .03), (.40, y - .002, cz - .20 + .075 * i), bevel=.008) for i in range(4)]; g.box('label', (.2, .02, .075), (.40, y - .008, cz + .22), bevel=.015)
def dish():
    head(8, 0); mat('white', '#eef2f0', .36, coat=.6); mat('arm', '#39444b', .4, .4); mat('lnb', '#ee4a34', .3, coat=.8); metal('steel', '#c3ced2'); lathe(['arm'], [(.10, .9), (.26, .93), (.275, .99), (.21, 1.05), (.07, 1.08)], 24, 64); sweep(['steel'], [(.02, 0, 1.0, .055, .055), (.06, .03, 1.16, .055, .055), (.13, .06, 1.28, .055, .055)], 16, 24)
    g.push((.12, .02, 1.355), Vector((-.62, -.60, .52)).to_track_quat('Z', 'Y').to_euler()); R, d = .48, .17; f = lambda r: d * (r / R) ** 2
    lathe(['white'], [(max(r, .004), f(r)) for r in np.linspace(0, R, 24)] + [(R + .025, d + .008), (R + .042, d - .01), (R + .03, d - .034)] + [(max(r, .004), f(r) - .045) for r in np.linspace(R, 0, 20)], seg=128, sharp=60); tip = Vector((0, -.05, .50)); g.rod('arm', (0, -R * .97, d * .8), tip, .032, 16)
    g.push(tip, (rad(-10), 0, 0)); g.cyl('arm', .085, .16, (0, 0, .06), seg=32, bevel=.02); g.cyl('lnb', .115, .10, (0, 0, -.06), seg=40, bevel=.026); g.pop(); g.pop()
def cone():
    head(9, 9, 20); mat('orange', '#ff6417', .36, coat=.6); mat('white', '#f7f6ee', .34, coat=.6); mat('hole', '#5a1c06', .7)
    sq = lambda a: (abs(math.cos(a)) ** 6 + abs(math.sin(a)) ** 6) ** (-1 / 6); hug = lambda r, h: math.sqrt(max(1.0 - r * r, .1)) + h
    lathe(['orange'], [(.30, 0), (.50, 0), (.535, .02), (.535, .05), (.51, .072), (.36, .078)], seg=160, shape=lambda a, r, z: (r * sq(a), hug(r * sq(a) * .93, z)), sharp=60)
    prof = curve([(.445, .945), (.405, 1.0), (.365, 1.10), (.09, 1.80), (.075, 1.835), (.05, 1.845)], 90); lathe(['orange', 'white'], [tuple(p) for p in prof], seg=120, slot=lambda k, j: 1 if 1.20 < prof[k][1] < 1.375 or 1.50 < prof[k][1] < 1.64 else 0); g.cyl('hole', .052, .01, (0, 0, 1.846), seg=32)
def dome(m, R, z0, z1, k=(1, 1.08), power=2.2):
    """A helmet: from the rim at z0 up to z1. Returns its middle line from the front to the back for the stripes."""
    t = np.linspace(0, pi / 2, 40); prof = [(max(R * math.cos(x) ** (2 / power), .003), z0 + (z1 - z0) * math.sin(x) ** (2 / power)) for x in t]; lathe([m], [(R - .05, z0)] + prof, seg=140, k=k, sharp=60); return [(-r * k[1], z) for r, z in prof] + [(r * k[1], z) for r, z in prof[-2::-1]]
def band(m, line, x, w, h, z, power=5.): sweep([m], [(x, y, q, h, w) for y, q in line if q > z], n=80, seg=28, axis=(1, 0, 0), power=power)
def scooter():
    head(10); lacquer('yellow', '#ffbe0a', .28); black('black'); rubber('gasket'); metal('steel', '#c6d1d4'); line = dome('yellow', .82, .77, 1.58); band('black', line, 0, .125, .022, .79)
    sweep(['gasket'], [(.815 * math.sin(a), -.88 * math.cos(a), .765, .05, .05) for a in np.linspace(0, 2 * pi, 120, endpoint=False)], seg=20, axis=(0, 0, 1), closed=True)
    peak('black', .80, .86, .835, .26, .075, 62, .026)
    for s in (-1, 1): g.push(rot=(0, 0, s * rad(66))); g.cyl('steel', .05, .04, (0, -.86, .90), (pi / 2, 0, 0), 32, bevel=.014); g.pop()
def peak(m, rx, ry, z, out, drop, deg, thick=.022):
    """The peak of a cap: a curved crescent in front."""
    rings = []; n = 46
    for i in range(n + 1):
        a = rad(-deg + 2 * deg * i / n); e = max(math.cos(a / rad(deg) * pi / 2), 0) ** .55 * out + .012; ring = []
        for t, h in ((0, 0), (.5, .0), (.9, 0), (1, .5), (.9, 1), (.5, 1), (0, 1)): d = e * t; ring.append(((rx + d) * math.sin(a), -(ry + d) * math.cos(a), z - drop * (d / out) ** 1.5 - .06 * (math.sin(a)) ** 2 * t + (h - .5) * 2 * thick))
        rings.append(ring)
    return loft([m], rings, sharp=62)
def washer():
    head(10); cloth('red', '#dd2f2b'); cloth('white', '#f6f3ea'); pts = [(0, 0, .86, .60, .60), (0, 0, 1.0, .555, .555), (.02, 0, 1.17, .47, .47), (.10, 0, 1.37, .375, .375), (.28, 0, 1.55, .30, .30), (.55, -.03, 1.61, .255, .255), (.80, -.08, 1.47, .235, .235), (.94, -.12, 1.22, .225, .225), (.98, -.14, .98, .225, .225)]
    fold = lambda u, w: .035 * math.exp(-((u - .55) / .16) ** 2) * math.sin(u * 95) * max(-math.cos(w), 0)
    sweep(['red', 'white'], pts, 150, 64, slot=lambda t: 0 if t > .87 else 1 - int(t / .87 * 8) % 2, wave=fold)
    rib = lambda a, r, z: (r * (1 + .02 * math.cos(a * 40)), z); lathe(['red'], [(.58, .75), (.665, .755), (.69, .80), (.675, .90), (.645, 1.0), (.61, 1.035), (.55, 1.04)], 30, 280, shape=rib, sharp=70)
def chair():
    head(7); cloth('navy', '#2b4b8c', .35); mat('strip', '#16223c', .5, coat=.3); black('patent', '#0b0e11', .18); metal('brass', '#f3b23c'); rise = lambda a, r, z: (r, z + .2 * r * math.cos(a) * min(max((z - .98) / .25, 0), 1))
    lathe(['strip'], [(.60, .78), (.665, .79), (.675, .86), (.675, .98), (.64, 1.0)], seg=140, k=(1, 1.04)); lathe(['navy'], [(.66, .97), (.70, 1.0), (.79, 1.10), (.885, 1.23), (.905, 1.31), (.86, 1.37), (.66, 1.405), (.3, 1.42), (.004, 1.425)], 60, 140, k=(1, 1.04), shape=rise, sharp=80)
    sweep(['brass'], [(.905 * math.sin(a), -.942 * math.cos(a), 1.308 + .2 * .905 * math.cos(a), .017, .017) for a in np.linspace(0, 2 * pi, 120, endpoint=False)], seg=12, axis=(0, 0, 1), closed=True)
    peak('patent', .66, .69, .84, .29, .17, 68, .022); sweep(['brass'], [(.69 * math.sin(a), -.715 * math.cos(a), .885 - .03 * math.sin(a) ** 2, .024, .02) for a in np.linspace(rad(-64), rad(64), 30)], 60, 16, axis=(0, 0, 1)); [g.ball('brass', .05, (s * .69 * math.sin(rad(66)), -.725 * math.cos(rad(66)), .855), seg=24) for s in (-1, 1)]
    g.push((0, -.985, 1.20), (rad(-16), 0, 0)); g.cyl('brass', .17, .05, (0, 0, 0), (pi / 2, 0, 0), 48, bevel=.022); [g.box('patent', (.075, .03, .075), (x, -.022, z), bevel=.008) for x in (-.047, .047) for z in (-.047, .047)]; g.pop()
def cart():
    head(6); lacquer('black', '#22282d', .34); mat('teal', '#1fc4b4', .55, coat=.2); arc = lambda r, d, w, h: [(r * math.sin(rad(x)), 0, r * math.cos(rad(x)) + .05 * math.cos(rad(x)), h, w) for x in np.linspace(-d, d, 25)]
    sweep(['black'], arc(1.17, 66, .15, .05), 90, 32, power=4.); sweep(['teal'], arc(1.085, 40, .13, .05), 70, 32, power=3.)
    for s in (-1, 1):
        g.push(rot=(0, s * rad(69), 0)); lathe(['teal'], [(.15, .96), (.27, .955), (.325, 1.0), (.33, 1.06), (.29, 1.11), (.15, 1.115)], 30, 72, k=(1, 1.1)); lathe(['black'], [(.2, 1.09), (.30, 1.10), (.335, 1.14), (.34, 1.21), (.315, 1.285), (.24, 1.325), (.12, 1.34), (.003, 1.34)], 50, 90, k=(1, 1.1), sharp=80); g.pop()
def drill():
    head(8); lacquer('white', '#f4f5f0', .26); lacquer('blue', '#2f7fd0', .3); mat('strap', '#23384a', .6); line = dome('white', .78, .80, 1.55, power=2.3)
    for x, w, h in ((0, .10, .05), (.29, .038, .034), (-.29, .038, .034)): band('white', [(y * (1 - .16 * (abs(x) > 0)), q - .07 * (abs(x) > 0)) for y, q in line], x, w, h, .93, 3.)
    edge = lambda a, r, z: (r + (r - .74) * (.95 * max(math.cos(a), 0) ** 2.2), z - .16 * max(math.cos(a), 0) * max(r - .8, 0)); lathe(['white'], [(.74, .845), (.80, .835), (.90, .80), (.945, .775), (.955, .757), (.94, .745), (.88, .75), (.74, .775)], 0, 160, k=(1, 1.03), shape=edge, sharp=75)
    lathe(['strap'], [(.60, .70), (.70, .71), (.72, .80), (.6, .81)], seg=100, k=(1, 1.03)); g.push((0, -.838, 1.03), (rad(-10), 0, 0)); g.box('blue', (.22, .05, .22), (0, -.022, 0), bevel=.03); [g.box('white', (.055, .03, .055), (x, -.045, z), bevel=.006) for x in (-.038, .038) for z in (-.038, .038)]; g.pop()
def router():
    head(15, -3); lacquer('black', '#262d33', .32); lacquer('top', '#39434b', .22); mat('led', '#1dff4e', .3, emit=1.15, group='all'); mat('gap', '#07090b', .6)
    g.box('black', (1.32, .72, .22), (0, 0, 1.055), bevel=.075); g.box('top', (1.04, .46, .03), (0, .0, 1.165), bevel=.012)
    for i in range(4): g.box('led', (.085, .03, .06), (-.36 + .13 * i, -.355, 1.055), bevel=.012)
    for s in (-1, 1): g.push((s * .52, .22, 1.10), (rad(-12), rad(s * 9), 0)); g.cyl('gap', .055, .10, (0, 0, .06), seg=28, bevel=.012); g.box('black', (.135, .075, .66), (0, 0, .42), bevel=.036); g.pop()
def cactus():
    head(9); mat('clay', '#c8623a', .6, coat=.15); mat('green', '#3f9e4d', .5, coat=.35); mat('spine', '#fbf3cf', .6); mat('petal', '#ff5fa8', .42, coat=.4); mat('heart', '#ffd23c', .5)
    lathe(['clay'], [(.28, .92), (.40, .93), (.445, .96), (.455, 1.07), (.44, 1.10), (.40, 1.105), (.38, 1.07)], 0, 100, sharp=40); n = 11; R, zc = .43, 1.34; ribs = lambda a: 1 - .13 * abs(math.sin(a * n / 2)) ** 1.4
    t = np.linspace(.02, pi - .35, 60); lathe(['green'], [(R * math.sin(x), zc + R * .93 * math.cos(x)) for x in t[::-1]], seg=22 * n, shape=lambda a, r, z: (r * (1 - (1 - ribs(a + pi / n)) * min(r / R * 1.6, 1)), z), sharp=180)
    for i in range(n):
        a = 2 * pi * i / n + pi / n
        for x in (32, 53, 74, 95, 116): q = rad(x); g.ball('spine', .021, (R * 1.005 * math.sin(q) * math.sin(a), -R * 1.005 * math.sin(q) * math.cos(a), zc + R * .935 * math.cos(q)), seg=12)
    g.push((-.10, -.12, zc + R * .90), Vector((-.25, -.42, 1)).to_track_quat('Z', 'Y').to_euler())
    for ring, (m, r, up, sz) in enumerate(((8, .125, .04, .105), (6, .07, .075, .085))):
        for i in range(m): a = 2 * pi * (i + ring * .5) / m; g.push((0, 0, 0), (0, 0, a)); g.push((r, 0, up), (0, rad(-28 - ring * 22), 0)); g.ball('petal', sz, (0, 0, 0), (1, .62, .24), 24); g.pop(); g.pop()
    g.ball('heart', .055, (0, 0, .10), (1, 1, .8), 24); g.pop()
def tv():
    head(9); lacquer('base', '#2b343b', .32); metal('chrome', '#edf2f4', .2); lacquer('dial', '#f3e3b8', .35)
    lathe(['base'], [(.26, .92), (.37, .925), (.395, .96), (.385, 1.01), (.32, 1.10), (.21, 1.165), (.10, 1.185), (.003, 1.19)], 44, 90, sharp=80); g.push((0, -.355, 1.055), (rad(-32), 0, 0)); g.cyl('dial', .085, .07, (0, 0, 0), (pi / 2, 0, 0), 40, bevel=.018); g.pop()
    for s in (-1, 1): g.push((s * .08, 0, 1.12), (0, s * rad(33), 0)); g.cyl('base', .095, .11, (0, 0, .03), seg=32, bevel=.025); [g.cyl('chrome', r, h, (0, 0, z + h / 2), seg=28, bevel=.008) for r, z, h in ((.064, .05, .27), (.052, .31, .21), (.04, .51, .17))]; g.ball('chrome', .112, (0, 0, .735), seg=44); g.pop()
def umbrella():
    head(11, -8); socket(.14); mat('red', '#e3211f', .55); bpy.data.materials['red'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .3; mat('deep', '#8f1518', .6); metal('chrome', '#edf2f4', .2); g.cyl('chrome', .042, .72, (0, 0, 1.33), seg=24); n = 8; R = .86; seg = 20 * n; T = np.linspace(.03, 1, 34)
    def canopy(lift, k):
        out = []
        for t in T:
            ring = []
            for j in range(seg): a = 2 * pi * j / seg; s = abs(math.sin(a * n / 2)); r = R * k * math.sin(t * 1.3) / math.sin(1.3) * (1 - .09 * s * t ** 2); ring.append((r * math.sin(a), -r * math.cos(a), 1.80 + lift - .38 * (1 - math.cos(t * 1.3)) / (1 - math.cos(1.3)) + (.06 * t ** 3 - .035 * math.sin(t * pi)) * s))
            out.append(ring)
        return out
    loft(['red', 'deep'], canopy(0, 1) + canopy(-.022, .985)[::-1], lambda k, j: 0 if k < len(T) - 1 else 1, sharp=80)
    for i in range(n): a = 2 * pi * i / n; g.ball('chrome', .028, (R * math.sin(a), -R * math.cos(a), 1.415), seg=14)
    g.cyl('chrome', .045, .10, (0, 0, 1.84), seg=24, r2=.02, bevel=.006)
def key():
    head(8, 0, -12); socket(.2); metal('brass', '#f6b437', .26); lathe(['brass'], [(.10, 1.0), (.165, 1.03), (.17, 1.08), (.125, 1.11), (.10, 1.125), (.10, 1.27), (.14, 1.29), (.145, 1.35), (.10, 1.38), (.003, 1.39)], 0, 64, sharp=40)
    for s in (-1, 1): sweep(['brass'], [(s * .315 + .225 * math.cos(a), 0, 1.565 + .22 * math.sin(a), .112, .085) for a in np.linspace(0, 2 * pi, 96, endpoint=False)], seg=36, closed=True, power=2.8)
    sweep(['brass'], [(0, 0, 1.34, .13, .088), (0, 0, 1.50, .115, .092), (0, 0, 1.66, .11, .09)], 20, 36, power=3.)
def foot():
    """A rubber shoe from the front; the picture is 72 x 44 px of the same scale."""
    g.push(rot=(rad(14), 0, 0)); mat('rubber', '#2b353b', .42, coat=.35); mat('sole', '#141a1e', .6); mat('toe', '#46545c', .4, coat=.4)
    lathe(['sole'], [(.27, -.165), (.315, -.16), (.322, -.12), (.31, -.085), (.27, -.075)], seg=100, k=(1, 1.15)); lathe(['toe', 'rubber'], [(.30, -.09), (.305, -.04), (.298, .0), (.29, .02), (.262, .09), (.20, .155), (.11, .19), (.003, .2)], 60, 100, k=(1, 1.15), slot=lambda k, j: 0 if k < 18 else 1, sharp=80); g.pop()

GEAR = dict(pigeon=pigeon, cat=cat, dog=dog, ac=ac, dish=dish, cone=cone, scooter=scooter, washer=washer, chair=chair, cart=cart, drill=drill, router=router, cactus=cactus, tv=tv, umbrella=umbrella, key=key)

# ------------------------------------------------------------------ light and rendering

def card(at, w, h, color, power, panes=1):
    """A sheet of light that only shows in reflections; panes = 2 gives it the bars of a window."""
    q = Vector(at).to_track_quat('Z', 'Y'); v, f = [], []; gap = .07 * w if panes > 1 else 0
    for i in range(panes):
        for j in range(panes): a, b = w / panes, h / panes; x, y = -w / 2 + a * (i + .5), -h / 2 + b * (j + .5); k = len(v); v += [Vector(at) + q @ Vector((x + sx * (a - gap) / 2, y + sy * (b - gap) / 2, 0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f.append((k, k + 1, k + 2, k + 3))
    m = bpy.data.materials.new('card'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(color); e.inputs[1].default_value = power; o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0])
    me = bpy.data.meshes.new('card'); me.from_pydata([p[:] for p in v], [], f); me.materials.append(m); ob = bpy.data.objects.new('card', me); bpy.context.scene.collection.objects.link(ob); ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = ob.visible_transmission = False
def light(ball, cards=True):
    """The lamp of the yard from the upper left, the evening sky, the cool edge from the right. The ball mirrors sheets of light instead of the lamp, so that its screen stays clean."""
    w = bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; n, l = nt.nodes, nt.links; b = n['Background']; co = n.new('ShaderNodeTexCoord'); xyz = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Generated'], xyz.inputs[0])
    ramp = n.new('ShaderNodeValToRGB'); r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = -1; l.new(xyz.outputs[2], r.inputs[0]); l.new(r.outputs[0], ramp.inputs[0]); e = ramp.color_ramp.elements; e[0].position, e[0].color = .30, lin('#0c2029' if ball else '#26343b'); e[1].position, e[1].color = .92, lin('#9ccfee' if ball else '#d3e6f0'); m = e.new(.52); m.color = lin('#3c7fa6' if ball else '#7698a8')
    y = n.new('ShaderNodeMapRange'); y.interpolation_type = 'SMOOTHSTEP'; y.inputs['From Min'].default_value = -.85; y.inputs['From Max'].default_value = .25; y.inputs['To Min'].default_value = .03 if ball else .5; y.inputs['To Max'].default_value = .42 if ball else .9; l.new(xyz.outputs[1], y.inputs[0]); path = n.new('ShaderNodeLightPath'); mix = n.new('ShaderNodeMix'); mix.data_type = 'FLOAT'; l.new(path.outputs['Is Glossy Ray'], mix.inputs[0]); mix.inputs[2].default_value = .8 if ball else .62; l.new(y.outputs[0], mix.inputs[3]); l.new(ramp.outputs[0], b.inputs[0]); l.new(mix.outputs[0], b.inputs[1])
    T = (0, 0, .5)
    if ball: lamp('AREA', (-3.4, -4.6, 3.6), 430, '#ffdcb0', 'all', 2., (0, 0, 0)).visible_glossy = False; lamp('AREA', (-.4, -5.5, -1.6), 110, '#ffeede', 'all', 3., (0, 0, 0)).visible_glossy = False;
    else: lamp('AREA', (-3.4, -3.6, 4.4), 520, '#ffdcb0', 'all', 1.7, T); lamp('AREA', (1.0, -6, 1.2), 70, '#ffeede', 'all', 3., T).visible_glossy = False;
    lamp('AREA', (3.6, 2.6, 2.6), 200 if ball else 330, '#7fd0ff', 'all', 1.5, T).visible_glossy = not ball
    if cards: card((-4.65, 2.75, 4.55), 3.0, 3.0, '#ffe9cb', 22., 2); card((5.6, 3.3, .2), .8, 5.2, '#a5e0ff', 7.); card(*(((-6.0, -1.0, 4.4), 1.9, 3.0, '#ffe9cc', 1.5, 2) if ball else ((-4.6, -4.2, 2.2), 2.2, 2.2, '#fff0da', 3.)))
def start(ball, cards=True):
    s = reset(); s.cycles.device = 'CPU'; s.cycles.denoising_use_gpu = False; s.render.threads_mode = 'FIXED'; s.render.threads = 6; g.stack = [Matrix()]; g.buf = {}; light(ball, cards); return s
def finer(objects): [setattr(m, 'segments', 5) for ob in objects for m in ob.modifiers if m.type == 'BEVEL' and m.width > .02]
def ball():
    mat('ball', '#7d8487', .5, coat=.7); bpy.data.materials['ball'].node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .28   # only a soft echo of the piece in the lacquer
    lathe(['ball'], [(max(math.sin(t), .002), -math.cos(t)) for t in np.linspace(0, pi, 120)], seg=240, sharp=180); return bpy.context.scene.collection.objects[-1]

if __name__ == '__main__':
    out, px, samples, *ids = sys.argv[sys.argv.index('--') + 1:]; px, samples = int(px), int(samples); os.makedirs(out, exist_ok=True); W, H = 336 * px, 280 * px
    gear_view = lambda: camera((0, -30, .625 * CELL), (0, 0, .625 * CELL), 20, ortho=1.5 * CELL)
    for name in ids or ['body', 'foot', 'bare', *GEAR]:
        if name == 'body':   # once in white and once in black: every colour in between is computed from these two
            for shade, color in (('white', '#e7e7e7'), ('black', '#000000')): start(True); body(color); camera((0, -30, 0), (0, 0, 0), 20, ortho=CELL); render(f'{out}/body-{shade}', 224 * px, 224 * px, samples * 2, clear=True)
        elif name == 'foot': start(False); foot(); finer(g.build('foot')); camera((0, -30, 0), (0, 0, .0), 20, ortho=72 / 108); render(f'{out}/foot', 72 * px * 2, 44 * px * 2, samples, clear=True)
        elif name == 'bare': start(True, False); ball(); gear_view(); render(f'{out}/bare', W, H, samples, clear=True)
        else:
            for touch in (False, True):   # the piece itself with the ball cut out, then only what it does to the ball: the shadow and a soft echo in the lacquer
                start(touch, not touch); b = ball(); GEAR[name](); finer(g.build(name)); gear_view()
                if touch: [setattr(ob, 'visible_camera', False) for ob in bpy.context.scene.collection.objects if ob.type == 'MESH' and ob != b]
                else: b.is_holdout = True
                render(f'{out}/{name}' + ('-touch' if touch else ''), W, H, samples, clear=True)
