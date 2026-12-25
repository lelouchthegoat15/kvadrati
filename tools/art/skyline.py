"""The towers that show how rich everybody is (board/Spotlight.tsx): a block without a roof, and its top storey with the roof, each with the lights off and on.
All in one frame, so any number of storeys fits together: the camera has no perspective, every storey looks the same.
blender -b --factory-startup -P skyline.py -- <out folder>   then: python finish-skyline.py <out folder> <client/src/board/skin>"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from towers import *

STOREYS, PX = 11, 64  # one more than ever stand there; pixels per metre
yaw, pitch = math.radians(24), math.radians(17); HIGH, WIDE = 12.6, 4.5
out = sys.argv[sys.argv.index('--') + 1]; os.makedirs(out, exist_ok=True)
for name in ('body', 'cap'):
    for lit in (0, 1):
        reset(); paint(); g = Geo()
        if name == 'body': [storey(g, f * F, W, D, 3, f == 0, f) for f in range(STOREYS)]
        else: storey(g, 0, W, D, 3, False, 2); top(g, F, W, D)
        g.build(name)
        if not lit:
            for m in ('lit', 'lit2'): bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
        c = Vector((0, 0, 5.5 / math.cos(pitch))); v = Vector((math.cos(pitch) * math.sin(yaw), -math.cos(pitch) * math.cos(yaw), math.sin(pitch))); camera(c + v * 60, c, 20, ortho=HIGH)
        flat_world('#7fa9bf', .55, 'all'); lamp('AREA', (-9, -14, 14), 5200, '#ffdcb4', 'all', 5., (0, 0, 5)); lamp('AREA', (12, -5, 6), 520, '#8fd0f5', 'all', 5., (0, 0, 5)); lamp('AREA', (0, 10, 16), 500, '#9fdcff', 'all', 4., (0, 0, 8))
        render(f'{out}/{name}{lit}', round(WIDE * PX), round(HIGH * PX), 128, clear=True)
json.dump({'storey': F * math.cos(pitch) * PX}, open(f'{out}/skyline.json', 'w'))
