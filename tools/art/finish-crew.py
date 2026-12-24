"""python finish-crew.py <folder with .npy from crew.py> <client/src/ui/skin> <proof folder>: the sheets crew.webp, gear.webp, foot.webp and the proof sheet.png"""
import json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from grade import film
src, dst, proof = sys.argv[1:4]; os.makedirs(dst, exist_ok=True); os.makedirs(proof, exist_ok=True); here = os.path.dirname(os.path.abspath(__file__))
COLORS = '#f0473e #ff8a24 #ffd53d #a6dd34 #27b35f #2fd6c3 #4cb8ff #3f63f2 #9a62f5 #ff74bd #a8693c #f2f4ee'.split()  # PLAYER_COLORS in shared/types.ts
GEAR = 'pigeon cat dog ac dish cone scooter washer chair cart drill router cactus tv umbrella key'.split()
LUM = np.array((.2126, .7152, .0722)); CELL = 448 / 216
def load(name): a = np.load(f'{src}/{name}.npy'); al = np.clip(a[..., 3:], 0, 1); return a[..., :3] / np.maximum(al, 1e-4), al
def small(rgb, al, size, sharp=45):
    """Display values and alpha down to the final size, a little crisper."""
    im = Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA'); return Image.merge('RGBA', (*im.convert('RGB').filter(ImageFilter.UnsharpMask(.8, sharp, 0)).split(), im.getchannel('A')))
def write(im, name, q): im.save(f'{dst}/{name}.webp', quality=q, method=6); print(name, im.size, round(os.path.getsize(f'{dst}/{name}.webp') / 1024, 1), 'KB')
def screen(X, Z, power=3.):
    """How far a point of the ball is from the middle of the screen: 1 is its edge (the outline of crew.py)."""
    low, high = np.arcsin(-.21 * CELL), np.arcsin(.25 * CELL); mid, B = (low + high) / 2, (high - low) / 2; A = np.arcsin(.35 * CELL / np.cos(mid)); lat = np.arcsin(np.clip(Z, -1, 1)); lon = np.arcsin(np.clip(X / np.maximum(np.cos(lat), 1e-3), -1, 1)); return np.where(np.hypot(X, Z) < 1, (np.abs(lon / A) ** power + np.abs((lat - mid) / B) ** power) ** (1 / power), 9)

# ---------- bodies: the mirror image on a black ball + paint * light. The paint is mixed until the shell as a whole shows the player's colour
def toy(paint, gloss, start=.84):
    """Linear light to display values that leaves the paint its colour: only what is brighter than paint can be is pressed together (like Khronos PBR neutral), and the mirror image goes over it towards white."""
    peak = paint.max(-1, keepdims=True); d = 1 - start; x = paint * np.where(peak > start, 1 - d * d / (peak + d - start), peak) / np.maximum(peak, 1e-6); x = x + (1 - x) * (1 - np.exp(-1.25 * gloss)); return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
def linear(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
white, al = load('body-white'); gloss, _ = load('body-black'); n = white.shape[0]; y, x = (np.mgrid[0:n, 0:n] + .5) / n; far = screen((x - .5) * CELL, (.5 - y) * CELL)[..., None]
lit = np.maximum(white - gloss, 0); shell = (al[..., 0] > .99) & (far[..., 0] > 1.05); some = shell & (np.indices((n, n)).sum(0) % 5 == 0); calm = np.clip((far - .8) / .16, 0, 1); veil = (gloss @ LUM)[..., None]
gloss = gloss * np.where(far < 1, .4 + .6 * calm * calm * (3 - 2 * calm), veil / (veil + .035))   # the glass mirrors little where the face is drawn, the shell mirrors lamps and not the haze of the sky
shade = lit / np.percentile(lit[shell], 36, axis=0); y = np.maximum(shade @ LUM, 1e-5)[..., None]; shade = (shade / y * .3 + .7) * np.where(y > 1, 1 + .3 * (1 - np.exp(1 - y)), y ** 1.35 + .3 * (1 - y ** 1.35) * np.clip((far - 1.03) / .03, 0, 1))   # the lit side shows the plain colour, the form comes from the side in the shade
def coated(paint, at): return toy(paint * shade[at], gloss[at])
row = Image.new('RGBA', (224 * 12, 224)); bodies = []
for i, c in enumerate(COLORS):
    want = linear(np.array([int(c[j:j + 2], 16) / 255 * .96 for j in (1, 3, 5)])); paint = want.copy()
    for _ in range(10): paint = np.clip(paint * np.clip(want / linear(coated(paint, some).mean(0)), .6, 1.5) ** .7, .002, 1.12)
    bodies.append(small(coated(paint, ...), al[..., 0], (224, 224))); row.paste(bodies[-1], (224 * i, 0))
write(row, 'crew', 95)

# ---------- headpieces: the piece over what it does to the ball
bare, _ = load('bare'); sheet = Image.new('RGBA', (336 * 4, 280 * 4)); pieces = {}
for i, name in enumerate(GEAR):
    if not os.path.exists(f'{src}/{name}-touch.npy'): continue
    rgb, a = load(name); t, _ = load(name + '-touch'); h, w = a.shape[:2]; v, u = np.mgrid[0:h, 0:w] + .5; X, Z = (u / w - .5) * 1.5 * CELL, (.625 - (v / h - .5) * 1.25) * CELL
    free = (np.clip((1 - np.hypot(X, Z)) * w / 1.5 / CELL + .5, 0, 1) * np.clip((screen(X, Z) - 1.02) / .03, 0, 1) * np.clip(Z / .22, 0, 1))[..., None]   # the shell without the screen, fading out towards the end of the cell
    before, after = film(bare), film(t); dark = np.clip(1 - (after @ LUM + .02) / (before @ LUM + .02), 0, 1)[..., None]; light = .5 * np.clip(after - before - .015, 0, 1) * (after @ LUM > before @ LUM)[..., None]; la = light.max(-1, keepdims=True)
    under = np.maximum(np.clip(dark * 1.05 - .02, 0, .9), la) * free; tint = np.where(la > dark, light / np.maximum(la, 1e-4), np.array((.01, .035, .06))); full = a + under * (1 - a); out = (film(rgb, 1., 1.06) * a + tint * under * (1 - a)) / np.maximum(full, 1e-4)
    pieces[name] = small(out, full[..., 0], (336, 280)); sheet.paste(pieces[name], (i % 4 * 336, i // 4 * 280))
write(sheet, 'gear', 93)
rgb, a = load('foot'); shoe = small(film(rgb), a[..., 0], (72, 44)); write(shoe, 'foot', 92)

# ---------- proof: whole characters with their own faces (ui/faces.ts) on the real background
faces = json.loads(subprocess.run(['node', '-e', "import('file:///' + process.argv[1]).then((m) => console.log(JSON.stringify(Object.entries(m.CREW).map(([k, v]) => [k, m.facePath(v.face, 0.1)]))))", os.path.abspath(here + '/../../client/src/ui/faces.ts').replace(os.sep, '/')], capture_output=True, text=True, encoding='utf8', check=True).stdout); looks = {}
for name, path in faces:
    big = Image.new('L', (224 * 8, 224 * 8)); d = ImageDraw.Draw(big); [d.polygon([tuple(float(q) * 17.92 for q in p.split()) for p in quad.split('L')], 255) for quad in re.findall(r'M([^z]+)z', path)]; dots = big.resize((224, 224), Image.LANCZOS); looks[name] = Image.new('RGBA', (224, 224))
    for m, col in ((dots.filter(ImageFilter.GaussianBlur(6)).point(lambda q: q * .8), (255, 186, 84)), (dots, (255, 243, 207))): layer = Image.new('RGBA', (224, 224), col + (0,)); layer.putalpha(m); looks[name].alpha_composite(layer)
MIX = [6, 0, 4, 7, 9, 5, 1, 8, 10, 2, 3, 11, 0, 4, 9, 6]; who = [(k, MIX[i]) for i, k in enumerate(GEAR) if k in pieces]
def figure(name, color, size):
    """Body cell at (56, 168) of a 336 x 412 canvas, the gear cell at its upper left corner, the shoes tucked under the ball."""
    im = Image.new('RGBA', (336, 412)); [im.alpha_composite(shoe, (56 + left, 168 + 192)) for left in (36, 224 - 36 - 72)]; [im.alpha_composite(p, (56, 168)) for p in (bodies[color], looks[name])]; im.alpha_composite(pieces[name]); return im.convert('RGBa').resize((round(1.5 * size), round(412 * size / 224)), Image.LANCZOS).convert('RGBA')
game = Image.open(f'{proof}/../live3/game-ka-1920.png').convert('RGB')
def strip(people, size, pitch, real, k=1):
    w, h = pitch * len(people), round(412 * size / 224) + 6; left, top = (0, 330) if w > 1400 else (470, 480); im = game.crop((left, top, left + w, top + h)) if real else Image.new('RGB', (w, h), '#14323d')
    for i, (name, c) in enumerate(people): f = figure(name, c, size); im.paste(f, (round(pitch * (i + .5) - f.width / 2), 3), f)
    return im.resize((w * k, h * k), Image.NEAREST)
half = len(who) // 2; parts = [strip(p, 200, 240, real) for real in (False, True) for p in (who[:half], who[half:])]
for size, pitch in ((48, 60), (36, 48), (22, 30)): parts += [strip(who, size, pitch, real) for real in (False, True)] + [strip(p, size, pitch, real, 4) for real in (False, True) for p in (who[:half], who[half:])]
def colours(size, k):
    """The twelve shells next to the plain colour they stand for."""
    im = Image.new('RGB', (12 * (size + 6), size + 14), '#14323d')
    for i, c in enumerate(COLORS): ball = bodies[i].convert('RGBa').resize((size, size), Image.LANCZOS).convert('RGBA'); at = i * (size + 6) + 3; im.paste(c, (at + 2, 2, at + size - 2, 8)); im.paste(ball, (at, 11), ball)
    return im.resize((im.width * k, im.height * k), Image.NEAREST)
parts += [colours(size, k) for size, k in ((36, 1), (36, 3), (22, 1), (22, 4))]
page = Image.new('RGB', (1920, sum(p.height + 8 for p in parts)), '#0b1e27'); y = 0
for p in parts: page.paste(p, (0, y)); y += p.height + 8
page.save(f'{proof}/sheet.png'); print('sheet.png', page.size)
