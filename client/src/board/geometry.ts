// Where things are on the board. Everything is measured in units of one tile's width.

export const GAP = 0.04;
/** The kerb that holds the ring together, with the joint behind it. */
export const KERB = 0.1;
/** Depth of the tiles (and size of the corners). Crowded boards get deeper tiles, so names keep their room. */
export const depthOf = (side: number) => 1.72 + Math.max(0, side - 9) * 0.05;
/** The whole board in tile widths: its height. With `wide`: its width. */
export const spanOf = (side: number, wide = 1) => side * wide + 2 * depthOf(side) + (side + 1) * GAP + 2 * KERB;
/** A board that is wider than high has wider squares in its upper and lower row, this many tile widths each; everything else stays as it is. */
export const wideOf = (side: number, width: number, height: number) => Math.max(1, 1 + ((width / height - 1) * spanOf(side)) / side);

/** Grid position (1-based). Payday is top-left; play runs clockwise: right, down, left, up. */
export type Edge = 'left' | 'top' | 'right' | 'bottom' | 'corner';
export function tileCell(side: number, index: number): { row: number; col: number; edge: Edge } {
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

export function tileBox(side: number, index: number, wide = 1): Box {
  const { row, col } = tileCell(side, index);
  const depth = depthOf(side);
  const start = (n: number, each: number) => KERB + (n === 1 ? 0 : depth + GAP + (n - 2) * (each + GAP));
  const size = (n: number, each: number) => (n === 1 || n === side + 2 ? depth : each);
  return { x: start(col, wide), y: start(row, 1), w: size(col, wide), h: size(row, 1) };
}

/** The round picture of what can be bought, with its rim. Its centre is on the inner edge of the ring. */
export const COIN = 0.54;
/** Depth of the picture on all other tiles, with its margins. */
export const WINDOW = 0.62;
/** Up to this height (px) a board has pictures only (board.css). */
export const SMALL = 560;
/** Share of the lift corner that belongs to the people on the stairs. */
export const STAIRS = 0.29;
