// The blueprint in the courtyard: the whole board drawn as one street. Every city is a house, as tall as its price;
// a set is a block of houses that can be dragged to another place.
import { Check, MoveHorizontal } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Board } from '../../../shared/types.ts';
import { spanOf, tileBox, type Box } from '../board/geometry.ts';
import { useL, useMoney, useMySeat } from '../store.ts';
import { Img } from '../ui/index.tsx';
import { dropOn, setDrag, type Desk } from './draft.ts';
import { useText } from './fields.tsx';

/** Which of the four roofs a house gets: the same one wherever it stands. */
const roofOf = (id: string) => [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4;

export function Plan({ desk, ready }: { desk: Desk; ready: boolean }) {
  const L = useL();
  const T = useText();
  const M = useMoney();
  const me = useMySeat();
  const { draft, board, sel, hand, arriving, lit, select } = desk;
  const { groups } = draft;
  const name = T(draft.name) || L('No name yet', 'ჯერ უსახელოა');
  const prices = new Map(board.tiles.flatMap((t) => (t.kind === 'property' ? [[t.id, t.price] as const] : [])));
  const dearest = Math.max(440, ...prices.values());
  const step = dearest < 600 ? 100 : dearest < 1200 ? 250 : 500;
  const height = (price: number) => `${14 + (86 * price) / dearest}%`;

  return (
    <div className={`st-plan ${hand ? 'moving' : ''}`}>
      <i className="st-tape a" /><i className="st-tape b" /><i className="st-tape c" /><i className="st-tape d" />
      <header>
        <Img image={draft.image} />
        <div>
          <h2 className={name.length > 20 ? 'long' : ''}>{name}</h2>
          <p>{L('Tap a square to change it', 'დააჭირე უჯრას და შეცვალე')}</p>
        </div>
      </header>
      <div className="st-street" aria-hidden>
        {Array.from({ length: Math.floor(dearest / step) }, (_, i) => (i + 1) * step).map((price) => (
          <span key={price} className="st-level num" style={{ bottom: height(price) }}>{M(price)}</span>
        ))}
        <div className="st-blocks">
          {groups.map((g) => (
            <div
              key={g.id} className={`st-block ${hand?.id === g.id ? 'dragged' : ''} ${lit === g.id || (sel?.kind === 'set' && sel.id === g.id) ? (arriving ? 'here' : 'lit') : ''}`}
              style={{ '--g': g.color, '--houses': g.cities.length } as CSSProperties}
              {...setDrag(desk, g)} {...dropOn(desk, g)} onMouseEnter={() => desk.light(g.id)} onMouseLeave={() => desk.light(null)}
            >
              {g.cities.map((c) => {
                const price = prices.get(c.id) ?? c.price ?? 0;
                return (
                  <button
                    key={c.id} type="button" tabIndex={-1} title={prices.has(c.id) ? `${T(c.name)}, ${M(price)}` : L(`${T(c.name)}: no room for it`, `${T(c.name)}: არ დაეტია`)}
                    className={`r${roofOf(c.id)} ${prices.has(c.id) ? '' : 'off'} ${sel?.kind === 'city' && sel.id === c.id ? 'on' : ''}`}
                    style={{ height: height(price) }} onClick={() => select({ kind: 'city', id: c.id })}
                  />
                );
              })}
              <button type="button" tabIndex={-1} className={`st-sign ${g.image.type}`} title={T(g.name)} aria-label={T(g.name)} onClick={() => select({ kind: 'set', id: g.id })}><Img image={g.image} /></button>
            </div>
          ))}
        </div>
      </div>
      {groups.length > 1 && <p className="st-axis"><span>{L('cheap', 'იაფი')}</span><span><MoveHorizontal />{L('drag the houses', 'გადაათრიე სახლები')}</span><span>{L('dear', 'ძვირი')}</span></p>}
      <dl className="st-stampbox">
        <div><dt>{L('Drawn by', 'დახაზა')}</dt><dd>{me?.name ?? '—'}</dd></div>
        <div><dt>{L('Scale', 'მასშტაბი')}</dt><dd>{L('by eye', 'თვალზომით')}</dd></div>
        <div className={ready ? 'good' : 'bad'}>
          <dt>{L('Check', 'შემოწმება')}</dt>
          <dd>{ready ? <><Check />{L('ready to play', 'მზადაა სათამაშოდ')}</> : L('not ready yet', 'ჯერ არ არის მზად')}</dd>
        </div>
      </dl>
      {arriving && <p className="st-here">{L('Drop it here', 'აქ ჩააგდე')}</p>}
    </div>
  );
}

/** One turn and a bit with a red pencil. */
const loop = ({ x, y, w, h }: Box) => Array.from({ length: 50 }, (_, i) => {
  const a = -2.2 + i * 0.146;
  const k = 0.57 + i * 0.0018;
  return `${i ? 'L' : 'M'}${(x + w / 2 + Math.cos(a) * w * k).toFixed(3)} ${(y + h / 2 + Math.sin(a) * h * k).toFixed(3)}`;
}).join('');

/** Drawn over the ring: red pencil around the squares with a mistake, light around the squares of one set. */
export function Marks({ board, wrong, lit }: { board: Board; wrong: number[]; lit: number[] }) {
  const span = spanOf(board.side);
  return (
    <svg className="st-marks" viewBox={`0 0 ${span} ${span}`} aria-hidden>
      {lit.map((i) => { const { x, y, w, h } = tileBox(board.side, i); return <rect key={i} x={x} y={y} width={w} height={h} rx={0.07} />; })}
      {wrong.map((i) => <path key={i} d={loop(tileBox(board.side, i))} pathLength={1} />)}
    </svg>
  );
}
