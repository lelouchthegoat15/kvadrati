// What happens in the courtyard: the lobby before the game, then clock, dice, buttons, log.
import { useRef, type CSSProperties } from 'react';
import { PLAYER_COLORS, type ColorId } from '../../../shared/types.ts';
import { useGame, useName, useStore, useT } from '../store.ts';
import { Badge, Img } from '../ui/index.tsx';
import { LobbyActions, Status, TurnActions } from './Actions.tsx';
import { AuctionPanel } from './Auction.tsx';
import { CardView } from './Card.tsx';
import { Dice } from './Dice.tsx';
import { GameLog } from './log.tsx';
import { NoticeView } from './Notice.tsx';
import { Spotlight } from './Spotlight.tsx';
import { Timer } from './Timer.tsx';
import './yard.css';

const COLOR_IDS = Object.keys(PLAYER_COLORS) as ColorId[];
const lights = import.meta.glob<string>('./skin/yard-flat-*.webp', { eager: true, query: '?url', import: 'default' });
/** The middle of the sill each player looks over, in percent of the flat (tools/art/yard-house.py). */
const SILLS: Record<ColorId, [x: number, y: number]> = {
  red: [48.7, 68.4], orange: [48.6, 62.4], yellow: [50.4, 68.4], lime: [55.1, 59.4],
  green: [45.7, 65.3], aqua: [49.6, 69.3], sky: [51.7, 62.8], blue: [54.7, 65.2],
  violet: [44.9, 66.2], pink: [49.6, 70.1], brown: [51.4, 68.1], white: [51.3, 70.1],
};

/** The house of the join form, now from its courtyard: whoever has a seat has light, and the sign on the roof says where we play. */
export function Lobby() {
  const T = useT();
  const N = useName();
  const recipe = useStore((s) => s.room!.recipe);
  const seats = useStore((s) => s.room!.seats);
  const max = useStore((s) => s.room!.settings.maxPlayers);
  const early = useRef(seats.length).current; // at first the flats light up one after another, later whoever comes
  const name = T(recipe.name);
  return (
    <div className="bd-yard lobby">
      <div className="bd-sign" key={name} style={{ '--n': name.length } as CSSProperties}>
        <span className={`bd-map ${recipe.image.type}`}><Img image={recipe.image} /></span>
        <h2 className="h-display">{name}</h2>
      </div>
      <div className="bd-seats" role="img" aria-label={`${seats.length} / ${max}`}>
        {seats.map((seat, i) => {
          const at = COLOR_IDS.indexOf(seat.color), [x, y] = SILLS[seat.color];
          return (
            <span
              key={`${seat.id} ${seat.color}`} className={`bd-flat ${at > 7 ? 'low' : ''}`}
              style={{ gridArea: `${Math.floor(at / 4) + 1} / ${(at % 4) + 1}`, '--x': `${x}%`, '--y': `${y}%`, '--wait': `${i < early ? 0.25 + i * 0.09 : 0}s` } as CSSProperties}
            >
              <i style={{ backgroundImage: `url(${lights[`./skin/yard-flat-${seat.color}.webp`]})` }} />
              <span className="bd-face"><Badge token={seat.token} color={seat.color} size="100%" alive /></span>
              <span className="bd-who">{N(seat)}</span>
            </span>
          );
        })}
      </div>
      <LobbyActions />
    </div>
  );
}

export function Courtyard() {
  const game = useGame()!;
  const board = useStore((s) => s.board)!;
  const card = useStore((s) => s.fx.card);
  const spot = useStore((s) => s.spot);
  const me = useStore((s) => s.me);
  const { state } = game;
  const auction = state.phase === 'auction' ? state.auction : null;
  const player = state.players[state.turn], debt = state.players[me]?.cash < 0 && !state.players[me].out;
  const tint = debt ? '#ff3b22' : state.turn === me ? null : PLAYER_COLORS[player.color]; // null: the warm lamp, it is my turn
  return (
    <>
      <div className="bd-yard">
        {!auction && state.phase !== 'over' && <i className={`bd-lamp ${tint ? '' : 'mine'}`} style={{ '--c': tint ?? '#ffa63e' } as CSSProperties} aria-hidden />}
        {auction ? <AuctionPanel key={auction.tile} game={game} auction={auction} /> : state.deadline !== null && <Timer game={game} deadline={state.deadline} />}
        <Dice game={game} tint={tint} away={!!auction} />
        {!auction && (
          <>
            <div className="bd-turn">
              <Status game={game} />
              <TurnActions game={game} />
            </div>
            <GameLog />
          </>
        )}
      </div>
      {spot && state.players[spot] && !state.players[spot].out && !auction && state.phase !== 'over' && <Spotlight game={game} id={spot} />}
      <NoticeView id={state.notice} />
      {card && <CardView key={card.id} shown={card} board={board} />}
    </>
  );
}
