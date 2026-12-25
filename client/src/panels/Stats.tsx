// What the game has counted, written by hand on one sheet of squared paper: four numbers, a chart, a table.
import { ChartLine } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { netWorth } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Game, type PlayerState, type PlayerStats } from '../../../shared/types.ts';
import { openModal, serverNow, useGame, useL, useMoney, useName, useT } from '../store.ts';
import { Badge, Button, Modal, Select, Who } from '../ui/index.tsx';
import './stats.css';

const worthOf = (game: Game, p: PlayerState) => (p.out ? 0 : netWorth(game, p.id));
/** Best first: final places once they are known, net worth until then. */
export const ranking = (game: Game) => Object.values(game.state.players).sort((a, b) =>
  (a.place ?? 0) - (b.place ?? 0) || worthOf(game, b) - worthOf(game, a));

const lasted = ({ state }: Game) => { const all = Math.max(1, Math.round(((state.endedAt ?? serverNow()) - state.startedAt) / 60_000)); return [Math.floor(all / 60), all % 60]; };
/** "47 min", "1 h 12 min" */
export function playTime(game: Game, L: (en: string, ka: string) => string) {
  const [h, m] = lasted(game);
  return h ? L(`${h} h ${m} min`, `${h} სთ ${m} წთ`) : L(`${m} min`, `${m} წუთი`);
}

/** How long somebody who went bankrupt was in the game. */
export const stayed = (p: PlayerState, L: (en: string, ka: string) => string) => (p.out ? L(`${p.outRound} ${p.outRound === 1 ? 'round' : 'rounds'}`, `${p.outRound} წრე`) : null);

/** Right column while the board is looked at after the game. The places are in the list of players above. */
export function StatsPanel(_: object) {
  const L = useL();
  return <Button kind="dark" className="gs-open" onClick={() => openModal({ kind: 'stats' })}><ChartLine />{L('Statistics', 'სტატისტიკა')}</Button>;
}

type Column = keyof PlayerStats | 'worth';

export function StatsModal({ onClose }: { onClose: () => void }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const game = useGame();
  const [hot, setHot] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null); // the round pointed at in the chart
  const [picked, setPicked] = useState<Column>('worth'); // phones show one column at a time
  if (!game) return null;
  const { state, board } = game;
  const list = ranking(game);
  const [h, m] = lasted(game);
  const sold = Object.keys(state.owned).length;
  const facts: [number, string][][] = [
    h ? [[h, L('h', 'სთ')], [m, L('min', 'წთ')]] : [[m, L(m === 1 ? 'minute' : 'minutes', 'წუთი')]],
    [[state.round, L(state.round === 1 ? 'round' : 'rounds', 'წრე')]],
    [[state.turnNo, L(state.turnNo === 1 ? 'turn' : 'turns', 'სვლა')]],
    [[sold, L(sold === 1 ? 'square sold' : 'squares sold', 'ნაყიდი უჯრა')]],
  ];
  const last = state.history.length - 1;
  const shown = at === null || at > last ? last : at;
  // name, key, is it money, is having the most of it bad news
  const columns: [string, Column, boolean, boolean][] = [
    [L(`Net worth, round ${shown}`, `ქონება, წრე ${shown}`), 'worth', true, false], // on wide screens it stands in the chart
    [L('Rent earned', 'მიღებული ქირა'), 'rentEarned', true, false],
    [L('Rent paid', 'გადახდილი ქირა'), 'rentPaid', true, true],
    [L('Taxes', 'გადასახადი'), 'taxesPaid', true, true],
    [L('Bought', 'იყიდა'), 'bought', false, false],
    [L('Floors', 'სართული'), 'built', false, false],
    [L('Deals', 'გარიგება'), 'trades', false, false],
    [L('Stuck', 'გაიჭედა'), 'timesStuck', false, true],
    [L('Laps', 'შემოვლა'), 'laps', false, false],
  ];
  const value = (p: PlayerState, key: Column) => (key === 'worth' ? state.history[shown]?.worth[p.id] ?? 0 : p.stats[key]);
  const tops = columns.map(([, key]) => { const top = Math.max(...list.map((p) => value(p, key))); return top > 0 && list.filter((p) => value(p, key) === top).length < 3 ? top : -1; });
  const mark = (key: Column) => `${key === 'worth' ? 'worth' : ''} ${key === picked ? 'picked' : ''}`;
  const visits = Object.entries(state.visits).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return (
    <Modal paper width={1040} className="gs" title={L('Statistics', 'სტატისტიკა')} onClose={onClose}>
      <p className="gs-facts num">{facts.map((parts) => <span key={parts[0][1]}>{parts.map(([n, unit]) => <Fragment key={unit}><b>{n}</b> {unit} </Fragment>)}</span>)}</p>

      <h3>{L('Net worth by round', 'ქონება წრეების მიხედვით')}</h3>
      <WorthChart game={game} hot={hot} onHot={setHot} shown={shown} onShow={setAt} />

      <Select label={L('What to compare', 'რას ვადარებთ')} value={picked} options={columns.map(([label, key]) => ({ value: key, label }))} onChange={setPicked} />
      <table className="gs-table num">
        <thead><tr><th>{L('Player', 'მოთამაშე')}</th>{columns.map(([name, key]) => <th key={key} className={mark(key)}>{name}</th>)}</tr></thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id} className={hot === p.id ? 'hot' : ''} onMouseEnter={() => setHot(p.id)} onMouseLeave={() => setHot(null)}>
              <th scope="row"><Who id={p.id} size={26} /></th>
              {columns.map(([, key, money, bad], i) => {
                const n = value(p, key);
                return <td key={key} className={`${mark(key)} ${n ? '' : 'zero'}`}><span className={n === tops[i] ? `gs-ring ${bad ? 'bad' : ''}` : ''}>{money ? M(n) : n}</span></td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="gs-note">
        {L('Circled: the most. Red is nothing to be proud of.', 'შემოხაზულია ყველაზე მეტი. წითელი საამაყო არ არის.')}
        {visits.length > 0 && <span>{L('Most visited', 'ყველაზე ხშირად სტუმრობდნენ')}: {visits.map(([i, n]) => `${T(board.tiles[Number(i)].name)} (${n})`).join(', ')}</span>}
      </p>
    </Modal>
  );
}

/** 0, 500, 1000... : at most five round steps that cover `max`. */
function ticks(max: number) {
  const rough = Math.max(max, 100) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((s) => s * unit >= rough)! * unit;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

function WorthChart({ game, hot, onHot, shown, onShow }: { game: Game; hot: string | null; onHot: (id: string | null) => void; shown: number; onShow: (round: number | null) => void }) {
  const N = useName();
  const L = useL();
  const M = useMoney();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const { history } = game.state; // [0] is the money at the start, [n] the state after round n
  const players = Object.values(game.state.players);
  const phone = width < 560;
  const height = phone ? 250 : Math.max(230, Math.min(320, innerHeight * 0.34), players.length * 23);
  const marks = ticks(Math.max(...history.flatMap((h) => Object.values(h.worth)), 0));
  const pad = { left: phone ? 40 : M(marks.at(-1)!).length * 9 + 8, right: phone ? 16 : 262, top: 14, bottom: 30 };
  const x = (i: number) => pad.left + (i / Math.max(1, history.length - 1)) * (width - pad.left - pad.right);
  const y = (v: number) => height - pad.bottom - (Math.max(0, v) / marks.at(-1)!) * (height - pad.top - pad.bottom);

  // A bankrupt player's line ends at zero, in the round it happened.
  const lines = players.map((p) => ({ p, points: history.slice(0, (p.outRound ?? history.length) + 1).map((h) => h.worth[p.id] ?? 0) }));
  // A face stands where a line ends, the bankrupt ones on the ground. Faces that would hide each other are stacked.
  const ends = lines.map(({ p, points }) => ({ p, x: x(points.length - 1), y: Math.min(y(points.at(-1) ?? 0), y(0) - 10) })).sort((a, b) => b.y - a.y);
  ends.forEach((e, i) => { while (ends.some((o, k) => k < i && Math.abs(o.x - e.x) < 18 && Math.abs(o.y - e.y) < 18)) e.y -= 6; });
  // Names on the right, next to where each line ends, pushed apart so they never overlap.
  const gap = Math.min(27, (height - 16) / players.length);
  const labels = lines.map((l) => ({ ...l, y: y(history.at(-1)?.worth[l.p.id] ?? 0) })).sort((a, b) => a.y - b.y || (a.p.place ?? 0) - (b.p.place ?? 0));
  labels.forEach((l, i) => { if (i) l.y = Math.max(l.y, labels[i - 1].y + gap); });
  labels.reverse().forEach((l, i) => { l.y = Math.min(l.y, i ? labels[i - 1].y - gap : height - 12); });

  const move = (clientX: number) => {
    const left = clientX - box.current!.getBoundingClientRect().left - pad.left;
    const i = Math.round((left / (width - pad.left - pad.right)) * (history.length - 1));
    onShow(Math.min(history.length - 1, Math.max(0, i)));
  };
  const every = Math.ceil(history.length / (phone ? 7 : 16));
  const faded = (p: PlayerState) => (hot && hot !== p.id ? 'faded' : '');

  return (
    <div ref={box} className="gs-chart num">
      {history.length < 2 ? <p>{L('The chart starts after the second round.', 'გრაფიკი მეორე წრის შემდეგ გამოჩნდება.')}</p> : width > 0 && (
        <svg
          width={width} height={height} role="img" aria-label={L('Net worth of every player by round', 'თითოეული მოთამაშის ქონება წრეების მიხედვით')}
          onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} onPointerLeave={() => { onShow(null); onHot(null); }}
        >
          <pattern id="gs-squares" width="10" height="10" x={pad.left} y={height - pad.bottom} patternUnits="userSpaceOnUse"><path d="M10 0H0V10" /></pattern>
          <rect x={pad.left} y={pad.top - 8} width={width - pad.left - pad.right} height={height - pad.top - pad.bottom + 8} fill="url(#gs-squares)" />
          {marks.map((v) => (
            <g key={v}><line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} className={v ? 'grid' : 'grid base'} /><text x={pad.left - 8} y={y(v) + 5} textAnchor="end">{phone ? (v >= 1000 ? `${v / 1000}K` : v) : M(v)}</text></g>
          ))}
          {history.map((_, i) => (i % every === 0 || i === shown) && (i === shown || Math.abs(x(i) - x(shown)) > 24) && (
            <text key={i} x={x(i)} y={height - 8} textAnchor="middle" className={i === shown ? 'now' : ''}>{i}</text>
          ))}
          <line x1={x(shown)} x2={x(shown)} y1={pad.top - 8} y2={height - pad.bottom} className="cross" />
          {[...lines].sort((a, b) => Number(a.p.id === hot) - Number(b.p.id === hot)).map(({ p, points }) => {
            const d = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
            return (
              <g key={p.id} className={faded(p)} onPointerEnter={() => onHot(p.id)}>
                <path d={d} className="hit" />
                <path d={d} className="ink" strokeWidth={hot === p.id ? 7 : 4.6} />
                <path d={d} className="line" strokeWidth={hot === p.id ? 4.4 : 2.6} stroke={PLAYER_COLORS[p.color]} />
                {shown < points.length && <circle cx={x(shown)} cy={y(points[shown])} r="5" fill={PLAYER_COLORS[p.color]} className="dot" />}
              </g>
            );
          })}
          {!phone && labels.map(({ p, y: top }) => <path key={p.id} className={`link ${faded(p)}`} d={p.out ? '' : `M${width - pad.right + 11} ${y(history.at(-1)!.worth[p.id] ?? 0)}L${width - pad.right + 21} ${top}`} />)}
          {ends.map((e) => (
            <foreignObject key={e.p.id} x={e.x - 11} y={e.y - 11} width="22" height="22" className={faded(e.p)} onPointerEnter={() => onHot(e.p.id)}><Badge token={e.p.token} color={e.p.color} size={18} /></foreignObject>
          ))}
          {!phone && labels.map(({ p, y: top }) => (
            <foreignObject key={p.id} x={width - pad.right + 24} y={top - 13} width={pad.right - 24} height="26" className={faded(p)}>
              <div className="gs-label" onPointerEnter={() => onHot(p.id)}><Badge token={p.token} color={p.color} size={20} /><span>{N(p)}</span><b>{M(history[shown].worth[p.id] ?? 0)}</b></div>
            </foreignObject>
          ))}
        </svg>
      )}
    </div>
  );
}
