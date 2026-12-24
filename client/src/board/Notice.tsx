// The paper notice on the entrance door: a whole sheet for a moment when it goes up, then small, taped to the corner of the courtyard.
import { Banknote, Hammer, House, Plane, RotateCw, Zap, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { NOTICES, type NoticeDef } from '../../../shared/notices.ts';
import { breakable } from '../panels/bits.tsx';
import { useMoney, useT } from '../store.ts';
import { useSpot } from './Card.tsx';
import './papers.css';

const SKIN = Object.values(import.meta.glob<string>('./skin/paper-*.webp', { eager: true, query: '?url', import: 'default' }));

export function NoticeView({ id }: { id: string | null }) {
  const [open, setOpen] = useState(false);
  const last = useRef(id);
  useEffect(() => { // the first deed, card or auction must not wait for its paper
    for (const url of SKIN) new Image().src = url;
    void document.fonts.load('1em "KV Hand"'), document.fonts.load('1em "KV Marker"');
  }, []);
  useEffect(() => {
    if (last.current === id) return;
    last.current = id;
    setOpen(!!id);
    if (!id) return;
    const timer = setTimeout(() => setOpen(false), 3600);
    return () => clearTimeout(timer);
  }, [id]);
  const notice = NOTICES.find((n) => n.id === id);
  if (!notice) return null;
  return open
    ? createPortal(<Sheet notice={notice} open onClick={() => setOpen(false)} />, document.body)
    : <Sheet notice={notice} onClick={() => setOpen(true)} />;
}

/** The rule of the round in one sign: what it is about, and what happens to the price. */
function useSign({ effect }: NoticeDef): [LucideIcon, string] {
  const M = useMoney();
  const { companies, airports, rent, salary, build, cashAll = 0 } = effect;
  const change = (k = 1) => (k === 0 ? M(0) : k === 2 ? '×2' : `${k > 1 ? '+' : '−'}${Math.round(Math.abs(k - 1) * 100)}%`);
  if (companies !== undefined) return [Zap, change(companies)];
  if (airports !== undefined) return [Plane, change(airports)];
  if (rent !== undefined) return [House, change(rent)];
  if (salary !== undefined) return [RotateCw, change(salary)];
  if (build !== undefined) return [Hammer, change(build)];
  return [Banknote, `${cashAll > 0 ? '+' : ''}${M(cashAll)}`];
}

function Sheet({ notice, open, onClick }: { notice: NoticeDef; open?: boolean; onClick: () => void }) {
  const T = useT();
  const { x, y } = useSpot();
  const [Icon, sign] = useSign(notice);
  return (
    <button type="button" className={`bd-notice ${open ? 'open' : 'pinned'}`} title={T(notice.text)} style={{ '--x': `${x}px`, '--y': `${y}px` } as CSSProperties} onClick={onClick}>
      <b>{breakable(T(notice.title), open ? 13 : 9)}</b>
      {open && <span className="pa-text">{T(notice.text)}</span>}
      <strong><span className="pa-sign num"><Icon />{sign}</span><span>{T(notice.rule)}</span></strong>
      <span className="bd-strips" aria-hidden>{Array.from({ length: 8 }, (_, i) => <i key={i}>{i === 5 ? '' : sign}</i>)}</span>
    </button>
  );
}
