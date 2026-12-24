"""Shared kit for the KVADRATI renders (Blender 5, Cycles): palette, materials, geometry, light, camera, passes."""
import math, os, random, time
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

INK, NIGHT, PETROL, STEEL, SKY = '#0f252e', '#0b1e27', '#173d4a', '#2f6b7d', '#3f9fd0'
WHITE, CONCRETE, STONE, LAMP, BRICK, MINT, WOOD = '#f4f6f2', '#cdd6d2', '#8fa3a3', '#ffc23d', '#ee5a3c', '#2fb583', '#9a6a42'
PLAYERS = dict(red='#ff4d3d', orange='#ff8a1f', yellow='#ffd23c', lime='#a6e22e', green='#22b45a', aqua='#2ad5c1',
               sky='#4db8ff', blue='#3d63f5', violet='#9a5cf5', pink='#ff6cb4', brown='#a86a3c', white='#f3f1e7')

def lin(color, k=1.0):
    h = color.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k for x in c] + [1.0]

# ------------------------------------------------------------------ scene

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == 'OPTIX'
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'GPU'
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    try: s.cycles.denoising_use_gpu = True
    except AttributeError: pass
    s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 4
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 6; s.render.use_persistent_data = True
    _mats.clear(); GROUPS.clear(); return s

GROUPS = {}   # light group -> [(function that sets the strength, full strength)]
def in_group(group, setter, strength): GROUPS.setdefault(group, []).append((setter, strength)); setter(strength)
def only(*names):
    """Switches on the lights of these groups and everything else off."""
    for g, items in GROUPS.items():
        for setter, strength in items: setter(strength if g in names else 0)

# ------------------------------------------------------------------ materials

_mats = {}
FOG = dict(on=False, start=60, scale=120, color='#3a6e88', k=.5)

def mat(name, color='#888888', rough=.62, metal=0., vary=.0, bump=.0, scale=6., emit=0., group=None, coat=0., glass=0., image=None, two=None):
    """vary: tone differences between pieces and stains. emit: glows with this strength as part of `group`."""
    if name in _mats: return name
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; n, l = nt.nodes, nt.links; p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat; p.inputs['Transmission Weight'].default_value = glass
    if vary or bump:
        co = n.new('ShaderNodeTexCoord'); big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = scale * .12; big.inputs['Detail'].default_value = 6
        l.new(co.outputs['Object'], big.inputs['Vector'])
    if vary:
        geo = n.new('ShaderNodeNewGeometry'); add = n.new('ShaderNodeMath'); add.operation = 'ADD'; l.new(big.outputs[0], add.inputs[0])
        k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; l.new(geo.outputs['Random Per Island'], k.inputs[0]); k.inputs[1].default_value = .7; k.inputs[2].default_value = -.35; l.new(k.outputs[0], add.inputs[1])
        ramp = n.new('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = .2; ramp.inputs['From Max'].default_value = .8; ramp.inputs['To Min'].default_value = 1 - vary; ramp.inputs['To Max'].default_value = 1 + vary; l.new(add.outputs[0], ramp.inputs[0])
        hsv = n.new('ShaderNodeHueSaturation'); hsv.inputs['Color'].default_value = lin(color); l.new(ramp.outputs[0], hsv.inputs['Value']); l.new(hsv.outputs[0], p.inputs['Base Color'])
    if bump:
        fine = n.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = scale; fine.inputs['Detail'].default_value = 5; l.new(co.outputs['Object'], fine.inputs['Vector'])
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .05; l.new(fine.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])
    if emit:
        if image:
            tex = n.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(image, check_existing=True); l.new(tex.outputs[0], p.inputs['Emission Color'])
            p.inputs['Base Color'].default_value = (.02, .02, .02, 1)
        else: p.inputs['Emission Color'].default_value = lin(color)
        def setter(v, s=p.inputs['Emission Strength']): s.default_value = v
        in_group(group or 'sky', setter, emit)
    if FOG['on']:
        out = n['Material Output']; cam = n.new('ShaderNodeCameraData'); r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
        r.inputs['From Min'].default_value = FOG['start']; r.inputs['From Max'].default_value = FOG['start'] + FOG['scale'] * 2.4; r.inputs['To Max'].default_value = .93; l.new(cam.outputs['View Distance'], r.inputs[0])
        e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(FOG['color']); mx = n.new('ShaderNodeMixShader'); l.new(r.outputs[0], mx.inputs[0]); l.new(p.outputs[0], mx.inputs[1]); l.new(e.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs[0])
        def fog(v, s=e.inputs[1]): s.default_value = v
        in_group('sky', fog, FOG['k'])
    _mats[name] = m; return name

# ------------------------------------------------------------------ geometry

BOX = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]

class Geo:
    """Collects simple solids per material and turns them into a few big meshes."""
    def __init__(self): self.buf = {}; self.stack = [Matrix()]
    def push(self, at=(0, 0, 0), rot=(0, 0, 0), k=1.0): self.stack.append(self.stack[-1] @ Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(k, 4)); return self
    def pop(self): self.stack.pop()
    def add(self, m, verts, faces, bevel=0., smooth=False, uvs=None):
        v, f, u = self.buf.setdefault((m, round(bevel, 4), smooth), ([], [], [])); base = len(v); M = self.stack[-1]
        v.extend((M @ Vector(p))[:] for p in verts); f.extend([i + base for i in face] for face in faces); u.extend(uvs or [None] * len(faces))
    def box(self, m, size, at=(0, 0, 0), rot=(0, 0, 0), bevel=.02):
        x, y, z = (s / 2 for s in size); R = Euler(rot).to_matrix(); o = Vector(at)
        self.add(m, [o + R @ Vector((a, b, c)) for a in (-x, x) for b in (-y, y) for c in (-z, z)], BOX, bevel)
    def cyl(self, m, r, h, at=(0, 0, 0), rot=(0, 0, 0), seg=20, r2=None, bevel=0.):
        r2 = r if r2 is None else r2; R = Euler(rot).to_matrix(); o = Vector(at); ring = [(math.cos(2 * math.pi * i / seg), math.sin(2 * math.pi * i / seg)) for i in range(seg)]
        v = [o + R @ Vector((c * r, s * r, -h / 2)) for c, s in ring] + [o + R @ Vector((c * r2, s * r2, h / 2)) for c, s in ring]
        self.add(m, v, [tuple(reversed(range(seg))), tuple(range(seg, 2 * seg))] + [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)], bevel, True)
    def rod(self, m, a, b, r=.03, seg=8):
        a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('Z', 'Y').to_euler(); self.cyl(m, r, d.length, (a + b) / 2, q, seg)
    def wire(self, m, a, b, sag=.6, r=.02, n=10):
        a, b = Vector(a), Vector(b); pts = [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
        for p, q in zip(pts, pts[1:]): self.rod(m, p, q, r, 5)
    def prism(self, m, pts, depth, at=(0, 0, 0), rot=(0, 0, 0), bevel=.02):
        """Extrudes a 2D outline (x, z), counterclockwise seen from -y, along y."""
        R = Euler(rot).to_matrix(); o = Vector(at); k = len(pts)
        v = [o + R @ Vector((x, -depth / 2, z)) for x, z in pts] + [o + R @ Vector((x, depth / 2, z)) for x, z in pts]
        self.add(m, v, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)], bevel)
    def pane(self, m, w, h, at, rot=(0, 0, 0), uv=(0, 0, 1, 1)):
        """A flat picture facing -y."""
        R = Euler(rot).to_matrix(); o = Vector(at); u0, v0, u1, v1 = uv
        self.add(m, [o + R @ Vector(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))], [(0, 1, 2, 3)], 0, False, [((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    def ball(self, m, r, at, k=(1, 1, 1), seg=16, rough=0., rnd=None):
        rings = seg // 2; v = [Vector((0, 0, r * k[2]))]; o = Vector(at)
        for i in range(1, rings):
            t = math.pi * i / rings
            for j in range(seg):
                a = 2 * math.pi * j / seg; q = 1 + (rnd.uniform(-rough, rough) if rnd else 0); v.append(Vector((math.sin(t) * math.cos(a) * r * k[0], math.sin(t) * math.sin(a) * r * k[1], math.cos(t) * r * k[2])) * q)
        v.append(Vector((0, 0, -r * k[2]))); last = len(v) - 1; f = []
        for j in range(seg):
            f.append((0, 1 + j, 1 + (j + 1) % seg)); f.append((last, last - seg + (j + 1) % seg, last - seg + j))
            for i in range(rings - 2): a = 1 + i * seg; f.append((a + j, a + seg + j, a + seg + (j + 1) % seg, a + (j + 1) % seg))
        self.add(m, [o + p for p in v], f, 0, True)
    def build(self, name='geo'):
        made = []
        for (m, bevel, smooth), (v, f, u) in self.buf.items():
            me = bpy.data.meshes.new(f'{name}-{m}'); me.from_pydata(v, [], f); me.materials.append(_mats[m])
            if any(u):
                layer = me.uv_layers.new(name='UV'); flat = []
                for face, uv in zip(f, u): flat.extend(x for q in (uv or [(0, 0)] * len(face)) for x in q)
                layer.data.foreach_set('uv', flat)
            ob = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(ob)
            if smooth or bevel: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
            if bevel:
                b = ob.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(38); b.harden_normals = True; b.use_clamp_overlap = True
            made.append(ob)
        self.buf = {}; return made

# ------------------------------------------------------------------ light and camera

def lamp(kind, at, power, color='#ffffff', group='sky', size=.2, target=None, spread=None, spot=None):
    d = bpy.data.lights.new(kind, kind); d.color = lin(color)[:3]
    if kind == 'AREA': d.size = size
    elif kind == 'SUN': d.angle = size
    else: d.shadow_soft_size = size
    if spot and kind == 'SPOT': d.spot_size = math.radians(spot); d.spot_blend = .6
    o = bpy.data.objects.new(kind, d); o.location = at; bpy.context.scene.collection.objects.link(o)
    if target is not None: o.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    def setter(v): d.energy = v
    in_group(group, setter, power); return o

def camera(at, target, fov, fstop=None, focus=None, shift=(0, 0), ortho=None):
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); o.location = at; bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); c.angle = math.radians(fov); c.clip_end = 5000; c.shift_x, c.shift_y = shift
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(target) - Vector(at)).length
    bpy.context.scene.camera = o; return o

def flat_world(color, k=1.0, group='sky'):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = lin(color)
    def setter(v): b.inputs[1].default_value = v
    in_group(group, setter, k); return w

# ------------------------------------------------------------------ rendering

def render(path, w, h, samples=64, clear=False):
    """Renders and stores linear light as a float array [h, w, 4] next to `path` (.npy)."""
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.film_transparent = clear
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '32'; s.render.filepath = path + '.exr'
    t = time.time(); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path + '.exr'); a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(path + '.exr')
    np.save(path + '.npy', a.reshape(h, w, 4)[::-1].astype(np.float32)); print(f'RENDERED {os.path.basename(path)} {w}x{h} in {time.time() - t:.1f} s', flush=True)

def project(point):
    """Where a point of the world lands in the picture: x, y from the top left, 0..1, and its distance."""
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    v = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, Vector(point)); return round(v.x, 4), round(1 - v.y, 4), round(v.z, 2)

# ------------------------------------------------------------------ one object on a table

def stage(yaw=-28, pitch=20, fov=17, size=3.1, at=(0, 0, 1.0), ground=None, key=1.0, sky=.75):
    """The light every single object gets: a warm street lamp from the upper left, blue dusk all around, a cool edge from behind.
    The object stands on z = 0, is about 2 high and faces -y. `ground` = material of a floor (then the picture is not a cut-out)."""
    d = size / 2 / math.tan(math.radians(fov / 2)); a, e = math.radians(yaw), math.radians(pitch); t = Vector(at)
    cam = t + Vector((d * math.cos(e) * math.sin(a), -d * math.cos(e) * math.cos(a), d * math.sin(e))); camera(cam, t, fov)
    flat_world('#5f9fc4', sky, 'all'); right = Vector((math.cos(a), math.sin(a), 0)); front = Vector((math.sin(a), -math.cos(a), 0)); up = Vector((0, 0, 1))
    lamp('AREA', t - right * 3.2 + front * 3.0 + up * 3.8, 430 * key, '#ffd7a1', 'all', 1.6, t); lamp('AREA', t + right * 3.4 - front * 2.6 + up * 2.4, 300, '#7fd0ff', 'all', 1.4, t); lamp('AREA', t + right * 2.6 + front * 4.2 + up * .4, 60, '#ffe9cf', 'all', 3., t)
    if ground: Geo_ = Geo(); Geo_.box(ground, (60, 60, .2), (0, 0, -.1), bevel=0); Geo_.build('floor')
