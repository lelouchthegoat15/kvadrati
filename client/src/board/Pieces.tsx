// The players' pieces, and money floating up from them. A layer over the whole board.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PLAYER_COLORS, type Board, type Game } from '../../../shared/types.ts';
import { useMoney, useName, useStore, type Fx } from '../store.ts';
import { Badge, calm } from '../ui/Badge.tsx';
import { useShape } from './BoardGrid.tsx';
import { standing, type Ground } from './crowd.ts';
import { SMALL, spanOf, tileBox, tileCell } from './geometry.ts';
import { FLIGHT, planWalk, timeAt } from './walk.ts';

interface Spot { x: number; y: number; size: number; crowd: number }

/** Where people can stand on this board. `unit`: a tile width in pixels; nobody gets smaller than 14 of them, as long as there is room. */
const groundOf = (board: Board, wide: number, unit: number): Ground => ({ side: board.side, wide, lift: board.corners.lift, ball: Math.max(0.54, 14 / unit), small: unit * spanOf(board.side) <= SMALL });
/** So far from the inner edge the words of a square begin, or its picture where it has no words. */
function reachOf(board: Board, small: boolean, tile: number) {
  if (small) return 0.4;
  if (['left', 'right'].includes(tileCell(board.side, tile).edge)) return 0.27;
  return ['card', 'tax'].includes(board.tiles[tile].kind) ? 0.05 : 0.33;
}

/** Works out where everybody stands. Without `skip`: somebody who has not arrived yet. */
function placePieces(board: Board, ground: Ground, game: Game, walking: Record<string, number>, caught?: string, skip?: string) {
  const crowds = new Map<string, string[]>();
  for (const id of Object.keys(game.state.players)) { // as they are drawn: whoever stands in front comes later
    const player = game.state.players[id];
    if (player.out || id === skip) continue;
    const pos = walking[id] ?? player.pos;
    const key = `${pos}|${pos === ground.lift && (player.stuck !== null || id === caught) ? 1 : 0}`;
    crowds.set(key, [...(crowds.get(key) ?? []), id]);
  }
  const places = new Map<string, Spot>(), keys = [...crowds.keys()];
  standing(ground, keys.map((key) => ({ tile: parseInt(key), count: crowds.get(key)!.length, stuck: key.endsWith('1'), reach: reachOf(board, ground.small, parseInt(key)) }))).forEach(({ size, spots }, i) => {
    const ids = crowds.get(keys[i])!, inRows = [...spots].sort((a, b) => a.y - b.y || a.x - b.x);
    ids.forEach((id, k) => places.set(id, { ...inRows[k], size, crowd: ids.length }));
  });
  return places;
}

/** Where somebody alone stands on this square. */
const middle = (board: Board, ground: Ground, tile: number) => standing(ground, [{ tile, count: 1, reach: reachOf(board, ground.small, tile) }])[0].spots[0];

export function Pieces({ game }: { game: Game }) {
  const M = useMoney();
  const walking = useStore((s) => s.fx.pos);
  const walk = useStore((s) => s.fx.walk);
  const floats = useStore((s) => s.fx.floats);
  const { board, state } = game;
  const layer = useRef<HTMLDivElement>(null);
  const { unit, wide } = useShape(layer, board.side), ground = groundOf(board, wide, unit);
  const [near, setNear] = useState(0); // the walk that is about to end: now the others make room
  useEffect(() => {
    if (!walk) return;
    const timer = setTimeout(() => setNear(walk.id), (walk.how === 'lift' ? FLIGHT : planWalk(walk.path.length).ms) - 340);
    return () => clearTimeout(timer);
  }, [walk?.id]);
  const caught = walk?.how === 'lift' ? walk.p : undefined;
  const places = placePieces(board, ground, game, walking, caught);
  const before = walk && near !== walk.id && !calm() ? placePieces(board, ground, game, walking, caught, walk.p) : places;
  return (
    <div className="bd-pieces" ref={layer} style={{ '--n': spanOf(board.side) } as CSSProperties}>
      {walk && <Trail key={walk.id} board={board} wide={wide} walk={walk} color={PLAYER_COLORS[state.players[walk.p].color]} />}
      {Object.keys(state.players).map((id) => {
        const spot = (walk?.p === id ? places : before).get(id);
        return spot && <Piece key={id} id={id} spot={spot} board={board} ground={ground} walk={walk?.p === id ? walk : null} active={state.turn === id && state.phase !== 'over'} />;
      })}
      {floats.map((f) => {
        const spot = (walk?.p === f.p ? places : before).get(f.p);
        const row = floats.filter((g) => g.p === f.p && g.id < f.id).length;
        return spot && (
          <span key={f.id} className={`bd-float num ${f.amount > 0 ? 'plus' : 'minus'} ${spot.y < 2 ? 'drop' : ''}`} style={{ ...at(spot), '--row': row } as CSSProperties}>
            <b>{f.amount > 0 ? '+' : ''}{M(f.amount)}</b>
          </span>
        );
      })}
    </div>
  );
}

const at = (spot: Spot) => ({ '--x': spot.x, '--y': spot.y, '--s': spot.size }) as CSSProperties;

type Walk = NonNullable<Fx['walk']>;

/** Every square lights up under the walker, the last one longest. */
function Trail({ board, wide, walk: { path, how }, color }: { board: Board; wide: number; walk: Walk; color: string }) {
  const plan = planWalk(path.length);
  return path.map((tile, i) => {
    const last = i === path.length - 1, { x, y, w, h } = tileBox(board.side, tile, wide);
    const style = { '--c': color, '--x': x, '--y': y, '--w': w, '--h': h, animationDelay: `${(how === 'lift' ? FLIGHT : timeAt(plan, i + 1)) - 60}ms` } as CSSProperties;
    return <i key={i} className={`bd-step ${last ? 'last' : ''}`} style={style} />;
  });
}

const move = (y: number, deg: number, w: number, h: number) => `translateY(${y}%) rotate(${deg}deg) scale(${w}, ${h})`;
/** Coming to rest after the last hop, and what it does to the shadow and to the thing on the head. */
const SETTLE = 460;
const LAND: Keyframe[] = [
  { transform: move(0, 0, 1.27, 0.68), easing: 'ease-out' }, { transform: move(-9, 0, 0.9, 1.13), offset: 0.26, easing: 'ease-in-out' }, { transform: move(0, 0, 1.09, 0.91), offset: 0.5, easing: 'ease-in-out' },
  { transform: move(-1, 0, 0.97, 1.03), offset: 0.74, easing: 'ease-in-out' }, { transform: move(0, 0, 1, 1) },
];
const NOD: Keyframe[] = [{ transform: 'none', easing: 'ease-out' }, { transform: 'translateY(-15%) rotate(7deg)', offset: 0.3, easing: 'ease-in' }, { transform: 'none', offset: 0.55 }, { transform: 'translateY(-4%) rotate(-3deg)', offset: 0.75 }, { transform: 'none' }];

/** One hop as body keyframes: pushes off, flies in an arc leaning forwards, touches down. */
const hop = (at: number, ms: number, high: number, deg: number, before: number): (Keyframe & { at: number })[] => [
  { at, transform: move(0, before / 2, 1.17, 0.8), easing: 'ease-out' },
  { at: at + ms * 0.16, transform: move(-high * 0.54, deg, 0.93, 1.1), easing: 'cubic-bezier(0.33, 0.67, 0.67, 1)' },
  { at: at + ms * 0.5, transform: move(-high, deg, 1, 1), easing: 'cubic-bezier(0.33, 0, 0.67, 0.33)' },
  { at: at + ms * 0.84, transform: move(-high * 0.54, deg * 0.7, 0.95, 1.08), easing: 'ease-in' },
];
const timed = (frames: (Keyframe & { at: number })[], ms: number) => frames.map(({ at, ...frame }) => ({ ...frame, offset: at / ms }));

/** What a character does while it waits. */
const FIDGETS: [Keyframe[], number][] = [
  [[{ transform: 'none' }, { transform: move(0, 0, 1.1, 0.88), offset: 0.2 }, { transform: move(-20, 0, 0.96, 1.05), offset: 0.48 }, { transform: move(0, 0, 1.1, 0.9), offset: 0.76 }, { transform: 'none' }], 620],
  [[{ transform: 'none' }, { transform: 'rotate(-9deg)', offset: 0.25 }, { transform: 'rotate(-9deg)', offset: 0.4 }, { transform: 'rotate(8deg)', offset: 0.65 }, { transform: 'none' }], 1300],
  [[{ transform: 'none' }, { transform: move(0, 0, 0.93, 1.09), offset: 0.4 }, { transform: move(0, 0, 1.06, 0.94), offset: 0.7 }, { transform: 'none' }], 1100],
];

function Piece({ id, spot, board, ground, walk, active }: { id: string; spot: Spot; board: Board; ground: Ground; walk: Walk | null; active: boolean }) {
  const N = useName();
  const player = useStore((s) => s.room?.game?.players[id]);
  const mood = useStore((s) => s.fx.mood[id]);
  const dim = useStore((s) => !!s.spot && s.spot !== id);
  const [way, setWay] = useState('');
  const place = useRef<HTMLSpanElement>(null), body = useRef<HTMLSpanElement>(null), shade = useRef<HTMLElement>(null);
  const before = useRef(spot);

  useLayoutEffect(() => {
    if (!walk || calm()) return;
    const from = before.current, points = [from, ...walk.path.slice(0, -1).map((tile) => middle(board, ground, tile)), spot];
    const spots = points.map(({ x, y }) => `calc(var(--u) * ${x}) calc(var(--u) * ${y})`);
    const gear = body.current!.querySelector('.ui-toy > i')!;
    if (walk.how === 'lift') {
      place.current!.animate(spots.map((translate) => ({ translate })), { duration: FLIGHT, easing: 'cubic-bezier(0.4, 0.1, 0.6, 0.9)' });
      shade.current!.animate([{ transform: 'none' }, { transform: 'scale(0.35)', opacity: 0.2 }, { transform: 'none' }], FLIGHT);
      body.current!.animate([
        { transform: move(0, 0, 1.2, 0.74), easing: 'ease-out' }, { transform: move(-90, 60, 0.92, 1.1), offset: 0.2, easing: 'cubic-bezier(0.33, 0.67, 0.67, 1)' },
        { transform: move(-190, 190, 1, 1), offset: 0.52, easing: 'cubic-bezier(0.33, 0, 0.67, 0.33)' }, { transform: move(0, 360, 1.27, 0.68) },
      ], FLIGHT);
      body.current!.animate(LAND, { duration: SETTLE, delay: FLIGHT });
      gear.animate(NOD, { duration: SETTLE, delay: FLIGHT });
      return;
    }
    const plan = planWalk(walk.path.length), { hops, ms } = plan, last = hops.length - 1;
    const wayOf = (i: number) => { // of the hop: where it leads on the screen
      const a = points[Math.floor(hops[i].from + 1e-6)], b = points[Math.min(points.length - 1, Math.ceil(hops[i].to - 1e-6))];
      return Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? '>' : '<') : b.y > a.y ? 'v' : '^';
    };
    const lean = hops.map((_, i) => ({ '>': 9, '<': -9, v: 0, '^': 0 })[wayOf(i)]! + (i % 2 ? 4 : -4));
    place.current!.animate(spots.map((translate, k) => ({
      translate, offset: timeAt(plan, k) / ms,
      easing: k === 0 ? (last ? 'cubic-bezier(0.4, 0.2, 0.75, 0.75)' : 'cubic-bezier(0.4, 0.1, 0.5, 0.95)') : k === points.length - 2 ? 'cubic-bezier(0.25, 0.25, 0.6, 0.95)' : 'linear',
    })), ms);
    const high = (i: number) => (hops[i].to - hops[i].from > 1.5 || i === last ? 66 : 46);
    body.current!.animate([
      ...timed(hops.flatMap((h, i) => hop(h.at, h.ms, high(i), lean[i], lean[i - 1] ?? 0)), ms), { transform: move(0, 0, 1.27, 0.68), offset: 1 },
    ], ms);
    shade.current!.animate([
      ...timed(hops.flatMap((h) => [{ at: h.at, transform: 'scale(1.06)', opacity: 1, easing: 'ease-out' }, { at: h.at + h.ms / 2, transform: 'translate(14%, 10%) scale(0.62)', opacity: 0.45, easing: 'ease-in' }]), ms), { transform: 'scale(1.1)', opacity: 1, offset: 1 },
    ], ms);
    gear.animate([ // lags behind: floats at the top of every hop
      ...timed(hops.flatMap((h, i) => [{ at: h.at, transform: 'none', easing: 'ease-out' }, { at: h.at + h.ms * 0.55, transform: `translateY(-8%) rotate(${-lean[i] * 0.6}deg)`, easing: 'ease-in' }]), ms), { transform: 'none', offset: 1 },
    ], ms);
    body.current!.animate(LAND, { duration: SETTLE, delay: ms });
    gear.animate(NOD, { duration: SETTLE, delay: ms });
    // The eyes look where it goes.
    const looks = hops.map((h, i) => (i && wayOf(i) === wayOf(i - 1) ? 0 : setTimeout(() => setWay(wayOf(i)), h.at)));
    looks.push(setTimeout(() => setWay(''), ms + 120));
    return () => { looks.forEach(clearTimeout); setWay(''); };
  }, [walk?.id]);
  useLayoutEffect(() => { before.current = spot; });

  useEffect(() => {
    if (calm()) return;
    let timer = 0;
    const next = () => {
      timer = window.setTimeout(() => {
        const [frames, ms] = FIDGETS[Math.floor(Math.random() * FIDGETS.length)];
        if (!body.current?.getAnimations().some((a) => !(a instanceof CSSAnimation))) body.current?.animate(frames, { duration: ms, easing: 'ease-in-out' });
        next();
      }, 3500 + Math.random() * 9000);
    };
    next();
    return () => clearTimeout(timer);
  }, []);

  if (!player) return null;
  const style = { ...at(spot), '--glow': spot.crowd > 1 ? 1.35 : 1.9, '--c': PLAYER_COLORS[player.color] } as CSSProperties;
  return (
    <span ref={place} className={`bd-piece ${active ? 'active' : ''} ${walk ? 'walking' : ''} ${dim ? 'dim' : ''}`} style={style} title={N(player)}>
      <i ref={shade} />
      <span ref={body}><Badge token={player.token} color={player.color} size="var(--px)" alive way={way} mood={mood ?? (player.away ? 'rest' : undefined)} /></span>
    </span>
  );
}
