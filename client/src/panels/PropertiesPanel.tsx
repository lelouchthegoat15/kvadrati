import { Dices, HousePlus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { buildCost, companyRate, netWorth, ownable, ownerOf, rentOf, siblings, tilesOf, TOWER, whyNotBuild, type Block } from '../../../shared/queries.ts';
import type { Game } from '../../../shared/types.ts';
import { act, openTile, toast, useGame, useL, useMoney, useStore, useT } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Img } from '../ui/index.tsx';
import { tileColor, tileImage, useCalm } from './bits.tsx';
import { bySet } from './worth.ts';

/** What is mine, in a steel case that is only as tall as it has to be. */
export function PropertiesPanel(_: object) {
  const L = useL();
  const M = useMoney();
  const game = useGame();
  const me = useStore((s) => s.me);
  const calm = useCalm();
  const my = game?.state.players[me];
  if (!game) return null;
  const count = tilesOf(game, me).length;
  return (
    <section className={`wl-case ${count ? '' : 'bare'} ${!my || my.out ? 'idle' : ''} ${calm ? 'calm' : ''}`}>
      <header>
        <h3 className="px">{L('My property', 'ჩემი ქონება')}</h3>
        <span className="wl-count"><Bulbs text={String(count)} height={14} /></span>
        {my && count > 0 && <span className="wl-worth num" title={L('Worth', 'ღირს')}><span className="wl-wide">{L('worth', 'ღირს')} </span><b>{M(netWorth(game, me) - my.cash)}</b></span>}
      </header>
      {count > 0 && <div className="wl-in"><Holdings owner={me} build onTile={openTile} /></div>}
    </section>
  );
}

const complete = (game: Game, index: number) => siblings(game, index).every((i) => ownerOf(game, i) === ownerOf(game, index));
const canGrow = (game: Game, index: number) => game.board.tiles[index].kind === 'property' && complete(game, index) && game.state.owned[index].level < TOWER;

/** Somebody's squares, a line each. The bar in the colour of the set joins what belongs together; it is lit when the set is full. */
export function Holdings({ owner, build, onTile }: { owner: string; build?: boolean; onTile: (tile: number) => void }) {
  const T = useT();
  const game = useGame()!;
  const tiles = tilesOf(game, owner);
  const keys = !!build && tiles.some((i) => canGrow(game, i));
  return (
    <div className={`wl-list ${keys ? 'keys' : ''}`}>
      {bySet(game.board, tiles).map((set) => (
        <div
          key={set.id} role="group" aria-label={`${T(set.name)} ${set.tiles.length}/${set.size}`} className={`wl-set ${set.tiles.length === set.size ? 'full' : ''}`}
          style={{ '--c': tileColor(game.board, ownable(game, set.tiles[0])!) } as CSSProperties}
        >
          {set.tiles.map((i) => (
            <div key={i} className={`wl-row ${game.state.owned[i].mortgaged ? 'off' : ''}`}>
              <Square index={i} of={`${T(set.name)} ${set.tiles.length}/${set.size}`} onClick={() => onTile(i)} />
              {keys && canGrow(game, i) && <AddFloor index={i} />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Square({ index, of, onClick }: { index: number; of: string; onClick: () => void }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const game = useGame()!;
  const tile = ownable(game, index)!;
  const { owner, level, mortgaged } = game.state.owned[index];
  const rate = companyRate(siblings(game, index).filter((i) => ownerOf(game, i) === owner).length);
  return (
    <button type="button" className="wl-open" title={`${T(tile.name)} (${of})`} onClick={onClick}>
      <span className="wl-pic"><Img image={tileImage(tile)} /></span>
      <span className={`wl-name ${T(tile.name).length > 14 ? 'long' : ''}`}>{T(tile.name)}</span>
      {tile.kind === 'property' && complete(game, index) && <Lamps level={level} />}
      <span className="wl-rent num">
        {mortgaged ? L('mortgage', 'გირაო')
          : tile.kind === 'company' ? <span title={L(`Dice × ${rate}`, `კამათელი × ${rate}`)}><Dices />×{rate}</span> : M(rentOf(game, index))}
      </span>
    </button>
  );
}

/** Four windows and the tower: as many are lit as there are floors. */
function Lamps({ level }: { level: number }) {
  const L = useL();
  const label = level === TOWER ? L('Tower', 'კოშკი') : L(`Floors: ${level}`, `სართული: ${level}`);
  return <span className="wl-lamps" role="img" title={label} aria-label={label}>{Array.from({ length: TOWER }, (_, i) => <i key={i} className={i < level ? 'on' : ''} />)}</span>;
}

type Why = [en: string, ka: string];
/** The key that adds a floor. If it cannot be pressed now it says why, also under a finger. */
function AddFloor({ index }: { index: number }) {
  const L = useL();
  const M = useMoney();
  const game = useGame()!;
  const me = useStore((s) => s.me);
  const reasons: Partial<Record<Block, Why>> = {
    notYourTurn: ['You can build on your turn', 'აშენება შენს სვლაზე შეგიძლია'],
    noCash: ['Not enough cash', 'ფული არ გყოფნის'],
    setMortgaged: ['Pay off the mortgage of this set first', 'ჯერ ამ კომპლექტის გირაო გამოისყიდე'],
    uneven: ['First add a floor to the others of this set', 'ჯერ ამ კომპლექტის სხვა ქალაქებს დაამატე სართული'],
  };
  const block = whyNotBuild(game, me, index);
  const why: Why | null | undefined = game.state.phase === 'auction' ? ['Wait until the auction is over', 'დაელოდე აუქციონის დასრულებას'] : block && reasons[block];
  const label = L(`Add a floor for ${M(buildCost(game, index))}`, `სართულის დამატება: ${M(buildCost(game, index))}`);
  return (
    <button
      type="button" className="wl-plus num" aria-disabled={!!why} aria-label={label} title={why ? L(...why) : label}
      onClick={() => (why ? toast(...why) : act({ type: 'build', tile: index }))}
    >
      <HousePlus />{M(buildCost(game, index))}
    </button>
  );
}
