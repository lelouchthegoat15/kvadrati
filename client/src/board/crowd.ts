// Where people stand. Those who share a square stand in rows: every face is free, all are equally big, they keep to their own card and well apart from the people next door.
import { COIN, STAIRS, tileBox, tileCell, type Box, type Edge } from './geometry.ts';

/** `reach`: how far they may stand on the card, measured from its inner edge: up to its words. */
export interface Group { tile: number; count: number; reach: number; stuck?: boolean }
export interface Stand { size: number; spots: { x: number; y: number }[] }
/** `ball`: how big everybody is while there is room, in tile widths. `small`: a board without words, as on phones. */
export interface Ground { side: number; wide: number; lift: number; ball: number; small: boolean }

// Distances between two people, in diameters: side by side, one below the other (what the lower one wears needs room), and in the gaps of the row above.
const ACROSS = 1.12, DOWN = 1.24, GAPS = 0.96;
/** To the people of another square: so much more that everybody sees who belongs together. */
const APART = 1.78;
/** How far a group may step aside along its card. */
const SHIFTS = [0, 0.12, -0.12, 0.24, -0.24, 0.35, -0.35, 0.46, -0.46];
/** How far they may stand in the yard: up to the clock, the buttons and the log. */
const deepOf = ({ small, wide }: Ground, edge: Edge) => (edge === 'top' ? (small ? 0.55 : 0.9) : small ? 1.2 : edge === 'bottom' ? 2 : wide > 1.2 ? 2.4 : 1.8);

interface Shape { spots: [x: number, y: number][]; w: number; h: number; lean: number; flush?: boolean } // in diameters, from the middle of the first row

const known = new Map<number, Shape[]>();
/** All tidy ways to stand in up to four rows: the same number in each, one more or one less each time, one less only in the last or the first, or the same from both ends.
 *  Each of them straight and, where that is still tidy, with every other row (or each one more) moved by half a step.
 *  And `flush`, for the cards next to a corner, where the sign around it is in the way: rows of any length that begin (or end) in one line. */
export function shapesOf(count: number): Shape[] {
  if (known.has(count)) return known.get(count)!;
  const all: Shape[] = [];
  const add = (rows: number[], lean: number, step: (k: number, j: number) => number, down: (k: number, j: number) => number, flush?: boolean) => {
    let y = 0;
    const spots = rows.flatMap((k, j) => {
      if (j) y += down(k, j);
      return Array.from({ length: k }, (_, i): [number, number] => [(i - (k - 1) / 2 + step(k, j)) * ACROSS, y]);
    });
    const xs = spots.map(([x]) => x), low = Math.min(...xs), high = Math.max(...xs);
    all.push({ spots: spots.map(([x, y]) => [x - (low + high) / 2, y]), w: high - low + 1, h: y + 1, lean, flush });
  };
  const grow = (rows: number[], left: number) => {
    if (left) {
      if (rows.length < 4) for (let k = 1; k <= left; k++) grow([...rows, k], left - k);
      return;
    }
    const steps = rows.slice(1).map((k, i) => k - rows[i]), most = Math.max(...rows);
    if (steps.some((d) => d) && (steps.every((d) => d >= 0) || steps.every((d) => d <= 0))) for (const end of [-1, 1]) add(rows, end, (k) => (end * (most - k)) / 2, () => DOWN, true);
    const steady = steps.every((d) => d === steps[0]), same = (part: number[]) => part.every((k) => k === most);
    if (steps.some((d) => Math.abs(d) > 1) || (!steady && !same(rows.slice(1)) && !same(rows.slice(0, -1)) && rows.join() !== [...rows].reverse().join())) return;
    if (rows.length > 2 && count === rows.length) return; // nobody makes a tower
    for (const lean of steady && rows.length > 1 ? [0, 1, -1] : [0]) add(rows, lean, (k, j) => (lean * (k === rows[0] ? j % 2 : j)) / 2, (k, j) => ((k + rows[j - 1] + lean) % 2 ? GAPS : DOWN));
  };
  grow([], count);
  known.set(count, all);
  return all;
}

/** Into a box, as big as possible, and as close together as possible. */
export function pack({ x, y, w, h }: Box, count: number, ball: number): Stand {
  const fits = shapesOf(count).filter((shape) => !shape.flush).map((shape) => ({ shape, size: Math.min(ball, w / shape.w, h / shape.h) }));
  const worth = (f: typeof fits[number]) => f.size * (f.shape.lean ? 0.87 : 1), most = Math.max(...fits.map(worth));
  const far = ({ spots, h: high }: Shape) => spots.reduce((sum, [a, b]) => sum + a * a + (b - (high - 1) / 2) ** 2, 0);
  const { shape, size } = fits.filter((f) => worth(f) > most - 0.01).sort((a, b) => far(a.shape) - far(b.shape))[0];
  return { size, spots: shape.spots.map(([a, b]) => ({ x: x + w / 2 + a * size, y: y + h / 2 + (b - (shape.h - 1) / 2) * size })) };
}

/** On a corner people stand on the square itself, clear of its words. */
function cornerBox({ side, wide, lift, small }: Ground, { tile, count, stuck }: Group, others: number): Box {
  const { x, y, w, h } = tileBox(side, tile, wide);
  if (tile !== lift) return { x, y, w, h: h * 0.55 };
  // The lift: the cabin is on the left, its name on the right; the stairs above it have their name on the left.
  const stairs = small && (stuck ? others : count) > 4 ? 0.54 : STAIRS;
  if (stuck) return { x, y: y + h * stairs, w: small && count > 2 ? w : w * 0.48, h: h * (1 - stairs) };
  if (small && count > 2) return { x, y, w, h: h * stairs };
  return count > 2 ? { x: x + w * 0.53, y, w: w * 0.5, h: h * 0.54 } : { x: x + w * 0.46, y, w: w * 0.54, h: h * STAIRS };
}

interface Option extends Stand { cost: number }

/** A place in front of a square, given along its inner edge (from the middle) and into the yard. */
function spotAt({ side, wide }: Ground, tile: number, along: number, deep: number) {
  const { x, y, w, h } = tileBox(side, tile, wide), { edge } = tileCell(side, tile);
  if (edge === 'left' || edge === 'right') return { x: edge === 'left' ? x + w + deep : x - deep, y: y + h / 2 + along };
  return { x: x + w / 2 + along, y: edge === 'top' ? y + h + deep : y - deep };
}

/** How far somebody stands from a square. */
const off = ({ x, y, w, h }: Box, p: { x: number; y: number }) => Math.hypot(Math.max(x - p.x, 0, p.x - x - w), Math.max(y - p.y, 0, p.y - y - h));

/** All ways a group can stand at its card with this size, `others` being the squares nearby where people stand too. */
function optionsOf(ground: Ground, { tile, count, reach }: Group, size: number, others: Box[]): Option[] {
  const { side, wide, small } = ground, { edge } = tileCell(side, tile), deepest = deepOf(ground, edge), tiles = 4 * (side + 1), own = tileBox(side, tile, wide), last = [1, side].includes(tile % (side + 1));
  const upright = edge === 'left' || edge === 'right', lane = upright ? 1 : wide, first = size / 2 - reach, all: Option[] = [];
  const signs = small ? [] : [-1, 1].map((step) => { // of the cards next door, also around the corner
    const next = (tile + step + tiles) % tiles;
    return spotAt(ground, next % (side + 1) ? next : (next + step + tiles) % tiles, 0, 0);
  });
  for (const shape of shapesOf(count)) for (const shift of shape.flush && !last ? [] : SHIFTS) {
    const at = shape.spots.map(([a, b]) => (upright
      ? { along: shift + (b - (shape.h - 1) / 2) * size, deep: first + (a + (shape.w - 1) / 2) * size }
      : { along: shift + a * size, deep: first + b * size }));
    if (at.some(({ along, deep }) => deep + size / 2 > deepest || Math.abs(along) > lane / 2 + Math.max(0, deep - size / 2) * 0.5)) continue; // that would be somebody else's card
    const spots = at.map(({ along, deep }) => spotAt(ground, tile, along, deep));
    if (spots.some((p) => signs.some((sign) => Math.hypot(p.x - sign.x, p.y - sign.y) < (COIN + size) / 2 + 0.05))) continue;
    const lost = spots.reduce((sum, p) => sum + Math.max(0, off(own, p) - Math.min(...others.map((o) => off(o, p)))), 0); // nearer to somebody else's card
    // Rather beside each other than one behind the other, and beside a card rather in one line with its name.
    all.push({ size, spots, cost: 3 * lost + at.reduce((sum, { along, deep }) => sum + along * along * (upright ? 2.2 : 1) + deep * deep, (shift * shift * 1.5 + (shape.lean ? 0.12 : 0) + (shape.h > shape.w ? 0.25 : 0)) * count) });
  }
  return all;
}

const apart = (a: Stand, b: Stand) => a.spots.every((p) => b.spots.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= APART * a.size));

/** The best arrangement of groups that stand next to each other, so that nobody can mistake who belongs where. Where it gets too tight, they all become smaller. */
function arrange(ground: Ground, chain: Group[]): Stand[] {
  const people = chain.reduce((sum, g) => sum + g.count, 0), boxes = chain.map((g) => tileBox(ground.side, g.tile, ground.wide));
  let best: { cost: number; picks: Stand[] } | undefined;
  for (let size = ground.ball; ; size *= 0.94) {
    const smaller = 2.7 * (1 - size / ground.ball) * people;
    if (best && (smaller > best.cost || size < ground.ball / 8)) return best.picks; // on a board of a few pixels the cost alone would never end it
    let ways: { cost: number; picks: Stand[] }[] = [{ cost: smaller, picks: [] }];
    for (const g of chain) {
      ways.sort((a, b) => a.cost - b.cost);
      ways = optionsOf(ground, g, size, boxes.filter((_, i) => chain[i] !== g)).flatMap((option) => {
        const way = ways.find((w) => w.picks.every((pick) => apart(pick, option)));
        return way ? [{ cost: way.cost + option.cost, picks: [...way.picks, option] }] : [];
      });
    }
    for (const way of ways) if (!best || way.cost < best.cost) best = way;
  }
}

/** Finds a place for everybody. */
export function standing(ground: Ground, groups: Group[]): Stand[] {
  const { side, ball } = ground, tiles = 4 * (side + 1), stands = new Map<Group, Stand>();
  const isCorner = (g: Group) => g.tile % (side + 1) === 0;
  for (const g of groups.filter(isCorner)) stands.set(g, pack(cornerBox(ground, g, groups.find((o) => o !== g && o.tile === g.tile)?.count ?? 0), g.count, ball));
  const ring = groups.filter((g) => !isCorner(g)).sort((a, b) => a.tile - b.tile), near = (a: Group, b: Group) => (b.tile - a.tile + tiles) % tiles < 4;
  const start = Math.max(0, ring.findIndex((g, i) => !near(ring.at(i - 1)!, g)));
  const chains: Group[][] = [];
  for (const g of [...ring.slice(start), ...ring.slice(0, start)]) {
    if (chains.length && near(chains.at(-1)!.at(-1)!, g)) chains.at(-1)!.push(g);
    else chains.push([g]);
  }
  for (const chain of chains) arrange(ground, chain).forEach((stand, i) => stands.set(chain[i], stand));
  return groups.map((g) => stands.get(g)!);
}
