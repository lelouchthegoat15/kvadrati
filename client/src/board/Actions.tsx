// What the player can do right now: the lobby's start button, or the buttons of the current turn.
import { Check, CreditCard, Dices, Hand, Play, Wrench } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { airportRent, companyRate, LIFT_FEE, maxCash, ownable } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type ColorId, type Game, type GameAction, type GameState } from '../../../shared/types.ts';
import { act, formatMoney, openTile, send, useIsHost, useL, useMoney, useName, useStore, useT } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Badge, Button, Img } from '../ui/index.tsx';
import { tileImage } from './BoardGrid.tsx';

const lookOf = (color: ColorId) => ({ '--c': PLAYER_COLORS[color] }) as CSSProperties;

/** The button that Space and Enter press. */
function MainButton(props: Parameters<typeof Button>[0]) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
      if ((e.target as HTMLElement).closest('input, textarea, select, button, a, [role=dialog]') || useStore.getState().modal) return;
      e.preventDefault();
      if (box.current?.closest('[inert]')) return; // inert stops the mouse, but not click() from code
      box.current?.querySelector('button')?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return <span className="bd-main" ref={box}><Button {...props} /></span>;
}

export function LobbyActions() {
  const L = useL();
  const N = useName();
  const isHost = useIsHost();
  const seats = useStore((s) => s.room!.seats);
  const host = useStore((s) => s.room!.seats.find((x) => x.id === s.room!.host));
  const enough = seats.length >= 2;
  return isHost ? (
    <div className={`bd-start ${enough ? 'on' : ''}`}>
      <MainButton size="big" disabled={!enough} onClick={() => send({ t: 'start' })}><Play />{L('Start game', 'დაწყება')}</MainButton>
      <p className="bd-hint">{enough
        ? L(`${seats.length} players are ready`, `მაგიდასთან ${seats.length} მოთამაშეა`)
        : L('You need at least 2 players. Send the link or add a bot.', 'მინიმუმ 2 მოთამაშეა საჭირო. გააგზავნე ბმული ან ბოტი დაამატე.')}</p>
    </div>
  ) : (
    <p className="bd-start bd-status" style={lookOf(host?.color ?? 'white')}>
      {host && <Badge token={host.token} color={host.color} size="var(--face)" alive big />}
      <span>{host && <b className="h-display">{N(host)}</b>}{L('Waiting for the host to start', 'ველოდებით, მასპინძელი როდის დაიწყებს')}</span>
    </p>
  );
}

export function Status({ game }: { game: Game }) {
  const L = useL();
  const N = useName();
  const me = useStore((s) => s.me);
  const { state } = game;
  const player = state.players[state.turn];
  const mood = useStore((s) => s.fx.mood[state.turn]);
  if (state.phase === 'over') return null;
  if (state.turn === me) {
    if (player.cash < 0 || state.phase === 'buy' || (state.phase === 'roll' && player.stuck !== null)) return null; // the plate below says it
    return <p className="bd-status mine px">{L('Your turn', 'შენი სვლაა')}</p>;
  }
  return (
    <p className="bd-status" style={lookOf(player.color)} key={player.id}>
      <Badge token={player.token} color={player.color} size="var(--face)" alive big mood={mood ?? (player.away ? 'rest' : undefined)} />
      <span><b className="h-display">{N(player)}</b>{L('is playing…', 'თამაშობს…')}</span>
    </p>
  );
}

export function TurnActions({ game }: { game: Game }) {
  const L = useL();
  const M = useMoney();
  const player = useStore((s) => s.room?.game?.players[s.me]);
  const animating = useStore((s) => s.fx.dice.rolling || Object.keys(s.fx.pos).length > 0);
  const [sent, setSent] = useState<GameState | null>(null); // the state we already answered; blocks double clicks
  const { state } = game;
  if (!player || player.out || state.phase === 'over') return null;

  if (player.away) {
    return (
      <div className="bd-actions">
        <p className="bd-hint">{L('Autopilot is playing for you.', 'შენს ნაცვლად ავტოპილოტი თამაშობს.')}</p>
        <div className="bd-row"><MainButton size="big" onClick={() => send({ t: 'back' })}><Hand />{L('Take over', 'მე ვითამაშებ')}</MainButton></div>
      </div>
    );
  }
  const mine = state.turn === player.id;
  const debt = player.cash < 0;
  if (!mine && !debt) return null;

  const doIt = (action: GameAction) => {
    setSent(state);
    setTimeout(() => setSent(null), 1800);
    act(action);
  };

  let content: ReactNode;
  if (state.phase === 'buy' && mine) {
    const tile = ownable(game, player.pos)!;
    const short = tile.price - player.cash;
    content = (
      <>
        <Offer game={game} index={player.pos} />
        <div className="bd-row">
          <MainButton size="big" disabled={short > 0} onClick={() => doIt({ type: 'buy' })}>{L(`Buy for ${M(tile.price)}`, `იყიდე ${M(tile.price)}`)}</MainButton>
          <Button kind="dark" size="big" onClick={() => doIt({ type: 'pass' })}>{game.settings.auction ? L('Auction', 'აუქციონი') : L('Pass', 'არ მინდა')}</Button>
        </div>
        <p className="bd-hint">
          {short <= 0 ? L(`You will have ${M(-short)} left.`, `დაგრჩება ${M(-short)}.`)
            : maxCash(game, player.id) >= tile.price
              ? L(`You are ${M(short)} short. Mortgage or sell something, or make a deal.`, `გაკლია ${M(short)}. დააგირავე, გაყიდე ან გაცვალე რამე.`)
              : L(`You are ${M(short)} short.`, `გაკლია ${M(short)}.`)}
        </p>
      </>
    );
  } else if (debt) {
    content = (
      <>
        <span className="bd-minus"><Bulbs text={formatMoney(player.cash, game.settings.currency).replace('−', '-')} height={34} /></span>
        <p className="bd-debt">{L(`You are ${M(-player.cash)} short: sell, mortgage or trade.`, `გაკლია ${M(-player.cash)}: გაყიდე, დააგირავე ან გაცვალე.`)}</p>
        <Surrender />
      </>
    );
  } else if (state.phase === 'roll' && player.stuck !== null) {
    content = (
      <>
        <div className="bd-plate">
          <span className="bd-plate-pic"><Img image={{ type: 'art', id: 'lift' }} /></span>
          <b>{L(`Stuck in the lift, try ${player.stuck + 1} of 3.`, `ლიფტში ხარ, ცდა ${player.stuck + 1}/3.`)}</b>
          <span className="bd-tries" aria-hidden>{[0, 1, 2].map((i) => <i key={i} className={i === player.stuck ? 'on' : i < player.stuck! ? 'used' : ''} />)}</span>
        </div>
        <MainButton size="big" onClick={() => doIt({ type: 'roll' })}><Dices />{L('Roll for doubles', 'სცადე წყვილი')}</MainButton>
        <div className="bd-row">
          <Button kind="dark" disabled={player.cash < LIFT_FEE} onClick={() => doIt({ type: 'payLift' })}><Wrench />{L(`Pay ${M(LIFT_FEE)}`, `გადაიხადე ${M(LIFT_FEE)}`)}</Button>
          {player.freeCards > 0 && <Button kind="dark" onClick={() => doIt({ type: 'useFreeCard' })}><CreditCard />{L('Use the card', 'გამოიყენე ბარათი')}</Button>}
        </div>
      </>
    );
  } else if (state.phase === 'roll') {
    content = (
      <div className="bd-row">
        <MainButton size="big" onClick={() => doIt({ type: 'roll' })}><Dices />{state.doubles > 0 ? L('Roll again', 'კიდევ გააგორე') : L('Roll the dice', 'გააგორე')}</MainButton>
      </div>
    );
  } else if (state.phase === 'end') {
    content = (
      <div className="bd-row">
        <MainButton size="big" onClick={() => doIt({ type: 'endTurn' })}><Check />{L('End turn', 'სვლის დასრულება')}</MainButton>
      </div>
    );
  }
  return <div className="bd-actions" inert={animating || sent === state}>{content}</div>;
}

/** What is for sale: the address plate of the square I stand on. It opens the deed. */
function Offer({ game, index }: { game: Game; index: number }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const tile = ownable(game, index)!, image = tileImage(tile);
  const facts = tile.kind === 'property' ? `${L('Rent', 'ქირა')} ${M(tile.rents[0])} – ${M(tile.rents[5])}`
    : tile.kind === 'airport' ? `${L('Rent', 'ქირა')} ${M(airportRent(1))} – ${M(airportRent(game.board.airports.length))}`
    : `${L('Dice', 'კამათელი')} ×${companyRate(1)} – ×${companyRate(game.board.companies.length)}`;
  return (
    <button type="button" className="bd-plate bd-link" onClick={() => openTile(index)}
      style={{ '--g': tile.kind === 'property' ? game.board.groups[tile.group].color : 'var(--sky-5)' } as CSSProperties}>
      <span className={`bd-plate-pic ${image.type}`}><Img image={image} /></span>
      <span className="bd-plate-text"><b className="h-display">{T(tile.name)}</b><small>{facts}</small></span>
      <strong className="num">{M(tile.price)}</strong>
    </button>
  );
}

/** Bankruptcy asks twice. */
function Surrender() {
  const L = useL();
  const [sure, setSure] = useState(false);
  return sure ? (
    <div className="bd-row">
      <Button kind="danger" size="small" onClick={() => act({ type: 'bankrupt' })}>{L('Yes, I am out', 'კი, ვნებდები')}</Button>
      <Button kind="ghost" size="small" onClick={() => setSure(false)}>{L('Not yet', 'ჯერ არა')}</Button>
    </div>
  ) : <Button kind="ghost" size="small" onClick={() => setSure(true)}>{L('Declare bankruptcy', 'გაკოტრება')}</Button>;
}
