// A real throw, worked out before its first frame: two stiff cubes with gravity, friction, bounces and knocks. Mechanics
// decides how they come to rest; the numbers are printed on the cubes afterwards, so that the rolled ones end up on top.
// Units: one die is 1 wide, z points up, the ground is z = 0.

export type Vec = [number, number, number];
export type Quat = [number, number, number, number];
export interface Pose { p: Vec; q: Quat }
export interface Throw { frames: [Pose, Pose][]; seconds: number }

export const ROUND = 0.13; // radius of the edges
export const RATE = 120; // frames per second in `frames`
const H = 0.5 - ROUND, STEP = 1 / 360, GRAVITY = 78, LIGHT = 6.5 /* 1 / moment of inertia */, BOUNCE = 0.42, GRIP = 0.5;
const LONGEST = 1.02; // seconds: the pieces walk right after that
const CORNERS: Vec[] = Array.from({ length: 8 }, (_, i) => [i & 1 ? H : -H, i & 2 ? H : -H, i & 4 ? H : -H]);
const POINTS: Vec[] = [...CORNERS, ...[-H, H].flatMap((a) => [-H, H].flatMap((b): Vec[] => [[0, a, b], [a, 0, b], [a, b, 0]]))]; // and the middles of the edges

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

export const times = ([ax, ay, az, aw]: Quat, [bx, by, bz, bw]: Quat): Quat => [
  aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz,
];
const unit = (q: Quat): Quat => { const l = Math.hypot(...q); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const about = ([x, y, z]: Vec, angle: number): Quat => { const s = Math.sin(angle / 2) / (Math.hypot(x, y, z) || 1); return [x * s, y * s, z * s, Math.cos(angle / 2)]; };
/** The shortest turn that takes direction a to direction b. */
function fromTo(a: Vec, b: Vec): Quat {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (d < -0.9999) return about(Math.abs(a[0]) < 0.9 ? [0, -a[2], a[1]] : [-a[2], 0, a[0]], Math.PI);
  return unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + d]);
}
/** Row-major rotation matrix. */
export function matrix([x, y, z, w]: Quat): number[] {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}
export const blend = (a: Pose, b: Pose, k: number): Pose => {
  const s = a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3] < 0 ? -k : k;
  return { p: a.p.map((v, i) => mix(v, b.p[i], k)) as Vec, q: unit(a.q.map((v, i) => v * (1 - k) + b.q[i] * s) as Quat) };
};

// ---------------------------------------------------------------- the numbers

/** Opposite faces add up to 7. */
const FACE: Record<number, Vec> = { 1: [0, 0, 1], 6: [0, 0, -1], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 1, 0], 4: [0, -1, 0] };
/** How a cube has to be turned beforehand to show `value` on top once it lies like `q`. */
function printed(q: Quat, value: number): Quat {
  const m = matrix(q), up: Vec = [m[6], m[7], m[8]], k = up.reduce((best, v, i) => (Math.abs(v) > Math.abs(up[best]) ? i : best), 0);
  const top = [0, 0, 0] as Vec; top[k] = Math.sign(up[k]);
  return times(fromTo(FACE[value], top), about(FACE[value], (Math.floor(Math.random() * 4) * Math.PI) / 2));
}

/** Two dice that have been lying there all along. */
export function lying(values: [number, number]): [Pose, Pose] {
  return values.map((value, i) => {
    const q = about([0, 0, 1], i ? -0.42 : 0.31);
    return { p: [i ? 0.89 : -0.89, i ? -0.1 : 0.1, 0.5], q: times(q, times(fromTo(FACE[value], [0, 0, 1]), about(FACE[value], i ? Math.PI / 2 : 0))) };
  }) as [Pose, Pose];
}

// ---------------------------------------------------------------- mechanics

interface Body { p: Vec; v: Vec; q: Quat; w: Vec; m: number[] }

/** A push j at the point r (seen from the middle of the die). */
function push(d: Body, r: Vec, jx: number, jy: number, jz: number) {
  d.v[0] += jx; d.v[1] += jy; d.v[2] += jz;
  d.w[0] += LIGHT * (r[1] * jz - r[2] * jy); d.w[1] += LIGHT * (r[2] * jx - r[0] * jz); d.w[2] += LIGHT * (r[0] * jy - r[1] * jx);
}
const speedAt = (d: Body, r: Vec): Vec => [d.v[0] + d.w[1] * r[2] - d.w[2] * r[1], d.v[1] + d.w[2] * r[0] - d.w[0] * r[2], d.v[2] + d.w[0] * r[1] - d.w[1] * r[0]];

/** Corners on the ground. Returns how many touch it. */
function ground(d: Body) {
  if (d.p[2] > 0.87) return 0;
  const { m, p } = d;
  let deep = 0, touching = 0;
  for (const c of CORNERS) {
    const z = m[6] * c[0] + m[7] * c[1] + m[8] * c[2] - ROUND;
    if (p[2] + z > 0) continue;
    const r: Vec = [m[0] * c[0] + m[1] * c[1] + m[2] * c[2], m[3] * c[0] + m[4] * c[1] + m[5] * c[2], z], [vx, vy, vz] = speedAt(d, r);
    touching++; deep = Math.max(deep, -p[2] - z);
    if (vz >= 0) continue;
    const jn = (-(vz < -1.5 ? 1 + BOUNCE : 1) * vz) / (1 + LIGHT * (r[0] * r[0] + r[1] * r[1])), slip = Math.hypot(vx, vy);
    push(d, r, 0, 0, jn);
    if (slip < 1e-6) continue;
    const tx = vx / slip, ty = vy / slip, across = r[0] * ty - r[1] * tx, jt = Math.min(GRIP * jn, slip / (1 + LIGHT * (z * z + across * across)));
    push(d, r, -tx * jt, -ty * jt, 0);
  }
  p[2] += deep * 0.4;
  return touching;
}

/** Corners and edges of a against the faces of b. Returns the hardest knock. */
function knock(a: Body, b: Body) {
  const { m } = a, n = b.m;
  let hit = 0;
  for (const c of POINTS) {
    const rx = m[0] * c[0] + m[1] * c[1] + m[2] * c[2], ry = m[3] * c[0] + m[4] * c[1] + m[5] * c[2], rz = m[6] * c[0] + m[7] * c[1] + m[8] * c[2];
    const dx = a.p[0] + rx - b.p[0], dy = a.p[1] + ry - b.p[1], dz = a.p[2] + rz - b.p[2];
    const x = n[0] * dx + n[3] * dy + n[6] * dz, y = n[1] * dx + n[4] * dy + n[7] * dz, z = n[2] * dx + n[5] * dy + n[8] * dz; // seen from b
    const ex = Math.abs(x) - H, ey = Math.abs(y) - H, ez = Math.abs(z) - H, deepest = Math.max(ex, ey, ez);
    if (deepest > 2 * ROUND) continue;
    const out = Math.hypot(Math.max(ex, 0), Math.max(ey, 0), Math.max(ez, 0)), far = out + Math.min(deepest, 0) - 2 * ROUND;
    if (far > 0) continue;
    const side = (e: number, v: number) => (out > 0 ? Math.max(e, 0) / out : e === deepest ? 1 : 0) * Math.sign(v), lx = side(ex, x), ly = side(ey, y), lz = side(ez, z);
    const u: Vec = [n[0] * lx + n[1] * ly + n[2] * lz, n[3] * lx + n[4] * ly + n[5] * lz, n[6] * lx + n[7] * ly + n[8] * lz];
    const ra: Vec = [rx - u[0] * ROUND, ry - u[1] * ROUND, rz - u[2] * ROUND], rb: Vec = [ra[0] + a.p[0] - b.p[0], ra[1] + a.p[1] - b.p[1], ra[2] + a.p[2] - b.p[2]], va = speedAt(a, ra), vb = speedAt(b, rb);
    for (let i = 0; i < 3; i++) { a.p[i] -= u[i] * far * 0.25; b.p[i] += u[i] * far * 0.25; }
    const closing = (va[0] - vb[0]) * u[0] + (va[1] - vb[1]) * u[1] + (va[2] - vb[2]) * u[2];
    if (closing >= 0) continue;
    const arm = (r: Vec) => (r[1] * u[2] - r[2] * u[1]) ** 2 + (r[2] * u[0] - r[0] * u[2]) ** 2 + (r[0] * u[1] - r[1] * u[0]) ** 2, j = (-1.5 * closing) / (2 + LIGHT * (arm(ra) + arm(rb)));
    push(a, ra, u[0] * j, u[1] * j, u[2] * j); push(b, rb, -u[0] * j, -u[1] * j, -u[2] * j);
    hit = Math.max(hit, j);
  }
  return hit;
}

function advance(d: Body, dt: number) {
  d.v[2] -= GRAVITY * dt;
  for (let i = 0; i < 3; i++) d.p[i] += d.v[i] * dt;
  const [x, y, z, w] = times([d.w[0], d.w[1], d.w[2], 0], d.q), h = dt / 2;
  d.q = unit([d.q[0] + x * h, d.q[1] + y * h, d.q[2] + z * h, d.q[3] + w * h]);
  d.m = matrix(d.q);
}
/** 1 when a face lies flat. */
const flat = (d: Body) => Math.max(Math.abs(d.m[6]), Math.abs(d.m[7]), Math.abs(d.m[8]));

interface Run { frames: [Pose, Pose][]; first: number; knocked: number; rest: number } // first ground contact, last real knock, end

/** Lets go of two dice and watches them until they lie still. Null when they take too long. */
function drop(dir: [number, number], speed: number): Run | null {
  const make = (side: number): Body => {
    const roll = speed * rnd(0.7, 1.7), q = unit([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]);
    return {
      p: [side * rnd(0.85, 1.15), rnd(-0.25, 0.25), rnd(1.5, 2.3)], v: [dir[0] * speed - side * rnd(0, 1.8), dir[1] * speed + rnd(-0.6, 0.6), rnd(-1, 3)],
      q, w: [-dir[1] * roll + rnd(-6, 6), dir[0] * roll + rnd(-6, 6), rnd(-8, 8)], m: matrix(q),
    };
  };
  const a = make(-1), b = make(1), frames: [Pose, Pose][] = [], snap = (d: Body): Pose => ({ p: [...d.p], q: [...d.q] });
  let first = 0, knocked = 0, still = 0;
  for (let i = 0; i < LONGEST / STEP; i++) {
    if (i % (1 / STEP / RATE) === 0) frames.push([snap(a), snap(b)]);
    advance(a, STEP); advance(b, STEP);
    let lies = true;
    for (const d of [a, b]) {
      let touching = 0;
      for (let k = 0; k < 3 && (!k || touching); k++) touching = ground(d);
      if (touching) { first ||= i * STEP; const drag = 1 - (touching > 2 ? 12 : 2) * STEP; for (let k = 0; k < 3; k++) { d.w[k] *= drag; if (touching > 2) d.v[k] *= drag; } }
      lies &&= d.p[2] < 0.53 && flat(d) > 0.9985 && Math.hypot(...d.v) + Math.hypot(...d.w) < 0.9;
    }
    if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) < 1.8 && Math.max(knock(a, b), knock(b, a)) > 0.4) knocked = i * STEP;
    still = lies ? still + 1 : 0;
    if (still > 6) { frames.push([snap(a), snap(b)]); return { frames, first, knocked, rest: (i + 1) * STEP }; }
  }
  return null;
}

/** The free way between two dice that lie flat, or less than 0 when they overlap. */
function gap(a: Pose, b: Pose) {
  const near = (from: Pose, to: Pose) => {
    const m = matrix(from.q), n = matrix(to.q);
    return Math.min(...POINTS.map((c) => {
      const x = from.p[0] + m[0] * c[0] + m[1] * c[1] + m[2] * c[2] - to.p[0], y = from.p[1] + m[3] * c[0] + m[4] * c[1] + m[5] * c[2] - to.p[1];
      return Math.hypot(...[0, 1, 2].map((k) => Math.max(Math.abs(n[k] * x + n[3 + k] * y) - H, 0)));
    }));
  };
  return Math.min(near(a, b), near(b, a)) - 2 * ROUND;
}

/** Throws the dice from `from` (on the ground, seen from where they should end) and takes the best of a few tries. */
export function plan(values: [number, number], from: [number, number]): Throw {
  const far = Math.hypot(...from) || 1, way = clamp(far, 3.4, 8), dir: [number, number] = [-from[0] / far, -from[1] / far];
  let best: { run: Run; goal: [number, number][]; cost: number } | null = null;
  for (let i = 0; i < 40 && !(best && best.cost < 0.55); i++) {
    const run = drop(dir, (way / 0.6) * rnd(0.85, 1.2));
    if (!run) continue;
    const [a, b] = run.frames.at(-1)!, dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], mid = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2];
    const y = clamp(dy, -0.36, 0.36) / 2; let x = (clamp(Math.abs(dx), 1.6, 1.96) / 2) * Math.sign(dx);
    const lie = (): [Pose, Pose] => [{ p: [-x, -y, 0.5], q: a.q }, { p: [x, y, 0.5], q: b.q }];
    for (let k = 0; k < 6 && gap(...lie()) < 0.2; k++) x *= 1.06;
    const cost = Math.hypot(dx / 2 - x, dy / 2 - y) + Math.hypot(mid[0] - dir[0] * way, mid[1] - dir[1] * way) * 0.16 + Math.max(0, 0.72 - run.rest) * 2 + (run.knocked ? 0 : 0.3);
    if (!best || cost < best.cost) best = { run, goal: [[-x, -y], [x, y]], cost };
  }
  if (!best) return { frames: [lying(values)], seconds: 0 };
  const { run: { frames, first, knocked, rest }, goal } = best, end = frames.at(-1)!, swap = end[0].p[0] > end[1].p[0];
  const mid = [0, 1].map((k) => (end[0].p[k] + end[1].p[k]) / 2), after = Math.min(Math.max(first, knocked), rest - 0.22);
  const ends = end.map(({ q }, i) => {
    const m = matrix(q), up = [m[6], m[7], m[8]], k = up.reduce((top, v, n) => (Math.abs(v) > Math.abs(up[top]) ? n : top), 0);
    return { q: times(fromTo([m[k], m[3 + k], m[6 + k]], [0, 0, Math.sign(m[6 + k])]), q), print: printed(q, values[swap ? 1 - i : i]) };
  });
  const out = frames.map((pair, n) => {
    // The whole throw is moved to where it belongs during the first flight, each die by a hair between its bounces.
    const t = n / RATE, last = smooth((n - (frames.length - 14)) / 13), flight = smooth(t / Math.max(0.1, first)), hop = smooth((t - after) / (rest * 0.94 - after));
    const poses = pair.map((pose, i): Pose => {
      const at = (k: 0 | 1) => pose.p[k] + mix(-dir[k] * way, -mid[k], flight) + (goal[i][k] - (end[i].p[k] - mid[k])) * hop, p: Vec = [at(0), at(1), mix(pose.p[2], 0.5, last)];
      return { p, q: times(blend({ p, q: pose.q }, { p, q: ends[i].q }, last).q, ends[i].print) };
    });
    return (swap ? [poses[1], poses[0]] : poses) as [Pose, Pose];
  });
  return { frames: out, seconds: (out.length - 1) / RATE };
}
