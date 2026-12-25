// The room on a phone. The whole board stays in view; what is too small to read on it stands below, large, in a strip that
// follows whoever moves. Everything else comes up as one sheet from the bar at the bottom.
import { ChevronDown, Handshake, KeyRound, MessageCircle, SlidersHorizontal, Users } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { PLAYER_COLORS, type ColorId, type Game, type TokenId } from '../../../shared/types.ts';
import { tilesOf } from '../../../shared/queries.ts';
import { sfx } from '../audio.ts';
import { GameLog } from '../board/log.tsx';
import { shineOn } from '../board/Spotlight.tsx';
import { BrandBar } from '../lobby/BrandBar.tsx';
import { ChatPanel } from '../lobby/ChatPanel.tsx';
import { PlayersPanel } from '../lobby/PlayersPanel.tsx';
import { SettingsPanel } from '../lobby/SettingsPanel.tsx';
import { SharePanel } from '../lobby/SharePanel.tsx';
import { PropertiesPanel } from '../panels/PropertiesPanel.tsx';
import { StatsPanel } from '../panels/Stats.tsx';
import { TradesPanel } from '../panels/TradesPanel.tsx';
import { useGame, useL, useMoney, useName, useStore, type Tab } from '../store.ts';
import type { Mood } from '../ui/faces.ts';
import { Badge } from '../ui/index.tsx';
import { Street } from './Street.tsx';
import './phone.css';

const close = () => useStore.setState({ tab: null });

export function PhoneRoom({ children }: { children: ReactNode }) {
  const L = useL();
  const phase = useStore((s) => s.room!.phase);
  const seats = useStore((s) => s.room!.seats.length);
  const me = useStore((s) => s.me);
  const tab = useStore((s) => s.tab);
  const game = useGame();
  const lobby = phase === 'lobby', playing = phase === 'playing' && !!game;
  const dialog = useStore((s) => !!s.modal);
  useEffect(close, [phase, dialog]); // behind a dialog the sheet goes away: afterwards everybody wants to see the board
  const mine = playing && !!game.state.players[me] && !game.state.players[me].out;
  const asked = playing ? game.state.trades.filter((t) => t.to === me).length : 0;
  const tabs: [id: Tab, label: string, icon: typeof Users, note?: number, urgent?: boolean][] = [
    ['players', L('Players', 'მოთამაშეები'), Users, lobby ? seats : 0],
    ...(lobby ? [['rules', L('Settings', 'წესები'), SlidersHorizontal]] as [Tab, string, typeof Users][] : []),
    ...(mine ? [['property', L('Property', 'ქონება'), KeyRound, tilesOf(game, me).length]] as [Tab, string, typeof Users, number][] : []),
    ...(mine || (playing && game.state.trades.length) ? [['deals', L('Deals', 'გარიგებები'), Handshake, asked || game.state.trades.length, asked > 0]] as [Tab, string, typeof Users, number, boolean][] : []),
    ['chat', L('Chat', 'ჩატი'), MessageCircle],
  ];
  return (
    <div className={`ph ${playing ? 'playing' : ''}`}>
      <div className="rm-brand"><BrandBar /></div>
      {playing ? <Chips game={game} /> : lobby && seats > 0 && <Guests />}
      <main className="rm-board">{children}</main>
      {playing ? <div className="ph-below"><Street game={game} /><GameLog /></div> : lobby && <div className="ph-share"><SharePanel /></div>}
      {tab && tab !== 'chat' && (
        <Sheet>
          {tab === 'players' && <>{!lobby && <SharePanel />}<PlayersPanel /></>}
          {tab === 'rules' && <SettingsPanel />}
          {tab === 'property' && <PropertiesPanel />}
          {tab === 'deals' && <TradesPanel />}
          {phase === 'over' && <StatsPanel />}
        </Sheet>
      )}
      {/* always there: it plays the sound of a new message and marks the tab */}
      <Sheet className="chat" hidden={tab !== 'chat'}><ChatPanel /></Sheet>
      <nav className="rm-tabs">
        {tabs.map(([id, label, Icon, note, urgent]) => (
          <button key={id} type="button" className={`${tab === id ? 'on' : ''} t-${id}`} aria-expanded={tab === id} onClick={() => { sfx('click'); useStore.setState({ tab: tab === id ? null : id }); }}>
            <Icon />{label}{!!note && <b className={`num ${urgent ? 'urgent' : ''}`}>{note}</b>}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Sheet({ hidden, className = '', children }: { hidden?: boolean; className?: string; children: ReactNode }) {
  const L = useL();
  return (
    <div className="ph-cover" hidden={hidden} onClick={(e) => e.target === e.currentTarget && close()}>
      <section className={`ph-sheet ${className}`}>
        <button type="button" className="ph-grip" aria-label={L('Close', 'დახურვა')} onClick={close}><ChevronDown /></button>
        {children}
      </section>
    </div>
  );
}

/** Everybody's face and money, and whose turn it is. Whoever is touched has their property lit on the board, until something else is touched. */
function Chips({ game: { state } }: { game: Game }) {
  const M = useMoney();
  const mood = useStore((s) => s.fx.mood);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { // only this row may scroll, never the page
    const el = row.current!, now = el.querySelector<HTMLElement>('.now');
    if (now) el.scrollTo({ left: now.offsetLeft - (el.clientWidth - now.offsetWidth) / 2, behavior: 'smooth' });
  }, [state.turn]);
  const [at, setAt] = useState<string | null>(null), lit = at && state.players[at]?.out === false ? at : null; // after a sleep others may play here
  useEffect(() => {
    shineOn(lit);
    if (!lit) return;
    const away = (e: PointerEvent) => { if (!row.current!.contains(e.target as Node)) setAt(null); };
    const ends = ['pointerup', 'pointercancel'] as const; // when the finger is gone, or it would press what comes to light
    ends.forEach((end) => addEventListener(end, away));
    return () => ends.forEach((end) => removeEventListener(end, away));
  }, [lit]);
  useEffect(() => () => shineOn(null), []);
  return (
    <div className="ph-chips" ref={row}>
      {state.order.map((id) => state.players[id]).filter((p) => !p.out).map((p) => (
        <Chip key={p.id} who={p} now={state.turn === p.id} minus={p.cash < 0} mood={mood[p.id] ?? (p.away ? 'rest' : undefined)} lit={lit === p.id} onClick={() => setAt(lit === p.id ? null : p.id)}>{M(p.cash)}</Chip>
      ))}
    </div>
  );
}

/** Before the game: who is here already. */
function Guests() {
  const N = useName();
  const seats = useStore((s) => s.room!.seats);
  return <div className="ph-chips names">{seats.map((seat) => <Chip key={seat.id} who={seat}>{N(seat)}</Chip>)}</div>;
}

function Chip({ who, now, minus, mood, lit, onClick = () => useStore.setState({ tab: 'players' }), children }: {
  who: { name: string; token: TokenId; color: ColorId; isBot: boolean }; now?: boolean; minus?: boolean; mood?: Mood | 'talk'; lit?: boolean; onClick?: () => void; children: string;
}) {
  const N = useName();
  return (
    <button type="button" className={now ? 'now' : ''} style={{ '--c': PLAYER_COLORS[who.color] } as CSSProperties} title={N(who)} aria-label={`${N(who)}, ${children}`} aria-pressed={lit} onClick={onClick}>
      <Badge token={who.token} color={who.color} size={32} alive mood={mood} />
      <b className={`num ${minus ? 'minus' : ''}`}>{children}</b>
    </button>
  );
}
