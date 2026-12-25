"""The light of the street lamp on the middle of the courtyard, alone: the same scene as yard.py, every other light off.
White light on black: Yard.tsx tints it (amber on my turn, otherwise the colour of whoever plays) and adds it to yard.webp.
blender -b --factory-startup -P yard-lamp.py -- <out folder> [pixels] [samples] [width : height]   then: python finish-yard.py <out folder> <client/src/board/skin>"""
import os
here = os.path.dirname(os.path.abspath(__file__)); code = open(f'{here}/yard.py', encoding='utf8').read()
scene = {'__file__': f'{here}/yard.py', '__name__': 'yard'}; exec(compile(code[:code.index('# ---- what the puddles mirror')], f'{here}/yard.py', 'exec'), scene)
globals().update({k: scene[k] for k in ('lamp', 'flat_world', 'camera', 'render', 'out', 'px', 'samples', 'ratio', 'S', 'X', 'bpy', 'math')})
for m in bpy.data.materials:  # the lamp in the corner is not lit in this picture
    if m.name == 'lampglass': m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
flat_world('#000000', 0, 'all')
lamp('SPOT', (-11.2 - X, 14.4, 13.), 26000 * ratio, '#fff6ea', 'all', .5, (.4, 6.6, 0), spot=66).data.spot_blend = 1.
lamp('SPOT', (-11.8 - X, 11.8, 6.5), 5200, '#fff6ea', 'all', .22, (-4. - X, 8., 0), spot=120).data.spot_blend = 1.
camera((0, 0, 30), (0, .0001, 0), 20, ortho=S * ratio); bpy.context.scene.camera.rotation_euler = (0, 0, 0)
render(f'{out}/lamp', round(px * ratio), px, samples)
