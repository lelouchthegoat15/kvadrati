// Small pieces shared by the game panels.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PLAYER_COLORS, type Board, type ImageRef, type LogItem, type OwnableTile, type Trade } from '../../../shared/types.ts';
import { useGame } from '../store.ts';
import { CREW, flatPath } from '../ui/faces.ts';
import '../board/papers.css';
import './wall.css';

/** Counts towards a new value instead of jumping to it. */
export function useCount(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 600));
      from.current = begin + (value - begin) * (1 - (1 - t) ** 3);
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    if (begin !== value) frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return Math.round(shown);
}

export const tileColor = (board: Board, tile: OwnableTile) =>
  tile.kind === 'property' ? board.groups[tile.group].color : tile.kind === 'airport' ? '#5d8c9b' : '#8b9a97';
export const tileImage = (tile: OwnableTile): ImageRef =>
  tile.image ?? { type: 'art', id: tile.kind === 'airport' ? 'airport' : 'power' };

/** Lets a word of `from` letters or more break where a syllable ends, if its label is too narrow. A word without such a place breaks anywhere. */
export const breakable = (name: string, from = 9) => name.replace(/-(?=\d)/g, '-\u2060').replace(new RegExp(`[^\\s-]{${from},}`, 'g'), (word) => word
  .replace(/(..[aeiouაეიოუ])(?=[^aeiouაეიოუ][aeiouაეიოუ]..)/gi, '$1\u00AD').replace(/[^\u00AD]{12}(?=[^\u00AD]{3})/g, '$&\u00AD'));

/** True for the first moment of a panel: what already hangs there keeps still, only what comes later drops in. */
export function useCalm() {
  const [calm, setCalm] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setCalm(false), 1000);
    return () => clearTimeout(t);
  }, []);
  return calm;
}

const RING = Array.from({ length: 81 }, (_, i) => [i % 9, Math.floor(i / 9)]).filter(([x, y]) => x % 8 === 0 || y % 8 === 0).map(([x, y]) => `M${x * 11 + 2.5} ${y * 11 + 2.5}h7v7h-7z`).join('');

/** How a player signs on paper: a rubber stamp in the player's colour, the face inside a ring of squares like the board. */
export function Seal({ id }: { id: string }) {
  const { token, color } = useGame()!.state.players[id];
  return (
    <svg className="pa-seal" viewBox="0 0 100 100" fill="currentColor" style={{ '--p': PLAYER_COLORS[color] } as CSSProperties} aria-hidden="true">
      <path d={RING} /><rect x="15.5" y="15.5" width="69" height="69" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path transform="translate(50 50) scale(4.4) translate(-6.5 -4)" d={flatPath(CREW[token].face)} />
    </svg>
  );
}

// ---------------------------------------------------------------- deals

/** The offer that took the place of this one. */
export const newerOffer = (trades: Trade[], log: LogItem[], id: string) =>
  [...trades, ...log.flatMap(({ ev }) => ('trade' in ev ? [ev.trade] : []))].find((t) => t.replaces === id);

/** What became of a deal. The log only goes back so far, older ones are just 'closed'. */
export function dealStatus(trades: Trade[], log: LogItem[], id: string): 'open' | 'agreed' | 'declined' | 'withdrawn' | 'answered' | 'lapsed' | 'closed' {
  if (trades.some((t) => t.id === id)) return 'open';
  if (newerOffer(trades, log, id)) return 'answered';
  for (const { ev } of log) {
    if (!('trade' in ev) || ev.trade.id !== id) continue;
    if (ev.e === 'trade') return 'agreed';
    if (ev.e === 'lapsed') return 'lapsed';
    if (ev.e === 'decline') return ev.p === ev.trade.from ? 'withdrawn' : 'declined';
  }
  return 'closed';
}
