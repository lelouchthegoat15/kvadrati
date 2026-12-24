// How a character gets along the board: one run in hops, slow to start and to stop, quick in between. Movement, lights and step sounds share this plan.

/** Times in ms from the start; `from` and `to` count squares along the way. */
export interface Hop { at: number; ms: number; from: number; to: number }

const MOST = 13; // hops; on a longer way each of them takes several squares
/** Into the lift: one long flight. */
export const FLIGHT = 1000;

export function planWalk(squares: number) {
  const n = Math.min(squares, MOST), pace = 226 - n * 6;
  let at = 0;
  const hops: Hop[] = Array.from({ length: n }, (_, i) => {
    const ms = Math.round(pace * (1 + 0.45 * Math.exp(-i / 0.8) + 0.75 * Math.exp((i + 1 - n) / 0.7)));
    at += ms;
    return { at: at - ms, ms, from: (i * squares) / n, to: ((i + 1) * squares) / n };
  });
  return { hops, ms: at };
}

/** When the walker is above square `k` of the way (0 = where it starts). */
export function timeAt({ hops }: ReturnType<typeof planWalk>, k: number) {
  const hop = hops.find((h) => k <= h.to + 1e-6)!;
  return hop.at + (hop.ms * (k - hop.from)) / (hop.to - hop.from);
}
