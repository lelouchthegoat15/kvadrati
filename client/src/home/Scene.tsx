import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PLAYER_COLORS, type ColorId, type TokenId } from '../../../shared/types.ts';
import { sfx, type Sfx } from '../audio.ts';
import { useStore } from '../store.ts';
import { spell, type Lamps } from '../panels/skin/over-letters.ts';
import { Badge } from '../ui/Badge.tsx';
import { COLORS, CREW, facePath, TOYS } from '../ui/faces.ts';
import crewUrl from '../ui/skin/crew.webp';
import gearUrl from '../ui/skin/gear.webp';

/* The block at blue hour. Blender renders every kind of light on its own (tools/art/hero.py); the shader below adds them up
   in linear light, so the street lamps, the sign and every single flat really switch on and off. */

const files = import.meta.glob<string>('./scene/*.webp', { eager: true, query: '?url', import: 'default' });
const LAYERS = ['base', 'yard', 'sign', 'flats', 'players', 'depth', 'flat'] as const;
/** Written by tools/art/hero-pack.py. ring: the squares of the board (x, y, distance); owners: which flat belongs to which colour. */
interface Meta { ring: number[][]; bays: number; floors: number; owners: Record<string, number>; ratio: number; pieces: number }
const scenes = import.meta.glob<Meta>('./scene/*.json', { eager: true, import: 'default' });

/** The last evening of a game: whose name is on the roof, what the sign says until then, and who stands in the yard, best first. */
export interface Finale { name: string; brand: string; crew: { token: TokenId; color: ColorId }[]; /** how many pixels on the left are covered at the height of the sign */ covered: () => number }
/** The same block with an empty board on the roof and a podium in the yard (tools/art/over.py). In metres: size of the board, places on the
    podium (x, y, height, radius), the front row (y, height, radius, distance), the wall of flats; cam puts them into the picture. */
interface Evening extends Meta { sign: number[][]; board: number[]; cam: number[]; stage: number[][]; front: number[]; wall: number[] }
const nights = import.meta.glob<string>('../panels/skin/over-*.webp', { eager: true, query: '?url', import: 'default' });
const evenings = import.meta.glob<Evening>('../panels/skin/over-*.json', { eager: true, import: 'default' });
/** What happens when in the finale, in ms: everything goes dark, the flats come on, third, second, the name with the winner. */
export const CUES = { dark: 900, flats: 1350, third: 1500, second: 2150, name: 3100 };
/** When the player on place `i` (from 0) of `n` starts to fall into the yard; the landing is 430 ms later. */
export const cueOf = (i: number, n: number) => (i === 0 ? CUES.name + 100 : i === 1 ? CUES.second : i === 2 ? CUES.third : 350 + (n - 1 - i) * 110);

const QUAD = `#version 300 es
in vec2 a; out vec2 at; void main() { at = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

const LIGHT = `#version 300 es
precision highp float;
in vec2 at; out vec4 color;
uniform sampler2D base, yard, sign, flats, players, depth, flat_, letters, halo;
uniform vec4 fit;      // part of the picture that is visible: x, y, width, height
uniform vec2 look;     // where the mouse pulls the view
uniform float lamps, sweep, buzz, dusk, seed;
uniform float on[53];  // brightness of every flat; 0 is the average
uniform vec4 win;      // finale: the winner's colour in every flat; w is 0 at home
uniform vec4 frame;    // finale: where the name hangs: x, y, width, height; empty at home
uniform vec2 rim;      // finale: how far its glow reaches, in widths and heights of the name
uniform vec4 podium;   // finale: the podium: half width of the middle, of everything, top, ground; empty at home
uniform vec3 taken;    // finale: its numbers 1, 2, 3 are dark until somebody stands on them
const vec3 AMBER = vec3(6.2, 2.8, .12);
vec3 light(sampler2D t, vec2 p, float top) { return pow(texture(t, p).rgb, vec3(2.2)) * top; }
void main() {
  vec2 p = vec2(at.x, 1. - at.y) * fit.zw + fit.xy, q = p;
  for (int i = 0; i < 4; i++) q = p + look * (texture(depth, q).r - .5);
  int id = int(texture(flat_, q).r * 255. + .5);
  float mine = on[id];
  float lit = 1. - smoothstep(sweep - .05, sweep, q.x);
  vec3 room = light(flats, q, 5.) * mine * .86; room = mix(room, dot(room, vec3(.2126, .7152, .0722)) * win.rgb, win.a);
  vec3 c = light(base, q, 3.) * dusk + light(yard, q, 7.) * lamps + light(sign, q, 9.) * lit * buzz + room;
  if (podium.w > 0.) {
    float x = q.x - .5, by = mix(taken.x, x < 0. ? taken.y : taken.z, smoothstep(podium.x - .003, podium.x + .01, abs(x)));
    mine = mix(mine, by, (1. - smoothstep(podium.y, podium.y + .03, abs(x))) * smoothstep(podium.z - .02, podium.z, q.y) * (1. - smoothstep(podium.w + .01, podium.w + .05, q.y)));
  }
  c += light(players, q, 5.) * mine;
  if (frame.z > 0.) {  // the name on the roof: r = how bright a lamp is, g = whether there is one
    vec2 b = (p + look * .0917 - frame.xy) / frame.zw, size = vec2(textureSize(letters, 0)), n = b * size, w = fwidth(n); float near = 0., g = texture(halo, (b + rim) / (1. + 2. * rim)).r;
    if (all(greaterThan(n, vec2(-1.))) && all(lessThan(n, size + 1.))) {
      ivec2 k = ivec2(floor(n)); vec2 s = abs(fract(n) - .5); float edge = max(s.x, s.y), px = max(w.x, w.y);
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { ivec2 o = k + ivec2(i, j); if (o.x < 0 || o.y < 0 || o.x >= int(size.x) || o.y >= int(size.y)) continue; near += texelFetch(letters, o, 0).r * exp(-6. * length(max(abs(n - vec2(o) - .5) - .42, 0.))); }
      vec2 lamp = k.x < 0 || k.y < 0 || k.x >= int(size.x) || k.y >= int(size.y) ? vec2(0.) : texelFetch(letters, k, 0).rg;
      c = mix(c, vec3(.012, .017, .02) + .02 * (1. - smoothstep(.36 - px, .36 + px, edge)), lamp.g * (1. - smoothstep(.49 - px, .49, edge)));
      c += AMBER * lamp.r * 1.275 * (1. - smoothstep(.44 - px, .44, edge)) * (1.06 - .5 * dot(s, s));
    }
    c += AMBER * (g * g * .5 + near * .045);
  }
  float l = dot(c, vec3(.2126, .7152, .0722)), peak;
  c = max(l + (c - l) * 1.1, 0.); peak = max(c.r, max(c.g, c.b)); c += (peak - c) * clamp((peak - 2.2) / 26., 0., .55);
  c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  color = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + seed) * 43758.5453) - .5) / 180., 1.);
}`;

const PIECE = `#version 300 es
in vec2 a; out vec2 at; uniform vec4 box; void main() { at = vec2(a.x * .5 + .5, (a.y * .5 + .5) * 1.5); gl_Position = vec4(box.xy + (at * 2. - 1.) * box.zw, 0., 1.); }`; // taller than wide: there is something on the head

/** A player on the board: the picture from drawToy, its shadow, the light of the name on the roof. Hidden where the scene has something nearer (dice, houses). */
const PIECE_LIGHT = `#version 300 es
precision highp float;
in vec2 at; out vec4 color;
uniform sampler2D toy, depth; uniform vec4 fit; uniform vec2 look, screen; uniform float near, lift, glow, squash, shade, warm;
void main() {
  vec2 p = vec2(gl_FragCoord.x / screen.x, 1. - gl_FragCoord.y / screen.y) * fit.zw + fit.xy;
  if (texture(depth, p + look * (near - .5)).r > near + .022) discard;
  float r = length((at - vec2(.5, .19)) * vec2(1., 2.5));
  vec4 c = vec4(0., 0., 0., (1. - smoothstep(.12, .36 - lift * .1, r)) * (.8 - lift * .4) * shade);
  vec2 s = (at - vec2(.5, .19 + .3 * (1. - squash) + lift * .2)) / vec2(.3 * (1. + squash * .6), .3 * (1. - squash)); // -1..1 across the ball
  vec2 uv = vec2(s.x + 1.5, 2. - s.y) / 3.;
  if (uv == clamp(uv, 0., 1.)) {
    vec4 l = texture(toy, uv);
    l.rgb = (l.rgb + warm * l.a * vec3(.62, .34, .05) * pow(clamp(s.y * .5 + .5, 0., 1.), 2.)) * glow;
    c = l + c * (1. - l.a);
  }
  color = c;
}`;

/** Confetti: thrown from a balcony, slowed by the air, turning, until it lies on the ground. All of it is worked out here from the time alone. */
const PAPER = `#version 300 es
in vec2 a; in vec3 from, speed; in vec4 more, paint; out vec4 ink; out float near; out vec2 at, side;
uniform float t; uniform vec4 fit, cam; uniform vec2 look;
void main() {
  float s = clamp(t - more.x, 0., more.y), d = (1. - exp(-1.5 * s)) / 1.5, down = min(1., (more.y - s) * 3.), turn = more.w + s * (2. + fract(more.w) * 3.);
  vec3 w = from + speed * d + vec3(sin(s * 2.6 + more.w) * .55 * min(s, 1.), 0., -paint.a * (s - d));
  float z = 100. + w.y, k = 100. / z, flip = mix(.3, cos(s * (5. + fract(more.w * 7.) * 4.) + more.w), down);
  vec2 c = vec2(cos(turn), sin(turn)), o = mat2(c, -c.y, c.x) * (a * vec2(1., .62) * more.z) * vec2(1., flip);
  near = 60. / z; vec2 p = vec2(.5 + (w.x + o.x) * k / cam.x, (cam.z - cam.y - (w.z + o.y - cam.y) * k) / cam.w) - look * (near - .5);
  p = (p - fit.xy) / fit.zw; at = p; side = a; ink = vec4(paint.rgb * (.5 + .62 * abs(flip)), t > more.x ? 1. : 0.); gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`;
const PAPER_LIGHT = `#version 300 es
precision highp float;
in vec4 ink; in float near; in vec2 at, side; out vec4 color; uniform sampler2D depth; uniform vec4 fit; uniform vec2 look;
void main() {
  vec2 p = at * fit.zw + fit.xy, e = (1. - abs(side)) / fwidth(side); if (ink.a < .5 || texture(depth, p + look * (near - .5)).r > near + .02) discard;
  color = vec4(ink.rgb, 1.) * min(1., min(e.x, e.y));
}`;

/** The same character as everywhere (ui/Badge.tsx), as a texture: the ball, `px` wide, at the bottom in the middle, half its width free on the sides and above. */
function drawToy(crew: HTMLImageElement, gear: HTMLImageElement, token: TokenId, color: ColorId, px: number) {
  const c = document.createElement('canvas'); c.width = c.height = px * 1.5; const x = c.getContext('2d')!; x.setTransform(px / 100, 0, 0, px / 100, px / 4, px / 2);
  const cell = crew.height, at = TOYS.indexOf(token), w = gear.width / 4, h = gear.height / 4;
  x.drawImage(crew, COLORS.indexOf(color) * cell, 0, cell, cell, 0, 0, 100, 100); x.fillStyle = '#fff6dc'; x.fill(new Path2D(facePath(CREW[token].face)));
  x.drawImage(gear, (at % 4) * w, Math.floor(at / 4) * h, w, h, -25, -75, 150, 125);
  return c;
}

const ease = (now: number, goal: number, speed: number) => now + (goal - now) * speed;
const rgb = (color: ColorId) => [1, 3, 5].map((k) => parseInt(PLAYER_COLORS[color].slice(k, k + 2), 16) / 255);
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Where everybody stands: three on the podium, the others in a row in front of it. Distances are measured from the camera. */
const places = ({ cam: [W, eye, top, H], stage, front: [row, high, small, step] }: Evening, n: number) => Array.from({ length: n }, (_, i) => {
  const [x, y, z, r] = i < 3 ? stage[i] : [(i - 3 - (n - 4) / 2) * step, row, high, small], far = 100 + y;
  return { spot: [0.5 + (x * 100) / (far * W), (top - eye - ((z - eye) * 100) / far) / H, far], size: r / (0.3 * W), cue: cueOf(i, n) };
});

/** Distance between two lamps in metres, so that a name fits the board (and an upright screen with a little air). */
const pitchOf = ({ board: [w, h], ratio }: Evening, { cols, rows }: { cols: number; rows: number }) => Math.min((w * (ratio < 1 ? 0.95 : 1)) / (cols + 1), h / (rows + 0.4), 1.2);

/** What only the finale has: a sign that can spell any name, confetti. Times in ms, places in metres. */
function party(gl: WebGL2RenderingContext, program: (vertex: string, fragment: string, names?: string[]) => { p: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }, meta: Evening, finale: Finale) {
  const { crew } = finale, row = meta.front[0], [bw, bh] = meta.board, [x0, y0] = meta.sign[0], [x1, y1] = meta.sign[1];

  // The flats light up from the winner's own flat outwards.
  const own = (meta.owners[crew[0].color] ?? 1) - 1, column = own % meta.bays, floor = Math.floor(own / meta.bays), far = Math.hypot(Math.max(column, meta.bays - column), meta.floors);
  const wake = Array.from({ length: meta.bays * meta.floors + 1 }, (_, i) => CUES.flats + (Math.hypot(((i - 1) % meta.bays) - column, Math.floor((i - 1) / meta.bays) - floor) / far) * 1500 + Math.random() * 180);
  const paint = rgb(crew[0].color).map((v) => v ** 2.2), tone = paint[0] * 0.2126 + paint[1] * 0.7152 + paint[2] * 0.0722, win = paint.map((v) => (v * 0.8 * (1 + tone * 0.6)) / Math.max(tone, 0.15) ** 0.9);

  // The sign. The glow around it is a blurred copy, one cell is CELL metres, REACH metres wider than the board on every side.
  const brand = spell(finale.brand), name = spell(finale.name), pace = Math.min(120, 1300 / name.letters), lit = CUES.name + name.letters * pace, CELL = 0.7, REACH = 10;
  const letters = gl.createTexture(), halo = gl.createTexture(); let frame = [0, 0, 0, 0], rim = [0, 0], flux = 0, shown = '';
  const upload = (unit: number, t: WebGLTexture | null, w: number, h: number, data: Uint8Array, two: boolean) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, two ? gl.RG8 : gl.R8, w, h, 0, two ? gl.RG : gl.RED, gl.UNSIGNED_BYTE, data);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, two ? gl.NEAREST : gl.LINEAR);
  };
  const blur = (a: Float32Array, w: number, h: number, sigma: number) => {
    const r = Math.ceil(sigma * 2.6), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), sum = k.reduce((x, y) => x + y);
    const pass = (src: Float32Array, dx: number, dy: number) => src.map((_, i) => { const x = i % w, y = Math.floor(i / w); let v = 0; for (let j = -r; j <= r; j++) { const cx = x + j * dx, cy = y + j * dy; if (cx >= 0 && cy >= 0 && cx < w && cy < h) v += src[cy * w + cx] * k[j + r]; } return v / sum; });
    return pass(pass(a, 1, 0), 0, 1);
  };
  /** A tube that needs two attempts, `s` ms after it was switched on; how bright letter `k` is. */
  const tube = (s: number) => (s < 0 ? 0 : s < 60 ? 1 : s < 110 ? 0.12 : s < 180 ? 0.9 : s < 220 ? 0.4 : 1), letter = (k: number, t: number) => tube(t - CUES.name - k * pace);
  const sign = (t: number) => {
    const old = t < CUES.dark + 300, text: Lamps = old ? brand : name, there = old ? 1 : Math.min(1, (t - CUES.dark - 300) / 500);
    const level = Array.from({ length: text.letters }, (_, k) => (old ? (t < CUES.dark - 330 ? 1 : t > CUES.dark ? 0 : Math.sin(t / 15 + k) > 0.1 ? 0.85 : 0.1) : letter(k, t)));
    const now = `${old}${there.toFixed(1)}${level}`; if (now === shown) return; shown = now;
    const pitch = pitchOf(meta, text), w = text.cols * pitch, h = text.rows * pitch, u = (x1 - x0) / bw, v = (y1 - y0) / bh;
    frame = [(x0 + x1 - w * u) / 2, (y0 + y1 - h * v) / 2, w * u, h * v]; rim = [(bw - w) / 2 / w + REACH / w, (bh - h) / 2 / h + REACH / h];
    const hx = Math.round((bw + 2 * REACH) / CELL), hy = Math.round((bh + 2 * REACH) / CELL), soft = new Float32Array(hx * hy), data = new Uint8Array(text.cols * text.rows * 2); flux = 0;
    text.on.forEach((line, r) => line.forEach((k, c) => {
      if (!k) return; const b = level[k - 1]; data.set([b * 200, there * 255], (r * text.cols + c) * 2); flux += (b * pitch * pitch) / (bw * bh);
      soft[Math.floor((REACH + (bh - h) / 2 + (r + 0.5) * pitch) / CELL) * hx + Math.floor((REACH + (bw - w) / 2 + (c + 0.5) * pitch) / CELL)] += (b * pitch * pitch) / (CELL * CELL);
    }));
    upload(7, letters, text.cols, text.rows, data, true);
    const close = blur(soft, hx, hy, 1.1), wide = blur(soft, hx, hy, 4.2); upload(8, halo, hx, hy, Uint8Array.from(close, (x, i) => Math.min(255, Math.sqrt(x * 0.16 + wide[i] * 0.2) * 255)), false);
  };

  // Confetti in the players' colours, a handful from every balcony; sorted by where they land: behind the podium, before it, in front of everybody.
  const [wx, wz, bay, storey] = meta.wall, AIR = 1.5, bits = Array.from({ length: 620 }, () => {
    const from = [wx + (Math.floor(Math.random() * meta.bays) + between(0.15, 0.85)) * bay, -1.4, wz + Math.floor(Math.random() * meta.floors) * storey + between(1.2, 2.2)];
    const speed = [between(-5, 5), -(between(0.1, 1) ** 0.8) * 42, between(4, 15)], fall = between(3.4, 5.6), drag = (s: number) => (1 - Math.exp(-AIR * s)) / AIR;
    let s = 3; for (let i = 0; i < 20; i++) s = (from[2] - 0.05 + speed[2] * drag(s)) / fall + drag(s); // until it touches the ground
    const color = rgb(crew[Math.random() < 0.4 ? 0 : Math.floor(Math.random() * crew.length)].color);
    return { y: from[1] + speed[1] * drag(s), until: s, data: [...from, ...speed, between(0, 1.1) ** 2, s, between(0.2, 0.36), between(0, 40), ...color, fall] };
  }).sort((a, b) => b.y - a.y);
  const cut = [0, ...[meta.stage[0][1], row].map((y) => bits.filter((b) => b.y > y).length), bits.length], calm = lit + 1300 + Math.max(...bits.map((b) => b.until)) * 1000;
  const names = ['from', 'speed', 'more', 'paint'], paper = program(PAPER, PAPER_LIGHT, names), quad = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer, vao = gl.createVertexArray(), heap = gl.createBuffer();
  gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, heap); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bits.flatMap((b) => b.data)), gl.STATIC_DRAW);
  names.forEach((_, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribDivisor(i + 1, 1); }); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  const confetti = (t: number, part: number, view: number[], look: number[]) => {
    const first = cut[part], count = cut[part + 1] - first; if (t < lit || !count) return;
    gl.useProgram(paper.p); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, heap); let at = first * 56; [3, 3, 4, 4].forEach((n, i) => { gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, 56, at); at += n * 4; });
    gl.uniform1f(paper.at('t'), (t - lit) / 1000); gl.uniform4fv(paper.at('fit'), view); gl.uniform4fv(paper.at('cam'), meta.cam); gl.uniform2fv(paper.at('look'), look); gl.uniform1i(paper.at('depth'), 5);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  };
  // The podium: where it is in the picture, its numbers go on when somebody lands on it. Sounds of the show.
  const [W, eye, top, H] = meta.cam, front = 98 + meta.stage[0][1], side = -meta.stage[1][0] / (front * W), level = (z: number) => (top - eye - ((z - eye) * 100) / front) / H, land = (i: number) => cueOf(i, crew.length) + 430;
  const podium = [side * 53.5, side * 145, level(meta.stage[0][2]), level(0)], taken = (t: number) => [0, 1, 2].map((i) => (crew[i] ? tube(t - land(i)) : 0));
  const cues: [number, Sfx][] = [[CUES.dark, 'switch'], [CUES.name, 'switch'], ...[2, 1, 0].filter((i) => crew[i]).map((i): [number, Sfx] => [land(i), 'step'])]; cues.sort((a, b) => a[0] - b[0]);
  return { places: places(meta, crew.length), row: 101 + row, wake, win, sign, confetti, calm, letters, halo, podium, taken, cues, state: () => ({ frame, rim, flux }) };
}

/** Loads the picture layers, then runs the scene until `stop` is called. */
function start(canvas: HTMLCanvasElement, meta: Meta, url: (layer: string) => string, tall: boolean, quick: boolean, ready: () => void, finale?: Finale) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = (vertex: string, fragment: string, names: string[] = []) => {
    const p = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
    ['a', ...names].forEach((name, i) => gl.bindAttribLocation(p, i, name)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'shader');
    const found: Record<string, WebGLUniformLocation | null> = {};
    return { p, at: (name: string) => (found[name] ??= gl.getUniformLocation(p, name)) };
  };
  const room = program(QUAD, LIGHT), token = program(PIECE, PIECE_LIGHT);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const picture = async (url: string) => { const im = new Image(); im.src = url; await im.decode(); return im; };
  const texture = (im: TexImageSource, sharp = false, mips = false) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, mips); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, sharp ? gl.NEAREST : mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, sharp ? gl.NEAREST : gl.LINEAR);
    return t;
  };

  // Every flat has a brightness and the brightness it is heading for. Some neighbours are out.
  const flats = meta.bays * meta.floors, owned = new Map(Object.entries(meta.owners).map(([name, id]) => [id, name])), show = finale && party(gl, program, meta as Evening, finale);
  const goal = Array.from({ length: flats + 1 }, (_, i) => (show ? between(0.7, 1.15) : i === 0 || owned.has(i) || Math.random() < 0.66 ? 1 : 0)), now = goal.map(() => 0);
  const wake = goal.map(() => (quick ? 0 : 500 + Math.random() * 1500));
  let ids: Uint8ClampedArray | null = null, idSize = [0, 0], fit = [0, 0, 1, 1], look = [0, 0], pull = [0, 0], frame = 0, alive = true, dirty = true, begin = 0, last = 0, next = 0, dip = 0, only: string[] | null = null;
  const pieces: { tex: WebGLTexture | null; at: number; to: number; t: number; hop: number; box: number[] }[] = [];

  const resize = () => {
    const k = Math.min(devicePixelRatio, 1.5); canvas.width = Math.round(canvas.clientWidth * k); canvas.height = Math.round(canvas.clientHeight * k);
    const view = canvas.width / canvas.height, w = Math.min(1, view / meta.ratio) * 0.985, h = Math.min(1, meta.ratio / view) * 0.985;
    fit = [(1 - w) / 2, tall ? (1 - h) * 0.12 + 0.006 : (1 - h) * 0.62, w, h]; dirty = true;
    if (finale) fit[0] = Math.min(fit[0], (meta as Evening).sign[0][0] - (finale.covered() / canvas.clientWidth) * w); // away from the list, which hides the edge of the picture
  };
  const flatAt = (x: number, y: number) => {
    if (!ids) return 0;
    const box = canvas.getBoundingClientRect(), u = (x - box.left) / box.width * fit[2] + fit[0], v = (y - box.top) / box.height * fit[3] + fit[1];
    return ids[(Math.floor(v * idSize[1]) * idSize[0] + Math.floor(u * idSize[0])) * 4] ?? 0;
  };
  /** Finale: whose ball is under the pointer. */
  const ballAt = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((e.clientY - b.top) / b.height) * 2; return show ? pieces.findLastIndex(({ box: [cx, cy, w, h] }) => ((x - cx) / w) ** 2 + ((y - cy) / h) ** 2 < 1) : -1; };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !calm.matches) { pull = [(e.clientX / innerWidth - 0.5) * -0.016, (e.clientY / innerHeight - 0.5) * -0.011]; dirty = true; } canvas.style.cursor = ballAt(e) >= 0 || flatAt(e.clientX, e.clientY) ? 'pointer' : ''; };
  const press = (e: PointerEvent) => {
    const ball = ballAt(e); if (ball >= 0) { hop(ball); sfx('step'); return; }
    const id = flatAt(e.clientX, e.clientY); if (id) { goal[id] = goal[id] > 0.5 ? 0 : 1; sfx('switch'); dirty = true; }
  };
  const hop = (k: number) => { const p = pieces[k]; if (p && !calm.matches && last > p.hop + 700) { p.hop = last; dirty = true; } };

  const draw = (time: number) => {
    if (!alive) return;
    frame = requestAnimationFrame(draw);
    if (time - last < 13) return; // about 60 pictures a second are enough, also on a 240 Hz screen
    begin ||= time; const t = quick ? 99999 : time - begin, dt = Math.min(50, time - last); last = time;
    if (show) while (show.cues[0]?.[0] <= t) { const [, name] = show.cues.shift()!; if (!quick) sfx(name); }
    if (show && time > next) { next = time + between(2600, 6000); if (t > show.calm) hop(Math.random() < 0.4 ? 0 : Math.floor(Math.random() * pieces.length)); }
    if (time > next) {  // a neighbour comes home or goes to bed, a piece moves on, sometimes the sign blinks
      next = time + 1100 + Math.random() * 1500; dirty = true;
      const id = 1 + Math.floor(Math.random() * flats); if (t > 3500 && !owned.has(id)) goal[id] = goal[id] > 0.5 ? 0 : 1;
      const p = pieces[Math.floor(Math.random() * pieces.length)]; if (p && p.at === p.to && t > 3000) p.to = p.at + 1 + Math.floor(Math.random() * 6);
      if (t > 6000 && Math.random() < 0.16) dip = time + 420;
    }
    const busy = dirty || t < (show?.calm ?? 4200) || time < dip || pieces.some((p) => p.at !== p.to || time < p.hop + 700);
    if (!busy) return;
    look = look.map((v, i) => ease(v, pull[i], 0.07)); let moving = look.some((v, i) => Math.abs(v - pull[i]) > 1e-5);
    if (show) now.forEach((v, i) => { const g = t < CUES.dark ? ((i * 37) % 100 < 66 ? 1 : 0.03) : t < show.wake[i] ? 0.012 : goal[i] || 0.03; now[i] = i ? ease(v, g, 1 - 0.986 ** dt) : now.reduce((x, y, k) => (k ? x + y : 0), 0) / flats; moving ||= Math.abs(now[i] - g) > 0.004 && i > 0; });
    else now.forEach((v, i) => { const hushed = only && owned.has(i) && !only.includes(owned.get(i)!); const g = t < wake[i] ? 0 : hushed ? 0.12 : goal[i] || 0.03; // an unlit room is never quite black
      now[i] = Math.abs(g - v) < 0.004 ? g : ease(v, g, 1 - 0.988 ** dt); moving ||= now[i] !== g; }); dirty = moving;
    const lamps = show ? 1.2 - 0.6 * Math.max(0, 1 - Math.abs(t - CUES.dark - 300) / 700) :  Math.min(1, Math.max(0, (t - 150) / 220)) * (t > 420 && t < 500 ? 0.25 : 1), dusk = show ? Math.max(0.52, Math.min(1, 1 - (t - CUES.dark) / 1500)) : 1, sweep = 0.24 + Math.min(1, Math.max(0, (t - 1500) / 900)) * 0.9, buzz = show ? (show.sign(t), show.state().flux * 6.5) : time < dip && Math.sin(time / 17) > -0.2 ? 0.55 : 1;
    const zoom = quick ? 0 : (show ? 0.06 : 0.028) * (1 - Math.min(1, t / 3600)) ** 3, view = [fit[0] + fit[2] * zoom, fit[1] + fit[3] * zoom, fit[2] * (1 - 2 * zoom), fit[3] * (1 - 2 * zoom)];

    gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.useProgram(room.p);
    LAYERS.forEach((name, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, layers[i]); gl.uniform1i(room.at(name === 'flat' ? 'flat_' : name), i); });
    gl.uniform4fv(room.at('fit'), view); gl.uniform2fv(room.at('look'), look); gl.uniform1f(room.at('lamps'), lamps); gl.uniform1f(room.at('sweep'), sweep); gl.uniform1f(room.at('buzz'), buzz); gl.uniform1f(room.at('dusk'), dusk); gl.uniform1f(room.at('seed'), (time % 1000) / 1000); gl.uniform1fv(room.at('on'), now);
    if (show) {
      const { frame, rim } = show.state(); [show.letters, show.halo].forEach((x, i) => { gl.activeTexture(gl.TEXTURE7 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(room.at(i ? 'halo' : 'letters'), 7 + i); });
      gl.uniform4f(room.at('win'), show.win[0], show.win[1], show.win[2], t < CUES.dark + 250 ? 0 : 1); gl.uniform4fv(room.at('frame'), frame); gl.uniform2fv(room.at('rim'), rim); gl.uniform4fv(room.at('podium'), show.podium); gl.uniform3fv(room.at('taken'), show.taken(t));
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); show?.confetti(t, 0, view, look); gl.useProgram(token.p); gl.activeTexture(gl.TEXTURE0 + 5); gl.uniform1i(token.at('depth'), 5); gl.uniform4fv(token.at('fit'), view); gl.uniform2fv(token.at('look'), look); gl.uniform2f(token.at('screen'), canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE0 + 9); gl.uniform1i(token.at('toy'), 9); gl.uniform1f(token.at('shade'), 1);
    const ring = meta.ring; let part = 1;
    const spots = pieces.map((p, k) => {
      if (show) {  // falls from the sky onto its place, gives a little, bounces once; later it hops when it is pointed at
        const { spot: [x, y, z], size, cue } = show.places[k], s = t - cue, h = Math.min(1, Math.max(0, (time - p.hop) / 460)), up = Math.max(0, 1 - (s / 430) ** 2), dent = (from: number) => Math.max(0, Math.sin(Math.min(1, Math.max(0, (s - from) / 170)) * Math.PI));
        return { p, x, y, z, size, lift: p.hop && h < 1 ? Math.sin(h * Math.PI) : s > 560 && s < 880 ? 0.42 * Math.sin(((s - 560) / 320) * Math.PI) : 0, squash: 0.2 * dent(400) + 0.07 * dent(860), wait: s > 0 ? 1 : 0, up };
      }
      if (p.at !== p.to) { p.t += dt / 300; if (p.t >= 1) { p.t = 0; p.at += 1; if (p.at === p.to) { p.at %= ring.length; p.to = p.at; } } }
      const a = ring[p.at % ring.length], b = ring[(p.at + 1) % ring.length], s = p.t * p.t * (3 - 2 * p.t); return { p, x: a[0] + (b[0] - a[0]) * s, y: a[1] + (b[1] - a[1]) * s, z: a[2] + (b[2] - a[2]) * s, lift: Math.sin(p.t * Math.PI), squash: p.at === p.to ? 0 : 0.2 * Math.max(0, 1 - Math.min(p.t, 1 - p.t) * 7), wait: Math.min(1, Math.max(0, (t - 2300 - k * 130) / 260)), size: meta.pieces, up: 0 };
    }).sort((a, b) => b.z - a.z);
    for (const { p, x, y, z, lift, squash, wait, size: wide, up } of spots) {
      if (!wait) continue;
      if (show && part === 1 && z < show.row) { show.confetti(t, part++, view, look); gl.useProgram(token.p); }
      const near = 60 / z, dx = look[0] * (near - 0.5), dy = look[1] * (near - 0.5), sx = ((x - dx - view[0]) / view[2]) * 2 - 1, sy = 1 - ((y - dy - view[1]) / view[3]) * 2;
      const size = (wide * (100 / z)) / view[2], tall = size * (canvas.width / canvas.height); // half width, half height in clip space
      p.box = [sx, sy + tall * 0.6, size * 0.6, tall * 0.6];
      gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.uniform4f(token.at('box'), sx, sy + tall * 0.62 + (1 - wait) ** 2 * 0.3 + up * 1.4, size, tall); if (show) { gl.uniform1f(token.at('shade'), 1 - Math.min(1, up * 3)); gl.uniform1f(token.at('warm'), Math.min(0.55, show.state().flux * 3.3)); } gl.uniform1f(token.at('near'), near); gl.uniform1f(token.at('lift'), Math.max(lift, 1 - wait)); gl.uniform1f(token.at('glow'), wait); gl.uniform1f(token.at('squash'), squash);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (show) for (; part < 3; part++) show.confetti(t, part, view, look);
    dirty ||= pieces.some((p) => p.at !== p.to);
  };

  let layers: (WebGLTexture | null)[] = [];
  void Promise.all([...LAYERS.map(url), crewUrl, gearUrl].map(picture)).then((images) => {
    if (!alive) return;
    const [crewed, geared] = images.splice(LAYERS.length), toy = (token: TokenId, color: ColorId, px: number) => texture(drawToy(crewed, geared, token, color, px), false, true);
    layers = images.map((im, i) => texture(im, LAYERS[i] === 'flat'));
    const map = images[6], c = document.createElement('canvas'); c.width = map.width; c.height = map.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(map, 0, 0); ids = x.getImageData(0, 0, c.width, c.height).data; idSize = [c.width, c.height];
    resize(); ready(); frame = requestAnimationFrame(draw);
    finale?.crew.forEach(({ token, color }, i) => pieces.push({ tex: toy(token, color, i < 3 ? 224 : 112), at: 0, to: 0, t: 0, hop: 0, box: [] }));
    const crew: [TokenId, ColorId][] = finale ? [] : [['pigeon', 'aqua'], ['cat', 'red'], ['ac', 'orange'], ['dish', 'lime'], ['washer', 'blue'], ['cactus', 'pink']];
    crew.forEach(([id, color], i) => { const at = Math.round((i * meta.ring.length) / crew.length + 2) % meta.ring.length; pieces.push({ tex: toy(id, color, 128), at, to: at, t: 0, hop: 0, box: [] }); });
  });
  const size = new ResizeObserver(resize); size.observe(canvas);
  addEventListener('pointermove', move); canvas.addEventListener('pointerdown', press);
  return {
    /** Lights only the flats of these players (null: everybody). */
    focus(names: string[] | null) { only = names; dirty = true; },
    hop,
    stop() { alive = false; cancelAnimationFrame(frame); size.disconnect(); removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', press); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

let shown = false; // the lights come on once per visit, not every time somebody returns to the home page
const portrait = matchMedia('(max-aspect-ratio: 1/1)'), calm = matchMedia('(prefers-reduced-motion: reduce)');

/** `finale`: the winner's evening instead of the home page. `again`: it has been shown before. `cheer`: the player whose ball hops. `onShow`: the first picture is there; `still`: without WebGL. */
export function Scene({ focus, finale, again, cheer, onShow }: { focus: string[] | null; finale?: Finale; again?: boolean; cheer?: number | null; onShow?: (still: boolean) => void }) {
  const lang = useStore((s) => s.lang);
  const [tall, setTall] = useState(portrait.matches);
  const [state, setState] = useState<'wait' | 'live' | 'still'>(calm.matches && !finale ? 'still' : 'wait');
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<ReturnType<typeof start>>(null);
  const shape = tall ? 'tall' : 'wide', stem = finale ? `${shape}-${finale.name}` : `${shape}-${lang}`;
  useEffect(() => { const f = () => setTall(portrait.matches); portrait.addEventListener('change', f); return () => portrait.removeEventListener('change', f); }, []);
  useEffect(() => {
    if (calm.matches && !finale) return;
    try {
      scene.current = finale
        ? start(canvas.current!, evenings[`../panels/skin/over-${shape}.json`], (layer) => nights[`../panels/skin/over-${shape}-${layer}.webp`], tall, !!again || calm.matches, () => { setState('live'); onShow?.(false); }, finale)
        : start(canvas.current!, scenes[`./scene/${stem}.json`], (layer) => files[`./scene/${stem}-${layer}.webp`], tall, shown, () => { shown = true; setState('live'); });
    } catch { scene.current = null; }
    if (!scene.current) { setState('still'); onShow?.(true); }
    return () => scene.current?.stop();
  }, [stem]);
  useEffect(() => scene.current?.focus(focus), [focus]);
  useEffect(() => { if (cheer != null) scene.current?.hop(cheer); }, [cheer]);
  return (
    <div className={`hs ${state}`} aria-hidden="true">
      {state === 'still' ? finale ? <Still meta={evenings[`../panels/skin/over-${shape}.json`]} src={nights[`../panels/skin/over-${shape}-still.webp`]} finale={finale} /> : <img src={files[`./scene/${stem}-still.webp`]} alt="" /> : <canvas key={stem} ref={canvas} />}
    </div>
  );
}

/** The finale where there is no WebGL: the finished picture, the name as lamps, everybody in place. */
function Still({ meta, src, finale: { name, crew } }: { meta: Evening; src: string; finale: Finale }) {
  const { cam: [W, , top, H], wall: [wx, wz, bay, storey], bays, floors } = meta; // the wall of flats takes the winner's colour
  const { on, cols, rows } = spell(name), [[x0, y0], [x1, y1]] = meta.sign, [bw, bh] = meta.board, pitch = pitchOf(meta, { cols, rows }), w = (x1 - x0) * cols * pitch / bw, h = (y1 - y0) * rows * pitch / bh;
  const lamps = on.flatMap((line, y) => line.map((k, x) => (k ? `M${x + 0.07} ${y + 0.07}h.86v.86h-.86z` : ''))).join(''), at = (x: number, y: number) => ({ left: `${x * 100}%`, top: `${y * 100}%` });
  return (
    <div className="hs-still" style={{ '--r': meta.ratio } as CSSProperties}>
      <img src={src} alt="" />
      <i style={{ ...at(0.5 + wx / W, (top - wz - floors * storey) / H), width: `${(bays * bay * 100) / W}%`, height: `${(floors * storey * 100) / H}%`, background: PLAYER_COLORS[crew[0].color] }} />
      <svg viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" style={{ ...at((x0 + x1 - w) / 2, (y0 + y1 - h) / 2), width: `${w * 100}%`, height: `${h * 100}%` }}><path d={lamps} /></svg>
      {places(meta, crew.length).map(({ spot: [x, y], size }, i) => <span key={i} style={{ ...at(x, y), width: `${size * 60}%` }}><Badge {...crew[i]} size="100%" /></span>).reverse()}
    </div>
  );
}
