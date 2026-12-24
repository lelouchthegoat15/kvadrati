"""The pictures on the enamel sign "How to play" that Codex's set does not have, drawn in its manner: flat facets, cut corners, hard shade
to the lower right, fine grain.   python office-signs.py <client/src/lobby/skin>"""
import math, os, sys

INK = '#0d1f29'
TONES = dict(cream=('#fffdf3', '#e3e6dc'), steel=('#e9eeea', '#a9bcc1'), mid=('#8fabb4', '#5b7f8c'), petrol=('#3f7c91', '#235467'), deep=('#245365', '#143a49'), glass=('#16343f', '#0d232d'), amber=('#ffd970', '#ffa91c'),
             gold=('#d98a1a', '#b9690f'), red=('#ff7a55', '#df3f29'), brick=('#c13a24', '#97271a'), green=('#45c791', '#1f9367'), moss=('#187652', '#0f5a3e'), blue=('#62b8ef', '#2f7ec4'), navy=('#1f5f98', '#174a78'), shade=('#a7b9bd', '#7f98a1'))
VIEW = math.radians(-33), math.radians(24)

class Pic:
    def __init__(self): self.out = []; self.used = set()
    def fill(self, tone):
        if tone.startswith('#') or tone == 'none': return tone
        self.used.add(tone); return f'url(#{tone})'
    def poly(self, pts, tone, extra=''): self.out.append(f'<path d="M{"L".join(f"{x:.1f} {y:.1f}" for x, y in pts)}Z" fill="{self.fill(tone)}"{extra}/>')
    def circle(self, x, y, r, tone, extra=''): self.out.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{self.fill(tone)}"{extra}/>')
    def rect(self, x, y, w, h, tone, extra=''): self.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], tone, extra)
    def cut(self, x, y, w, h, c, tone): self.poly([(x + c, y), (x + w - c, y), (x + w, y + c), (x + w, y + h - c), (x + w - c, y + h), (x + c, y + h), (x, y + h - c), (x, y + c)], tone)
    def turn(self, a, x, y): self.out.append(f'<g transform="rotate({a} {x} {y})">')
    def back(self): self.out.append('</g>')
    def shine(self, x, y, w, h):
        """Two diagonal bands of light on a pane."""
        for a, b in ((.1, .32), (.42, .5)): self.poly([(x + w * a + h * .34, y), (x + w * b + h * .34, y), (x + w * b - h * .1, y + h), (x + max(0, w * a - h * .1), y + h)], '#ffffff', ' opacity=".14"')
    def save(self, name, w=320, h=220):
        defs = ''.join(f'<linearGradient id="{t}" x1="0" y1="0" x2=".35" y2="1"><stop stop-color="{TONES[t][0]}"/><stop offset="1" stop-color="{TONES[t][1]}"/></linearGradient>' for t in sorted(self.used))
        grain = '<filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .05 0 0 0 0 .12 0 0 0 0 .16 0 0 0 .52 -.2"/><feComposite in2="SourceAlpha" operator="in"/><feBlend in2="SourceGraphic" mode="multiply"/></filter>'
        path = f'{sys.argv[1]}/office-{name}.svg'; open(path, 'w', encoding='utf8', newline='\n').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><defs>{defs}{grain}</defs><g filter="url(#grain)">{"".join(self.out)}</g></svg>\n'); print(name, os.path.getsize(path), 'B')

def view(at, k):
    """World (x right, y away, z up) to paper, for things that stand around `at`."""
    (a, e), (ox, oy) = VIEW, at
    def f(x, y, z): u, v = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a); return ox + u * k, oy - (z * math.cos(e) + v * math.sin(e)) * k
    return f

def hull(pts):
    pts = sorted(set(pts))
    def half(p):
        h = []
        for q in p:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (q[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (q[0] - h[-2][0]) <= 0: h.pop()
            h.append(q)
        return h[:-1]
    return half(pts) + half(pts[::-1])

FACES = dict(top=lambda f, s: lambda u, v: f(-s + 2 * s * u, -s + 2 * s * v, 2 * s), front=lambda f, s: lambda u, v: f(-s + 2 * s * u, -s, 2 * s * v), side=lambda f, s: lambda u, v: f(s, -s + 2 * s * u, 2 * s * v))
PIPS = {1: [(.5, .5)], 2: [(.27, .27), (.73, .73)], 3: [(.25, .25), (.5, .5), (.75, .75)], 4: [(.27, .27), (.27, .73), (.73, .27), (.73, .73)], 5: [(.25, .25), (.25, .75), (.75, .25), (.75, .75), (.5, .5)], 6: [(.27, .22), (.27, .5), (.27, .78), (.73, .22), (.73, .5), (.73, .78)]}
def die(p, at, k, yaw, pips):
    global VIEW
    old = VIEW; VIEW = math.radians(yaw), math.radians(30); f = view(at, k); c, i, q = .17, .035, .105; octa = [(c, i), (1 - c, i), (1 - i, c), (1 - i, 1 - c), (1 - c, 1 - i), (c, 1 - i), (i, 1 - c), (i, c)]
    ground = [f(x, y, 0) for x, y in ((-1, -1), (1, -1), (1, 1))]; p.poly([ground[0], ground[1], ground[2], (ground[2][0] + k * .75, ground[2][1] + k * .3), (ground[1][0] + k * .7, ground[1][1] + k * .34)], '#12384a', ' opacity=".22"')
    faces = {n: g(f, 1) for n, g in FACES.items()}; p.poly(hull([g(u, v) for g in faces.values() for u, v in octa]), '#cdd5cf')
    for (n, g), tone, count in zip(faces.items(), ('#fffef8', 'cream', 'shade'), pips):
        p.poly([g(u, v) for u, v in octa], tone)
        for u, v in PIPS[count]: p.poly([g(u + a * q, v + b * q) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], INK)
    VIEW = old

def tower(p, at, k, floors, lit, wall=('steel', 'petrol'), roof='#f6f8f3', off='glass', mast=False, half=1., pane=.62):
    """A block of flats: `lit` holds the windows with light in them as (face, column, floor)."""
    f = view(at, k); h = half; g = dict(front=lambda u, z: f(-h + 2 * h * u, -h, z), side=lambda u, z: f(h, -h + 2 * h * u, z))
    for n, tone in zip(g, wall): p.poly([g[n](0, 0), g[n](1, 0), g[n](1, floors + .16), g[n](0, floors + .16)], tone)
    for n in g:
        for q in range(floors):
            for c in range(2):
                u, z, w = .09 + c * .45, q + .2, .36; on = (n, c, q) in lit; box = [g[n](u, z), g[n](u + w, z), g[n](u + w, z + pane), g[n](u, z + pane)]; p.poly(box, 'amber' if on else off)
                if not on and off == 'glass': p.poly([g[n](u + w * .2, z + pane), g[n](u + w * .62, z + pane), g[n](u + w * .32, z), g[n](u, z), g[n](u, z + pane * .25)], '#ffffff', ' opacity=".1"')
            p.poly([g[n](0, q), g[n](1, q), g[n](1, q + .08), g[n](0, q + .08)], '#ffffff' if n == 'front' else '#0d1f29', f' opacity="{.55 if n == "front" else .3}"')
    z = floors + .16; p.poly([f(-h, -h, z), f(h, -h, z), f(h, h, z), f(-h, h, z)], roof); p.poly([f(-h * .8, -h * .8, z), f(h * .8, -h * .8, z), f(h * .8, h * .8, z), f(-h * .8, h * .8, z)], 'mid')
    if mast:
        x, y = f(0, 0, z); p.poly([(x - 2.6, y), (x + 2.6, y), (x + 1.4, y - k * 1.05), (x - 1.4, y - k * 1.05)], INK); [p.poly([(x - w, y - k * q), (x + w, y - k * q), (x + w, y - k * q + 3), (x - w, y - k * q + 3)], INK) for w, q in ((9, .42), (6, .7))]; p.cut(x - 5, y - k * 1.05 - 7, 10, 10, 3, 'red')

def coin(p, x, y, r):
    p.circle(x, y + r * .13, r, 'gold'); p.circle(x, y, r, 'amber'); p.circle(x, y, r * .76, 'none', f' stroke="#e28f17" stroke-width="{r * .07:.1f}"'); q = r * .3; p.rect(x - q - r * .06, y - q - r * .06, 2 * q + r * .12, 2 * q + r * .12, '#d98a1a'); p.rect(x - q, y - q, 2 * q, 2 * q, 'petrol'); p.rect(x - q, y - q, 2 * q, q * .55, '#143a49')
    p.poly([(x - r * .82, y - r * .12), (x - r * .28, y - r * .8), (x - r * .02, y - r * .84), (x - r * .66, y - r * .02)], '#fff3c4', ' opacity=".75"')

def arrow(p, x, y, w, h, tones, flip=False):
    """The chunky arrow of the start square, pointing right or left."""
    body = [(0, .3), (.52, .3), (.52, 0), (1, .5), (.52, 1), (.52, .7), (0, .7)]; at = lambda pts, d=0: [(x + (1 - a if flip else a) * w, y + b * h + d) for a, b in pts]
    p.poly(at(body, h * .13), tones[1]); p.poly(at(body), tones[0]); p.poly(at([(0, .3), (.52, .3), (.52, 0), (.6, .085), (.6, .4), (0, .4)]), '#ffffff', ' opacity=".34"')

def dice(): p = Pic(); die(p, (92, 152), 50, -38, (3, 5, 6)); die(p, (218, 168), 50, -29, (3, 1, 5)); p.save('dice', 320, 206)
def house():
    p = Pic(); p.cut(48, 16, 212, 190, 14, 'deep'); p.cut(38, 6, 212, 190, 14, 'steel'); p.poly([(52, 6), (236, 6), (241, 11), (47, 11)], '#ffffff')
    for r in range(2):
        for c in range(3): x, y = 57 + c * 62, 26 + r * 82; p.cut(x - 5, y - 5, 60, 72, 6, 'petrol'); p.rect(x, y, 50, 62, 'glass'); p.shine(x, y, 50, 62); p.rect(x + 23, y, 4, 62, 'petrol'); p.rect(x - 8, y + 64, 66, 7, '#f7f9f4'); p.rect(x - 8, y + 71, 66, 3, '#5b7f8c')
    coin(p, 256, 160, 46); p.save('house', 320, 220)
def floors():
    p = Pic()
    for x, n, lit in ((54, 1, {('front', 0, 0)}), (152, 3, {('front', 1, 0), ('front', 0, 1), ('front', 1, 2), ('side', 0, 1)}), (258, 5, {('front', 0, 0), ('front', 1, 1), ('front', 0, 2), ('front', 1, 3), ('front', 0, 4), ('front', 1, 4), ('side', 0, 0), ('side', 1, 2), ('side', 0, 4)})):
        f = view((x, 192), 31); s = 1.4; p.poly([f(-s, -s, -.34), f(s, -s, -.34), f(s, s, -.34), f(s, s, 0), f(-s, s, 0), f(-s, -s, 0)], 'brick'); p.poly([f(-s, -s, 0), f(s, -s, 0), f(s, s, 0), f(-s, s, 0)], 'red'); s = 1.17; p.poly([f(-s, -s, 0), f(s, -s, 0), f(s, s, 0), f(-s, s, 0)], '#f3f5ef')
        tower(p, (x, 192), 31, n, lit, mast=n == 5)
    p.save('floors', 320, 224)
def coins(): p = Pic(); coin(p, 38, 82, 32); coin(p, 104, 86, 32); coin(p, 72, 42, 32); p.save('coins', 144, 126)
def deal():
    p = Pic()
    for x, y, a, band, edge in ((66, 24, -7, 'blue', 'navy'), (196, 40, 6, 'red', 'brick')):
        p.turn(a, x + 46, y + 70); p.rect(x + 7, y + 8, 96, 138, 'deep'); p.rect(x, y, 96, 138, 'cream'); p.rect(x, y, 96, 34, band); p.rect(x, y + 34, 96, 5, edge); p.rect(x + 12, y + 14, 46, 8, '#ffffff'); [p.rect(x + 12, y + 54 + q * 15, w, 6, 'mid') for q, w in enumerate((72, 58, 72, 40))]; p.back()
    arrow(p, 108, 62, 104, 66, ('green', 'moss')); arrow(p, 108, 132, 104, 66, ('amber', 'gold'), True); p.save('deal', 320, 220)
def notice():
    p = Pic(); p.turn(5, 80, 100); p.rect(20, 26, 126, 158, 'deep'); p.poly([(12, 16), (138, 16), (138, 148), (112, 174), (12, 174)], 'cream'); p.poly([(138, 148), (112, 174), (112, 148)], 'shade'); p.rect(28, 40, 94, 16, 'petrol'); [p.rect(28, 72 + q * 17, w, 7, 'mid') for q, w in enumerate((94, 80, 94, 62))]; p.rect(28, 142, 40, 14, 'red')
    p.poly([(48, 2), (104, 4), (102, 30), (46, 27)], 'amber', ' opacity=".9"'); p.back(); p.save('notice', 164, 196)
def last():
    p = Pic(); dark = dict(wall=('mid', 'deep'), roof='#a9bcc1'); tower(p, (58, 192), 27, 3, set(), **dark); tower(p, (266, 192), 27, 3, set(), **dark); x, y = 160, 84
    for q in range(9): a = math.radians(-180 + 22.5 * q); c, d = math.cos(a), math.sin(a); p.poly([(x + u * c - v * d, y + u * d + v * c) for u, v in ((58, -3), (82, -5), (82, 5), (58, 3))], 'amber')
    tower(p, (160, 210), 31, 4, {('front', 0, 3), ('front', 1, 3)}); p.save('last', 320, 224)

if __name__ == '__main__':
    for make in (dice, house, floors, coins, deal, notice, last): make()
