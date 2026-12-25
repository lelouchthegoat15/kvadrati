import { Bot, Coffee, Crown, Gamepad2, Handshake, Palette, Unplug, UserMinus, WifiOff, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { netWorth } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type PlayerState, type Seat } from '../../../shared/types.ts';
import { shineOn } from '../board/Spotlight.tsx';
import { useCount } from '../panels/bits.tsx';
import { Holdings } from '../panels/PropertiesPanel.tsx';
import { act, openModal, openTile, send, useGame, useIsHost, useL, useMoney, useMySeat, useName, useStore } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Badge, Button, IconButton, Modal } from '../ui/index.tsx';
import { flatOf, JoinOverlay } from './JoinOverlay.tsx';
import './people.css';

/** The doorbell board of the entrance: one bell per player. */
export function PlayersPanel(_: object) {
  const L = useL();
  const room = useStore((s) => s.room!);
  const game = useGame();
  return (
    <>
      <section className="pp-panel m-steel">
        <header>
          <h3 className="px">{L('Players', 'მოთამაშეები')}</h3>
          {room.watchers > 0 && <span className="pp-eye num" title={L('Watching', 'უყურებს')}>{room.watchers}</span>}
          {game
            ? <span className="pp-round">{L('Round', 'წრე')}<span className="m-glass"><Bulbs text={`${game.state.round}`} height={14} dim={false} /></span>{game.settings.maxRounds > 0 && `/ ${game.settings.maxRounds}`}</span>
            : <span className="pp-round num">{room.seats.length} / {room.settings.maxPlayers}</span>}
        </header>
        {game ? <GameList /> : <LobbyList />}
      </section>
      {game && <GiveUp />}
    </>
  );
}

function Marks({ seat, player }: { seat: Seat; player?: PlayerState }) {
  const L = useL();
  const host = useStore((s) => s.room!.host);
  const mark = (label: string, icon: ReactNode, className = '') => <span title={label} aria-label={label} className={className}>{icon}</span>;
  return (
    <span className="pp-mark">
      {host === seat.id && mark(L('Host', 'მასპინძელი'), <Crown />)}
      {seat.isBot && mark(L('Bot', 'ბოტი'), <Bot />, 'bot')}
      {!seat.connected && !seat.isBot && !player?.out && mark(L('Disconnected', 'კავშირი გაწყდა'), <WifiOff />, 'warn')}
      {player && !player.out && <>
        {player.stuck !== null && mark(L('Stuck in the lift', 'ლიფტშია გაჭედილი'), <LiftIcon />, 'warn')}
        {player.skip && mark(L('On a day off: misses the next turn', 'შვებულებაშია: შემდეგ სვლას გამოტოვებს'), <Coffee />)}
        {player.away && mark(L('Autopilot is playing', 'ავტოპილოტი თამაშობს'), <Gamepad2 />)}
      </>}
    </span>
  );
}

const LiftIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="3" width="16" height="18" rx="1" /><path d="M12 3v18M8 10v4M16 10v4" /></svg>
);

/** The bell with the player's face, and the name behind plastic. */
function Bell({ seat, player, place, children }: { seat: Seat; player?: PlayerState; place?: number | null; children?: ReactNode }) {
  const L = useL();
  const N = useName();
  const me = useStore((s) => s.me);
  const mood = useStore((s) => s.fx.mood[seat.id]);
  return (
    <>
      <span className="pp-bell"><Badge token={seat.token} color={seat.color} size="74%" off={player?.out} alive mood={mood ?? (player?.away ? 'rest' : undefined)} /></span>
      <span className="pp-label">
        {place && <b className="pp-place num">{place}</b>}
        <span className="pp-name" title={N(seat)}>{N(seat)}</span>
        {seat.id === me && <span className="pp-you">{L('you', 'შენ')}</span>}
        {!place && <Marks seat={seat} player={player} />}
        {children}
      </span>
    </>
  );
}

// ---------------------------------------------------------------- lobby

function LobbyList() {
  const L = useL();
  const N = useName();
  const room = useStore((s) => s.room!);
  const me = useStore((s) => s.me);
  const host = useIsHost();
  const seat = useMySeat();
  const [look, setLook] = useState(false);
  const { length } = room.seats;
  const full = length >= room.settings.maxPlayers;
  return (
    <>
      <ul className={`pp-list lobby ${length > 6 ? 'two' : ''}`} style={{ '--n': length > 6 ? Math.ceil(length / 2) : length } as CSSProperties}>
        {room.seats.map((s) => (
          <li key={s.id} className={`pp-row ${s.connected || s.isBot ? '' : 'gone'}`} style={{ '--c': PLAYER_COLORS[s.color] } as CSSProperties}>
            <Bell seat={s}>
              {host && s.id !== me && <IconButton label={L(`Remove: ${N(s)}`, `გაგდება: ${N(s)}`)} className="pp-kick" onClick={() => send({ t: 'kick', player: s.id })}><UserMinus /></IconButton>}
            </Bell>
          </li>
        ))}
      </ul>
      {seat && (
        <div className="pp-foot">
          {host && room.settings.allowBots && (
            <Button kind="dark" size="small" disabled={full} title={full ? L('Every seat is taken', 'ყველა ადგილი დაკავებულია') : undefined} onClick={() => send({ t: 'addBot' })}><Bot />{L('Add a bot', 'ბოტის დამატება')}</Button>
          )}
          <Button kind="dark" size="small" onClick={() => setLook(true)}><Palette />{L('Change look', 'იერის შეცვლა')}</Button>
        </div>
      )}
      {look && <Modal className="lb-look" onClose={() => setLook(false)}><JoinOverlay onDone={() => setLook(false)} /></Modal>}
    </>
  );
}

// ---------------------------------------------------------------- game

function GameList() {
  const game = useGame()!;
  const seats = useStore((s) => s.room!.seats);
  const [open, setOpen] = useState<{ id: string; box: DOMRect } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const { state } = game;
  const over = state.phase === 'over';
  const players = state.order.map((id) => state.players[id]);
  const sorted = over ? players.sort((a, b) => (a.place ?? 0) - (b.place ?? 0)) : [...players.filter((p) => !p.out), ...players.filter((p) => p.out).sort((a, b) => (a.place ?? 0) - (b.place ?? 0))];
  // Lit on the board: whoever the pointer or the focus is on, otherwise whose sheet is open.
  const [at, setAt] = useState<string | null>(null);
  const lit = [at, open?.id].find((id) => id && state.players[id]?.out === false) ?? null; // after a sleep others may play here
  useEffect(() => shineOn(lit), [lit]);
  useEffect(() => () => shineOn(null), []);
  // A list that does not fit keeps the player on turn in view, but never under somebody's pointer.
  useEffect(() => {
    const el = list.current!, row = el.querySelector<HTMLElement>('.now');
    if (row && el.scrollHeight > el.clientHeight && !el.matches(':hover')) el.scrollTo({ top: row.offsetTop - (el.clientHeight - row.offsetHeight) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [state.turn]);
  return (
    <>
      <ul className={`pp-list ${sorted.length > 8 ? 'many' : ''}`} ref={list} style={{ '--n': sorted.length } as CSSProperties}>
        {sorted.map((p) => (
          <li key={p.id}>
            <PlayerRow
              player={{ ...p, connected: seats.find((s) => s.id === p.id)?.connected ?? p.connected }} over={over}
              now={over ? p.id === state.winner : state.turn === p.id} open={open?.id === p.id}
              onOpen={(box) => setOpen(open?.id === p.id ? null : { id: p.id, box })} onAt={(here) => setAt((now) => (here ? p.id : now === p.id ? null : now))}
            />
          </li>
        ))}
      </ul>
      {open && state.players[open.id] && createPortal(<PlayerCard key={open.id} id={open.id} box={open.box} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}

/** What the last change of the cash was, for as long as its tag is out. */
function useDelta(value: number) {
  const before = useRef(value);
  const [delta, setDelta] = useState<{ n: number; at: number } | null>(null);
  useEffect(() => {
    const n = value - before.current;
    before.current = value;
    if (!n) return;
    setDelta({ n, at: performance.now() });
    const timer = setTimeout(() => setDelta(null), 1900);
    return () => clearTimeout(timer);
  }, [value]);
  return delta;
}

function PlayerRow({ player: p, over, now, open, onOpen, onAt }: {
  player: PlayerState; over: boolean; now: boolean; open: boolean; onOpen: (box: DOMRect) => void; onAt: (here: boolean) => void;
}) {
  const L = useL();
  const M = useMoney();
  const game = useGame()!;
  const sum = over ? netWorth(game, p.id) : p.cash; // after the game the same number as in the result
  const shown = useCount(sum);
  const delta = useDelta(p.cash);
  return (
    <button
      type="button" aria-expanded={open} onClick={(e) => onOpen(e.currentTarget.getBoundingClientRect())}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onAt(true)} onPointerLeave={() => onAt(false)}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onAt(true)} onBlur={() => onAt(false)}
      style={{ '--c': PLAYER_COLORS[p.color] } as CSSProperties}
      className={`pp-row ${now ? 'now' : ''} ${p.out ? 'out' : ''} ${open ? 'open' : ''}`}
    >
      <Bell seat={p} player={p} place={over ? p.place : null} />
      <span className="pp-till m-glass">
        {p.out ? <span className="pp-out">{L('bankrupt', 'გაკოტრდა')}</span> : <span className={`pp-cash num ${sum < 0 ? 'minus' : ''}`} title={over ? L('Net worth', 'ქონება') : undefined}>{M(shown)}</span>}
      </span>
      {delta && !p.out && <span key={delta.at} className={`pp-delta num ${delta.n < 0 ? 'less' : ''}`} aria-hidden="true">{delta.n > 0 && '+'}{M(delta.n)}</span>}
    </button>
  );
}

/** The red button under the board of bells. It asks once; "No" then lies where the finger still is. */
function GiveUp() {
  const L = useL();
  const playing = useStore((s) => { const g = s.room!.game!, my = g.players[s.me]; return !!my && !my.out && g.phase !== 'over'; });
  const [sure, setSure] = useState(false);
  if (!playing) return null;
  return (
    <div className={`pp-exit ${sure ? 'm-night' : ''}`}>
      {sure ? <>
        <p>{L('You will be out of the game', 'თამაშიდან გავარდები')}</p>
        <Button kind="danger" size="small" onClick={() => { setSure(false); act({ type: 'bankrupt' }); }}>{L('Go bankrupt', 'გაკოტრება')}</Button>
        <Button kind="dark" size="small" onClick={() => setSure(false)}>{L('No', 'არა')}</Button>
      </> : <Button kind="danger" size="small" onClick={() => setSure(true)}><Unplug />{L('Go bankrupt', 'გაკოტრება')}</Button>}
    </div>
  );
}

/** A sheet about one player: their window, their money, their squares. Left of the column, on phones from the bottom. */
function PlayerCard({ id, box, onClose }: { id: string; box: DOMRect; onClose: () => void }) {
  const L = useL();
  const M = useMoney();
  const N = useName();
  const game = useGame()!;
  const me = useStore((s) => s.me);
  const ref = useRef<HTMLDivElement>(null);
  const p = game.state.players[id];
  const mine = game.state.players[me];
  const owns = Object.values(game.state.owned).some((h) => h.owner === id);
  useLayoutEffect(() => { const el = ref.current!; el.style.top = `${Math.max(12, Math.min(box.top - 14, innerHeight - 12 - el.offsetHeight))}px`; });
  useEffect(() => {
    // Clicks on a row are handled by the row itself.
    const down = (e: PointerEvent) => {
      const at = e.target as Element;
      if (!ref.current?.contains(at) && !at.closest('.pp-row')) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key); };
  });
  return (
    <div ref={ref} className={`pp-card ${p.out ? 'out' : ''}`} role="dialog" aria-label={N(p)} style={{ right: innerWidth - box.left + 20 }}>
      <div className="pp-sheet m-paper on-paper">
        <IconButton label={L('Close', 'დახურვა')} className="pp-shut" onClick={onClose}><X /></IconButton>
        <header>
          <span className="pp-photo" style={flatOf(p.color)}><i /><span><Badge token={p.token} color={p.color} size="100%" alive big off={p.out} /></span></span>
          <h3>{N(p)}</h3>
          <dl className="num">
            <dt>{L('Cash', 'ფული')}</dt><dd className={p.cash < 0 ? 'minus' : ''}>{M(p.cash)}</dd>
            <dt>{L('With property', 'ქონებიანად')}</dt><dd>{M(netWorth(game, id))}</dd>
            {p.freeCards > 0 && <><dt>{L('Lift cards', 'ლიფტის ბარათი')}</dt><dd>{p.freeCards}</dd></>}
          </dl>
        </header>
        {owns ? <Holdings owner={id} onTile={(i) => { onClose(); openTile(i); }} /> : <p>{L('No property yet', 'ქონება ჯერ არ აქვს')}</p>}
      </div>
      {id !== me && mine && !mine.out && !p.out && game.state.phase !== 'over' && (
        <div className="pp-act m-steel"><Button onClick={() => { onClose(); openModal({ kind: 'trade', to: id }); }}><Handshake />{L('Offer a deal', 'შესთავაზე გარიგება')}</Button></div>
      )}
    </div>
  );
}
