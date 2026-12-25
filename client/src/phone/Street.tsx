// The squares of the board once more, in a row and large enough to read. The strip travels along with whoever moves.
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { Game } from '../../../shared/types.ts';
import { measures, TileView, useFaces } from '../board/BoardGrid.tsx';
import { pack } from '../board/crowd.ts';
import { depthOf } from '../board/geometry.ts';
import { planWalk } from '../board/walk.ts';
import { openTile, useStore } from '../store.ts';
import { Badge, calm } from '../ui/Badge.tsx';

const REPEAT = 8; // squares shown again at both ends, so that the strip has no beginning and no end
const GLIDE = 460; // ms to somebody else, when the turn passes on

/** On the pavement in front of a card, no wider than the card; in tile widths from its upper left corner. */
const pavement = (width: number, count: number) => { const deep = count > 2 ? 0.56 : 0.46; return pack({ x: 0.03, y: 2.19 - deep, w: width - 0.06, h: deep }, count, 0.4); };

export function Street({ game }: { game: Game }) {
  const { board, state } = game, n = board.tiles.length;
  const face = useFaces(board);
  const pos = useStore((s) => s.fx.pos);
  const walk = useStore((s) => s.fx.walk);
  const tile = useStore((s) => s.tile);
  const mood = useStore((s) => s.fx.mood);
  const strip = useRef<HTMLDivElement>(null);
  const runner = useRef<HTMLSpanElement>(null);
  const where = (id: string) => pos[id] ?? state.players[id].pos;
  const here = where(state.turn);
  const running = walk?.how === 'walk' ? walk : null;
  const rest = useRef(here);

  /** Scrolls so that square `k` is in the middle; k may lie between two squares or beyond the ends. */
  const show = (k: number) => {
    const el = strip.current!, slot = REPEAT + (((k % n) + n) % n), a = Math.floor(slot);
    const middle = (card: Element) => (card as HTMLElement).offsetLeft + (card as HTMLElement).offsetWidth / 2;
    el.scrollLeft = middle(el.children[a]) * (1 - slot + a) + middle(el.children[a + 1]) * (slot - a) - el.clientWidth / 2;
  };
  /** The square that is in the middle now; somebody may have pushed the strip by hand. */
  const shown = () => {
    const el = strip.current!, x = el.scrollLeft + el.clientWidth / 2;
    return [...el.children].findIndex((card) => (card as HTMLElement).offsetLeft + (card as HTMLElement).offsetWidth > x) - REPEAT;
  };

  useLayoutEffect(() => { // the cards grow and shrink with the screen
    const watch = new ResizeObserver(() => show(rest.current));
    watch.observe(strip.current!);
    return () => watch.disconnect();
  }, [n]);

  useEffect(() => {
    rest.current = here;
    if (calm()) { show(here); return; }
    const near = (index: number, from: number) => from + ((((index - from) % n) + n * 1.5) % n) - n / 2; // the short way round
    const way = [near(shown(), 0)];
    for (const index of running?.path ?? [here]) way.push(near(index, way.at(-1)!));
    const plan = running && planWalk(running.path.length), ms = plan?.ms ?? GLIDE, start = performance.now();
    let frame = requestAnimationFrame(function run(now) {
      const t = now - start;
      if (t >= ms) { show(here); runner.current!.style.translate = ''; return; }
      const { at, ms: long, from, to } = plan ? plan.hops.find((h) => t < h.at + h.ms)! : { at: 0, ms, from: 0, to: 1 };
      const part = Math.max(0, t - at) / long, k = from + (to - from) * part * part * (3 - 2 * part), a = Math.floor(k);
      show(way[a] + (way[Math.min(a + 1, way.length - 1)] - way[a]) * (k - a));
      if (plan) runner.current!.style.translate = `0 ${-18 * Math.sin(Math.PI * part)}px`;
      frame = requestAnimationFrame(run);
    });
    return () => cancelAnimationFrame(frame);
  }, [running?.id, here, n]);

  const runs = running && state.players[running.p];
  return (
    <div className="ph-street" style={measures(board.side)}>
      <div ref={strip}>
        {Array.from({ length: n + 2 * REPEAT }, (_, k) => {
          const index = (k - REPEAT + n) % n, square = board.tiles[index];
          const guests = state.order.map((id) => state.players[id]).filter((p) => !p.out && where(p.id) === index && p !== runs);
          const { size, spots } = guests.length ? pavement(index % (board.side + 1) ? 1 : depthOf(board.side), guests.length) : { size: 0, spots: [] };
          return (
            <div key={k} className={`ph-card ${index === here && !runs ? 'here' : ''}`} inert={k < REPEAT || k >= n + REPEAT}>
              <TileView tile={square} side={board.side} strip="top" {...face(square)} selected={tile === index} enough={0.23} onTile={openTile} />
              {guests.map((p, i) => (
                <span key={p.id} className="ph-guest" style={{ '--x': spots[i].x, '--y': spots[i].y, '--ball': size } as CSSProperties}><Badge token={p.token} color={p.color} size="100%" mood={mood[p.id]} alive={p.id === state.turn} /></span>
              ))}
            </div>
          );
        })}
      </div>
      <span className="ph-runner" ref={runner} hidden={!runs}>{runs && <Badge token={runs.token} color={runs.color} size="100%" way=">" />}</span>
    </div>
  );
}
