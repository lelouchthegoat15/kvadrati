// Two dice on the wet ground. dice/stage.ts throws and draws them; where that is impossible, or motion is unwelcome, cubes made of CSS do the job.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Game } from '../../../shared/types.ts';
import { useStore } from '../store.ts';
import { createStage, type Stage } from './dice/stage.ts';
import { spanOf, tileBox, wideOf } from './geometry.ts';

const PIPS: Record<number, number[]> = {
  1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};
/** Rotation that turns a value towards the viewer. */
const FACING: Record<number, [number, number]> = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };

/** What the lamp throws on the dice: warm light on my turn, otherwise dimmer and in the colour of whoever plays. */
const lightOf = (tint: string | null) => {
  if (!tint) return { lamp: [2.05, 1.42, 0.76], dusk: [0.11, 0.19, 0.27], power: 0.82 };
  const c = [1, 3, 5].map((i) => (parseInt(tint.slice(i, i + 2), 16) / 255) ** 2.2), most = Math.max(...c);
  return { lamp: c.map((v) => 0.42 + (0.85 * v) / most), dusk: [0.12, 0.2, 0.28], power: 0.66 };
};

export function Dice({ game, tint, away }: { game: Game; tint: string | null; away: boolean }) {
  const { n, d, rolling } = useStore((s) => s.fx.dice);
  const { board, state } = game;
  const last = state.dice;
  const [seen, setSeen] = useState({ n, last, shown: last ?? d }); // whatever changed last: a roll on the screen, or the state of the game
  if (seen.n !== n || seen.last !== last) setSeen({ n, last, shown: seen.n !== n ? d : last ?? d });
  const [left, right] = seen.shown;
  const [flat, setFlat] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const zone = useRef<HTMLDivElement>(null);
  const picture = useRef<{ canvas: HTMLCanvasElement; stage: Stage; place: () => void } | null>(null);
  const thrown = useRef(n);

  useEffect(() => { // one picture for the whole game
    if (flat) return;
    const box = zone.current!, canvas = document.createElement('canvas'), stage = createStage(canvas, (works) => setFlat(!works));
    if (!stage) return setFlat(true);
    box.append(canvas);
    const place = () => {
      const at = box.getBoundingClientRect(), whole = box.closest('.bd')!.getBoundingClientRect(), yard = box.parentElement!.getBoundingClientRect();
      if (!at.height) return;
      Object.assign(canvas.style, { left: `${whole.left - yard.left}px`, top: `${whole.top - yard.top}px`, width: `${whole.width}px`, height: `${whole.height}px` });
      stage.place(at.left + at.width / 2 - whole.left, at.top + at.height / 2 - whole.top, at.height / 1.9);
    };
    const watch = new ResizeObserver(place);
    watch.observe(box);
    watch.observe(box.closest('.bd')!);
    picture.current = { canvas, stage, place };
    return () => { watch.disconnect(); stage.stop(); canvas.remove(); picture.current = null; };
  }, []);
  useLayoutEffect(() => picture.current?.place()); // whatever stands above the dice may have come or gone
  useEffect(() => picture.current?.stage.light(lightOf(tint)), [tint]);
  useEffect(() => {
    const now = picture.current;
    if (thrown.current === n) return now?.stage.rest([left, right]);
    thrown.current = n;
    const { clientWidth: w = 0, clientHeight: h = 0 } = now?.canvas ?? {}, k = h / spanOf(board.side), tile = tileBox(board.side, state.players[state.turn].pos, h ? wideOf(board.side, w, h) : 1);
    now?.stage.roll([left, right], (tile.x + tile.w / 2) * k, (tile.y + tile.h / 2) * k); // from where the player stands
  }, [n, left, right]);

  return (
    <div className={`bd-dice ${rolling ? 'rolling' : ''} ${left === right ? 'twins' : ''}`} role="img" aria-label={`${left} + ${right}`} hidden={away} ref={zone}>
      {/* the key restarts the animation on every roll */}
      {flat && <span className="bd-cubes"><Die key={`a${n}`} value={left} turns={2} /><Die key={`b${n}`} value={right} turns={3} /></span>}
    </div>
  );
}

function Die({ value, turns }: { value: number; turns: number }) {
  const [x, y] = FACING[value];
  return (
    <span className="bd-die-throw">
      <span className="bd-die" style={{ '--rx': `${x}deg`, '--ry': `${y}deg`, '--turn': `${turns * 360}deg` } as CSSProperties}>
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <span key={face} className={`f${face}`}>
            {Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[face].includes(i) ? 'on' : ''} />)}
          </span>
        ))}
      </span>
    </span>
  );
}
