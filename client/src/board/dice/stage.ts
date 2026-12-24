// Two ivory dice on wet asphalt, drawn by a small ray marcher. Everything around them stays transparent: the shadow darkens
// the real courtyard under the canvas, reflections and light are added to it. Nothing is drawn while nothing moves.
import { blend, lying, plan, RATE, type Pose, type Throw } from './throw.ts';

const PITCH = (57 * Math.PI) / 180, UP = Math.sin(PITCH), OUT = Math.cos(PITCH), EYE = 13; // the camera on the balcony: angle, distance in dice
const LAMP = [-0.62, 0.46, 0.8]; // where the street lamp stands, seen from the dice
const POP = 0.1; // seconds until a thrown die has its full size

const VERTEX = `#version 300 es
in vec2 a; uniform vec4 box; void main() { gl_Position = vec4(mix(box.xy, box.zw, a), 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float; precision highp int;
out vec4 color;
uniform vec3 view;     // where the dice lie in the picture, and how large one is, in pixels
uniform vec4 at[8];    // die 1 at four moments of this frame, then die 2: middle, size. Smooth edges and motion blur in one
uniform vec4 turn[8];  // the same for the rotation
uniform vec3 lamp;     // light of the street lamp
uniform vec3 dusk;     // light that comes from everywhere else
uniform float power, glow; // how much of the light on the ground is the lamp's; pips that are lit
uniform int n3, n4, n5, n8, n26; // where loops end. A compiler that knew the numbers would unroll everything and need seconds
const vec3 L = normalize(vec3(${LAMP.join(', ')})), BLUE = normalize(vec3(.6, -.62, .42)), AMBER = vec3(1., .3, .035);

vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 inside(int k, vec3 v) { return spin(vec4(-turn[k].xyz, turn[k].w), v); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

float square(vec2 p) { p = abs(p) - .076; return length(max(p, 0.)) + min(max(p.x, p.y), 0.) - .013; }
/** Distance to the nearest pip on the face p looks at. Opposite faces add up to 7. */
float pips(vec3 p) {
  vec3 a = abs(p); vec2 q; int n;
  if (a.z > a.x && a.z > a.y) { q = p.xy; n = p.z > 0. ? 1 : 6; } else if (a.x > a.y) { q = p.yz; n = p.x > 0. ? 2 : 5; } else { q = p.xz; n = p.y > 0. ? 3 : 4; }
  float d = (n & 1) == 1 ? square(q) : 1.;
  if (n > 3 || (n > 1 && q.x * q.y > 0.)) d = min(d, square(abs(q) - .245));
  return n == 6 ? min(d, square(vec2(abs(q.x) - .245, q.y))) : d;
}
float cube(vec3 p) { p = abs(p) - .37; return length(max(p, 0.)) + min(max(p.x, max(p.y, p.z)), 0.) - .13; }
float die(vec3 p) {
  float d = cube(p); if (d > .1) return d;
  vec3 a = abs(p); float hole = max(pips(p), .452 - max(a.x, max(a.y, a.z))), h = clamp(.5 - .5 * (d + hole) / .016, 0., 1.);
  return mix(d, -hole, h) + .016 * h * (1. - h);
}
/** The first die a ray meets, or -1. */
int meet(int s, vec3 o, vec3 d, out float way) {
  int hit = -1; way = 1e3;
  for (int k = s; k < n8; k += 4) {
    float z = at[k].w; vec3 p = inside(k, o - at[k].xyz) / z, r = inside(k, d), m = 1. / r, n = m * p, h = abs(m) * .5, t1 = -n - h, t2 = -n + h;
    float t = max(max(max(t1.x, t1.y), t1.z), 0.), far = min(min(t2.x, t2.y), t2.z);
    for (int i = 0; i < n26 && t <= far; i++) { float e = die(p + r * t); if (e < .0012) { if (t * z < way) { way = t * z; hit = k; } break; } t += e; }
  }
  return hit;
}
/** How much of the lamp's round head die k hides from the point o. */
float hides(int k, vec3 o, int n, float r) {
  float dark = 0.; vec3 p = inside(k, o - at[k].xyz) / at[k].w;
  for (int i = 0; i < n; i++) {
    float a = float(i) * 2.39996 + r * 6.2832; vec3 l = normalize(L + (vec3(.6, .8, 0.) * cos(a) + vec3(-.5, .37, -.6) * sin(a)) * sqrt((float(i) + .5) / float(n)) * .1);
    vec3 m = 1. / inside(k, l), q = m * p, h = abs(m) * .482, t1 = -q - h, t2 = -q + h; float far = min(min(t2.x, t2.y), t2.z);
    if (max(max(t1.x, t1.y), t1.z) < far && far > 0.) dark += 1.;
  }
  return dark / float(n);
}

/** What polished ivory mirrors: the dusk, a warm strip over the roofs, the windows of the block. */
vec3 around(vec3 d) {
  vec3 c = mix(vec3(.05, .09, .1), vec3(.07, .16, .25), smoothstep(-.1, .8, d.z)) + vec3(.55, .26, .1) * exp(-abs(d.z - .1) * 8.) * smoothstep(-.4, .9, d.y);
  vec2 g = vec2(atan(d.x, d.y) * 6., d.z * 11.), f = abs(fract(g) - .5);
  return c + vec3(2.6, 1.5, .55) * step(max(f.x, f.y), .27) * step(.55, hash(floor(g) * 7.3 + 40.)) * step(.08, d.z) * step(d.z, .72);
}
vec3 lit(int k, int other, vec3 p, vec3 eye, float r) {
  vec3 q = inside(k, p - at[k].xyz) / at[k].w, n = vec3(0.); float e = max(.0016, .3 / view.z);
  for (int i = 0; i < n4; i++) { vec3 c = vec3(i == 0 || i == 3 ? 1. : -1., i > 1 ? 1. : -1., i == 1 || i == 3 ? 1. : -1.); n += c * die(q + c * e); }
  n = normalize(spin(turn[k], n));
  vec3 w = abs(q); float far = max(w.x, max(w.y, w.z)), side = w.x + w.y + w.z - far - min(w.x, min(w.y, w.z)); // the face, and how close its edge is
  float pip = pips(q), ink = 1. - smoothstep(.004, .005 + .7 / view.z, pip), deep = clamp((.5 - far) / .048, 0., 1.) * ink;
  vec3 paint = mix(vec3(.88, .78, .6) * (1. + .05 * sin(q.x * 9. + sin(q.y * 7.) * 2.) * sin(q.z * 8. + q.x * 5.)), vec3(.012, .015, .018), ink), v = -eye, m = reflect(eye, n), warm = lamp * (1. - .8 * glow), cool = dusk * (1. - .3 * glow);
  float shade = 1. - hides(other, p + n * .02, n3, r), near = 1. + .16 * dot(p.xy - at[k].xy, L.xy);
  float key = max(dot(n, L) * .95 + .05, 0.) * shade * near, open = mix(.3, 1., smoothstep(-.1, .8, p.z)) * mix(1., .5, deep), rim = pow(1. - max(dot(n, v), 0.), 4.);
  vec3 c = paint * (warm * key + cool * open * (.55 + .45 * n.z + max(dot(n, BLUE), 0.) * vec3(.7, 1.05, 1.25)) + lamp * .07 * max(.4 - n.z * .6, 0.) * (1.2 - open));
  c += warm * shade * (pow(max(dot(n, normalize(L + v)), 0.), 60.) * .2 + smoothstep(.985, .998, dot(m, L)) * 1.4) * (1. - ink * .9);
  c += around(m) * (.03 + .7 * rim) * mix(.4, 1., open) * (1. - ink * .6);
  if (glow > 0.) c = mix(c + AMBER * glow * (.55 * exp(-max(pip, 0.) * 22.) * smoothstep(.49, .38, side) + .05), mix(AMBER * 2.2, vec3(5., 1.7, .34), deep * smoothstep(.0, -.075, pip)), ink * glow); // a lit window, brightest in the middle
  return c;
}
vec3 film(vec3 c) {
  c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}
void main() {
  vec4 sum = vec4(0.);
  for (int s = 0; s < n4; s++) {
    vec2 f = (gl_FragCoord.xy + vec2(s == 0 ? -.125 : s == 1 ? .375 : s == 2 ? .125 : -.375, float(s) * .25 - .375 + (s == 2 ? .25 : s == 3 ? -.25 : 0.)) - view.xy) / view.z;
    vec3 back = vec3(0., -${OUT}, ${UP}), o = back * ${EYE}. + vec3(0., 0., .5), eye = normalize(vec3(f.x, f.y * ${UP}, f.y * ${OUT}) - back * ${EYE}.), d = eye, c = vec3(0.);
    float r = hash(gl_FragCoord.xy + float(s) * 5.588), left = 0., t;
    for (int i = 0; i < n3; i++) { // from the eye, then two rays that the wet, rough asphalt mirrors
      if (i > 0) d = reflect(eye, normalize(vec3((vec2(hash(gl_FragCoord.xy + float(s) * 3.7 + float(i) * 17.), hash(gl_FragCoord.yx + float(s) * 9.1 + float(i) * 31.)) - .5) * vec2(.1, .15), 1.)));
      int k = meet(s, o, d, t);
      if (k >= 0) c += lit(k, k < 4 ? k + 4 : k - 4, o + d * t, d, r) * (i > 0 ? .17 * exp(-t * 1.5) : 1.);
      if (i > 0) continue;
      if (k >= 0) break;
      o -= d * (o.z / d.z); // the ground
      float near = 1e3; left = 1.;
      for (int j = s; j < n8; j += 4) { near = min(near, cube(inside(j, o - at[j].xyz) / at[j].w)); left *= 1. - power * hides(j, o, n5, r); }
      near = max(near, 0.); left *= 1. - .7 * exp(-near * 5.5); c = vec3(1., .4, .06) * glow * .17 * exp(-near * 4.2);
    }
    sum += vec4(film(c), 1. - left);
  }
  color = sum / 4.;
}`;

export interface Light { lamp: number[]; dusk: number[]; power: number }
export interface Stage {
  /** Dice that already lie there. */
  rest(values: [number, number]): void;
  /** A throw from a point of the canvas (CSS pixels). */
  roll(values: [number, number], x: number, y: number): void;
  light(goal: Light): void;
  /** The canvas or the place for the dice has moved: middle and size of the place in CSS pixels. */
  place(x: number, y: number, size: number): void;
  stop(): void;
}

const ease = (now: number, goal: number, k: number) => (Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * k);

/** Null when this browser cannot do it. `works` hears when the graphics card takes the picture away and when it gives it back. */
export function createStage(canvas: HTMLCanvasElement, works: (yes: boolean) => void): Stage | null {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return null;
  let program: WebGLProgram, uniform: Record<string, WebGLUniformLocation | null>, parallel: { COMPLETION_STATUS_KHR: number } | null, state: 'building' | 'ready' | 'gone';
  const build = () => {
    program = gl.createProgram(); parallel = gl.getExtension('KHR_parallel_shader_compile'); state = 'building';
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program);
  };
  /** The card builds the program in its own time; asking for more too early would stop the whole page. */
  const ready = () => {
    if (state !== 'building' || (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))) return state === 'ready';
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program), gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s))); leave(); return false; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'a'); gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    uniform = Object.fromEntries(['box', 'view', 'at', 'turn', 'lamp', 'dusk', 'power', 'glow'].map((n) => [n, gl.getUniformLocation(program, n)]));
    for (const n of [3, 4, 5, 8, 26]) gl.uniform1i(gl.getUniformLocation(program, `n${n}`), n);
    state = 'ready';
    return true;
  };

  let pair = lying([3, 5]), flight: Throw | null = null, begin = 0, twins = false;
  let now: Light = { lamp: [0, 0, 0], dusk: [0, 0, 0], power: 0 }, goal = now, glow = 0, raf = 0, last = 0, x = 0, y = 0, size = 0;
  const at = new Float32Array(32), turn = new Float32Array(32);

  /** The dice t seconds after they were thrown, and how large. */
  const moment = (t: number): [Pose, Pose, number] => {
    if (!flight) return [...pair, 1];
    const { frames } = flight, n = Math.min(Math.max(t, 0) * RATE, frames.length - 1), i = Math.floor(n), next = frames[Math.min(i + 1, frames.length - 1)];
    return [blend(frames[i][0], next[0], n - i), blend(frames[i][1], next[1], n - i), 0.35 + 0.65 * Math.min(1, Math.max(t, 0) / POP)];
  };
  /** Where a point of the courtyard is in the picture. */
  const project = (px: number, py: number, pz: number) => { const h = pz - 0.5, k = EYE / (EYE + py * OUT - h * UP); return [x + px * k * size, y + (py * UP + h * OUT) * k * size]; };

  const draw = (t: number) => {
    let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let s = 0; s < 4; s++) {
      const [a, b, k] = moment(t - s * 0.0022);
      [a, b].forEach((pose, i) => {
        at.set([...pose.p, k], (i * 4 + s) * 4); turn.set(pose.q, (i * 4 + s) * 4);
        const [px, py, pz] = pose.p, h = pz / LAMP[2];
        for (const [cx, cy, cz, r] of [[px, py, pz, 1], [px, py, 0, 1.5], [px - LAMP[0] * h, py - LAMP[1] * h, 0, 1.15]]) {
          const [u, v] = project(cx, cy, cz); left = Math.min(left, u - r * size); right = Math.max(right, u + r * size); bottom = Math.min(bottom, v - r * size); top = Math.max(top, v + r * size);
        }
      });
    }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(uniform.box, (left / canvas.width) * 2 - 1, (bottom / canvas.height) * 2 - 1, (right / canvas.width) * 2 - 1, (top / canvas.height) * 2 - 1);
    gl.uniform3f(uniform.view, x, y, size); gl.uniform4fv(uniform.at, at); gl.uniform4fv(uniform.turn, turn);
    gl.uniform3fv(uniform.lamp, now.lamp); gl.uniform3fv(uniform.dusk, now.dusk); gl.uniform1f(uniform.power, now.power); gl.uniform1f(uniform.glow, glow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = (time: number) => {
    raf = 0;
    if (!ready()) return wake();
    const k = 1 - 0.986 ** Math.min(60, Math.max(0, time - last)), t = (time - begin) / 1000, flying = !!flight && t < flight.seconds; last = time;
    const near = (a: number[], b: number[]) => a.map((v, i) => ease(v, b[i], k));
    now = { lamp: near(now.lamp, goal.lamp), dusk: near(now.dusk, goal.dusk), power: ease(now.power, goal.power, k) };
    glow = twins && !flying ? ease(glow, 1, k * 1.6) : 0;
    if (size) draw(t);
    const landed = flight && !flying, calm = !flying && now.power === goal.power && glow === (twins ? 1 : 0) && [0, 1, 2].every((i) => now.lamp[i] === goal.lamp[i] && now.dusk[i] === goal.dusk[i]);
    if (landed) { pair = flight!.frames.at(-1)!; flight = null; }
    if (!calm) wake(time);
  };
  const wake = (since = performance.now()) => { if (!raf && state !== 'gone') { last = since; raf = requestAnimationFrame(frame); } };
  const leave = () => { state = 'gone'; cancelAnimationFrame(raf); raf = 0; works(false); };
  const onLost = (e: Event) => { e.preventDefault(); leave(); };
  const onBack = () => { build(); works(true); wake(); };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onBack);
  build();
  return {
    rest(values) { flight = null; pair = lying(values); twins = values[0] === values[1]; glow = twins ? 1 : 0; wake(); },
    roll(values, px, py) {
      if (!size) return this.rest(values);
      const k = canvas.width / (canvas.clientWidth || 1), u = (px * k - x) / size, v = (canvas.height - py * k - y) / size, down = (EYE * UP + 0.5) / (EYE * UP - v * OUT); // down to the ground
      flight = plan(values, [u * down, -EYE * OUT + (v * UP + EYE * OUT) * down - 1.2]); twins = values[0] === values[1]; begin = performance.now(); wake(); // they start in the air, that is higher in the picture
    },
    light(next) { goal = next; if (!last) now = next; wake(); },
    place(px, py, s) {
      const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } else if (x === px * k && y === h - py * k && size === s * k) return;
      x = px * k; y = h - py * k; size = s * k; cancelAnimationFrame(raf); raf = 0; if (state !== 'gone') frame(performance.now()); // at once: a resized canvas is empty
    },
    stop() {
      state = 'gone'; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
