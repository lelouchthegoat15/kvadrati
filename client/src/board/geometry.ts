// Where things are on the board. Everything is measured in units of one tile's width.

export const GAP = 0.05;
/** The kerb that holds the ring together, with the joint behind it. */
export const KERB = 0.15;
/** Depth of the tiles (and size of the corners). Crowded boards get deeper tiles, so names keep their room. */
export const depthOf = (side: number) => 1.72 + Math.max(0, side - 9) * 0.05;
/** The whole board in tile widths. */
export const spanOf = (side: number) => side + 2 * depthOf(side) + (side + 1) * GAP + 2 * KERB;

/** Grid position (1-based). Payday is top-left; play runs clockwise: right, down, left, up. */
export function tileCell(side: number, index: number): { row: number; col: number; edge: 'left' | 'top' | 'right' | 'bottom' | 'corner' } {
  const n = side + 1;
  const leg = Math.floor(index / n);
  const step = index % n;
  const last = side + 2;
  if (leg === 0) return { row: 1, col: 1 + step, edge: step ? 'top' : 'corner' };
  if (leg === 1) return { row: 1 + step, col: last, edge: step ? 'right' : 'corner' };
  if (leg === 2) return { row: last, col: last - step, edge: step ? 'bottom' : 'corner' };
  return { row: last - step, col: 1, edge: step ? 'left' : 'corner' };
}

export interface Box { x: number; y: number; w: number; h: number }

export function tileBox(side: number, index: number): Box {
  const { row, col } = tileCell(side, index);
  const depth = depthOf(side);
  const start = (n: number) => KERB + (n === 1 ? 0 : depth + GAP + (n - 2) * (1 + GAP));
  const size = (n: number) => (n === 1 || n === side + 2 ? depth : 1);
  return { x: start(col), y: start(row), w: size(col), h: size(row) };
}

/** The round picture of a city with its rim. Its centre is on the inner edge of the ring. */
export const COIN = 0.62;
/** Depth of the picture on all other tiles, with its margins. */
export const WINDOW = 0.66;
/** Up to this width (px) a board has pictures only (board.css), and people stand on the pavement in front of them. */
export const SMALL = 560;
/** Share of the lift corner that belongs to the people on the stairs. */
export const STAIRS = 0.3;

/** The part of a tile where pieces stand: at its inner edge while there is room, otherwise all over it. */
export function standingBox(side: number, index: number, count: number, liftCorner: number, stuck: boolean, coin: boolean): Box {
  const box = tileBox(side, index);
  if (index === liftCorner) {
    const strip = box.h * STAIRS;
    // The cabin is on the left, its name on the right; the stairs have their name on the left.
    if (stuck) return { x: box.x, y: box.y + strip, w: count > 2 ? box.w : box.w * 0.54, h: box.h - strip };
    return count > 2 ? { ...box, h: strip } : { ...box, x: box.x + box.w * 0.44, w: box.w * 0.56, h: strip };
  }
  const { edge } = tileCell(side, index);
  if (edge === 'corner') return { ...box, h: box.h * 0.6 }; // the name stays readable
  if (count > 3) return box;
  const deep = 0.86, out = coin ? deep / 2 : 0.22;
  if (edge === 'top') return { ...box, y: box.y + box.h - deep + out, h: deep };
  if (edge === 'bottom') return { ...box, y: box.y - out, h: deep };
  if (edge === 'left') return { ...box, x: box.x + box.w - deep + out, w: deep };
  return { ...box, x: box.x - out, w: deep };
}

/** Fits `count` equal squares into a box, as large as possible. Returns their centres. */
export function spread(box: Box, count: number) {
  let best = { size: 0, cols: 1 };
  for (let cols = 1; cols <= count; cols++) {
    const size = Math.min((box.w * 0.94) / cols, (box.h * 0.94) / Math.ceil(count / cols), 0.56);
    if (size > best.size + 0.001) best = { size, cols };
  }
  const { size, cols } = best;
  const rows = Math.ceil(count / cols);
  const spots = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? count - row * cols : cols;
    return {
      x: box.x + box.w / 2 + ((i % cols) - (inRow - 1) / 2) * size,
      y: box.y + box.h / 2 + (row - (rows - 1) / 2) * size,
    };
  });
  return { size, spots };
}
