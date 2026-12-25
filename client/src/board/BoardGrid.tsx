// The board itself: a ring of tiles around a courtyard, square or wider than high.
import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { buildBoard } from '../../../shared/board.ts';
import { isOwnable, rentOf } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Board, type BoardRecipe, type ColorId, type GameSettings, type ImageRef, type Tile } from '../../../shared/types.ts';
import { useGame, useL, useMoney, useStore, useT } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Img } from '../ui/index.tsx';
import { COIN, depthOf, GAP, KERB, spanOf, STAIRS, tileBox, tileCell, wideOf, WINDOW } from './geometry.ts';
import { labelOf, shortOf } from './label.ts';
import './board.css';

const CORNER_ART = { start: 'start', lift: 'lift', holiday: 'holiday', goToLift: 'goToLift' };

export function tileImage(tile: Tile): ImageRef {
  if (tile.image) return tile.image;
  const id = tile.kind === 'airport' ? 'airport'
    : tile.kind === 'company' ? 'power'
    : tile.kind === 'tax' ? (tile.mode === 'percent' ? 'tax' : 'fee')
    : tile.kind === 'card' ? tile.deck
    : tile.kind === 'property' ? 'f-brick'
    : CORNER_ART[tile.kind];
  return { type: 'art', id };
}

/** The ground in front of a square: `color-dodge` divides, and with this colour it comes out as ground × (1 + 7 × light), so every owner keeps their hue. */
const poolOf = (hex: string) => `rgb(${[1, 3, 5].map((i) => Math.round(255 - 255 / (1 + 7 * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.5))).join(' ')})`;

/** A name broken into lines and scaled to the `room` it has. All in tile widths. */
function Name({ text, room, enough, tall }: { text: string; room: number; enough: number; tall: boolean }) {
  const { lines, size } = labelOf(text, room, enough, tall);
  return <span className="bd-name" style={{ '--size': size } as CSSProperties}>{lines.join('\n')}</span>;
}

/** What a square says about itself. */
interface Face {
  name: string;
  label: string; // the name as it stands on the square
  rent?: string;
  under: string; // price or amount; the rent once it is sold
  stairs?: string; // second label of the lift corner
  band?: string;
  owner?: ColorId;
  level: number;
  mortgaged: boolean;
  lit: boolean;
}

export const TileView = memo(function TileView({
  tile, side, strip, name, label, rent, under, stairs, band, owner, level, mortgaged, selected, pressed, lit, theirs = false, busy = false, enough, wide = 1, onTile,
}: Face & {
  tile: Tile;
  side: number;
  wide?: number; // of the squares in the upper and the lower row
  strip?: 'top' | 'bottom'; // in a row with others as in the upper or the lower row, not in its place on the ring
  selected?: boolean;
  pressed?: boolean; // picked, where squares can be picked
  theirs?: boolean; // of the player who is looked at
  busy?: boolean; // somebody stands there
  enough: number; // a comfortable size of type, in tile widths
  onTile?: (index: number) => void;
}) {
  const cell = tileCell(side, tile.index), { row, col } = cell;
  const edge = strip && cell.edge !== 'corner' ? strip : cell.edge;
  const { x, y } = strip ? { x: tile.index % side, y: 0 } : tileBox(side, tile.index, wide);
  const depth = depthOf(side);
  const image = tileImage(tile), sale = isOwnable(tile);
  const closer = Math.max(0, Math.min(0.06, enough - 0.21)); // small boards need the air at both sides for their letters
  const plain = tile.kind === 'tax' && !strip && enough > 0.235; // a bill on a small board has words only, so they can be read
  const room = edge === 'corner' ? depth * (stairs ? 0.42 : 0.74) : closer + (edge === 'top' || edge === 'bottom' ? wide - (sale ? 0.2 : 0.16) : depth - (sale ? COIN + 0.1 : tile.kind === 'card' ? 0.56 : plain ? 0.36 : WINDOW + 0.34)); // the sign and the building reach in equally far
  const tall = edge === 'bottom' || (edge === 'top' && !strip);
  const classes = ['bd-tile', edge, `k-${tile.kind}`, sale && 'sale', tile.kind === 'card' && `d-${tile.deck}`, mortgaged && 'shut', plain && 'plain', selected && 'selected', lit && 'lit', theirs && 'theirs', busy && 'busy', level > 0 && `f${level}`];
  const style = {
    ...(!strip && { gridRow: row, gridColumn: col, '--z': Math.round(x + y) }), '--x': x, '--y': y, '--g': band, '--o': owner && PLAYER_COLORS[owner],
    '--lines': level > 0 ? labelOf(label, room, enough, tall).lines.length : undefined, // the building takes the room they leave
  } as CSSProperties;
  return (
    <button type="button" className={classes.filter(Boolean).join(' ')} style={style} title={rent ? `${name}, ${rent}` : name} aria-label={name} aria-pressed={pressed} data-tile={tile.index} onClick={() => onTile?.(tile.index)}>
      {band && <span className={`bd-cloth ${image.type}`} aria-hidden><Img image={image} /></span>}
      {stairs && <span className="bd-stairs">{stairs}</span>}
      {owner && <span className="bd-own" />}
      <span className="bd-text">
        <Name text={label} room={room} enough={enough} tall={tall} />
        {under && (tile.kind === 'holiday' ? <span className="bd-pot"><Bulbs text={under} height={10} dim={false} /></span> : <span className="bd-under num">{under}</span>)}
      </span>
      <span className={`bd-pic ${image.type}`}>
        <Img image={tile.kind === 'airport' && image.type === 'flag' ? { type: 'art', id: 'airport' } : image} />
        {mortgaged && <span className="bd-shutter" />}
      </span>
      {level > 0 && <span key={level} className="bd-house" />}
      {lit && <span className="bd-flash" />}
    </button>
  );
});

/** Sizes that the styles of a square need, in tile widths. */
export const measures = (side: number, wide = 1) => ({
  '--n': spanOf(side), '--m': spanOf(side, wide), '--broad': wide, '--gap': GAP, '--kerb': KERB, '--d': depthOf(side), '--side': side, '--coin': COIN, '--window': WINDOW, '--stairs': STAIRS,
}) as CSSProperties;

/** Size of a tile width on the screen, and how wide the squares of the upper and the lower row are. */
export function useShape(board: RefObject<HTMLElement | null>, side: number) {
  const [shape, setShape] = useState({ unit: 66, wide: 1 });
  useLayoutEffect(() => {
    const measure = () => {
      const { clientWidth, clientHeight } = board.current!;
      if (!clientHeight) return;
      const unit = clientHeight / spanOf(side), wide = wideOf(side, clientWidth, clientHeight);
      setShape((was) => (was.unit === unit && was.wide === wide ? was : { unit, wide }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(board.current!);
    return () => watch.disconnect();
  }, [side]);
  return shape;
}

/** What every square of a board shows now. `rules`: those of a board that is not on the table. */
export function useFaces(board: Board, rules?: GameSettings): (tile: Tile) => Face {
  const L = useL();
  const T = useT();
  const M = useMoney(rules?.currency);
  const running = useGame();
  const table = useStore((s) => s.room?.settings);
  const settings = rules ?? table;
  const lit = useStore((s) => s.fx.lit);
  const game = running?.board === board ? running : null; // the Studio previews boards that are not being played
  const under = (tile: Tile) => {
    if (isOwnable(tile)) return M(tile.price);
    if (tile.kind === 'tax') return tile.mode === 'percent' ? `${tile.amount}%` : M(tile.amount);
    if (tile.kind === 'start' && settings) return `+${M(settings.salary)}`;
    if (tile.kind === 'holiday' && game?.settings.holidayCash && game.state.pot > 0) return M(game.state.pot);
    return '';
  };
  return (tile) => {
    const holding = game?.state.owned[tile.index];
    const owner = holding && game!.state.players[holding.owner];
    const rent = !holding ? undefined : holding.mortgaged ? '\u00a0' : tile.kind === 'company' ? `×${rentOf(game!, tile.index, 1)}` : M(rentOf(game!, tile.index));
    return {
      name: T(tile.name), label: shortOf(tile, T(tile.name)), rent: rent?.trim() && L(`rent ${rent}`, `ქირა ${rent}`), under: rent ?? under(tile), /* the line stays when it is mortgaged, so that the name does not move */ stairs: tile.kind === 'lift' ? L('Stairs', 'კიბე') : undefined,
      band: tile.kind === 'property' ? board.groups[tile.group].color : undefined, owner: owner?.color,
      level: holding?.level ?? 0, mortgaged: holding?.mortgaged ?? false, lit: !!game && lit === tile.index,
    };
  };
}

export function BoardGrid({ board, rules, selected, onTile, children }: {
  board: Board; rules?: GameSettings; selected?: number | null; onTile?: (index: number) => void; children?: ReactNode;
}) {
  const face = useFaces(board, rules);
  const running = useGame();
  const lit = useStore((s) => s.fx.lit);
  const spot = useStore((s) => s.spot);
  const walking = useStore((s) => s.fx.pos), walker = useStore((s) => s.fx.walk?.p);
  const game = running?.board === board ? running : null;
  const busy = new Set(game && Object.values(game.state.players).filter((p) => !p.out && p.id !== walker).map((p) => walking[p.id] ?? p.pos));
  const { side } = board;
  const root = useRef<HTMLDivElement>(null);
  const { unit, wide } = useShape(root, side);
  const enough = 12.5 / Math.max(22, Math.round(unit / 3) * 3); // smaller tiles break their names earlier

  return (
    <div className="bd" ref={root}>
      <div className={`bd-grid ${game && spot ? 'spotting' : ''}`} style={measures(side, wide)}>
        {board.tiles.map((tile) => {
          const owner = game?.state.owned[tile.index]?.owner;
          return (
            <TileView
              key={tile.index} tile={tile} side={side} {...face(tile)} selected={selected === tile.index} enough={enough} wide={wide} onTile={onTile} theirs={!!spot && owner === spot} busy={busy.has(tile.index)}
            />
          );
        })}
        <div className="bd-centre">
          {game && (
            <div className="bd-glow" aria-hidden>
              {board.tiles.map(({ index }) => {
                const holding = game.state.owned[index];
                if (!holding || holding.mortgaged) return null;
                const { row, col, edge } = tileCell(side, index);
                const at = edge === 'top' || edge === 'bottom' ? col : row;
                return <i key={index} className={`${edge} ${lit === index ? 'lit' : ''} ${holding.owner === spot ? 'theirs' : ''}`} style={{ '--i': at - 2, color: poolOf(PLAYER_COLORS[game.state.players[holding.owner].color]) } as CSSProperties} />;
              })}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

export const MINI_COLORS: Partial<Record<Tile['kind'], string>> = {
  airport: 'var(--sky-5)', company: 'var(--sky-5)', tax: 'var(--sky-4)', card: 'var(--sky-4)',
};

/** Colour-only thumbnail of a board. */
export function MiniBoard({ recipe, row, size }: { recipe: BoardRecipe; row: number; size?: number }) {
  const board = useMemo(() => buildBoard(recipe, row), [recipe, row]);
  return <Ring size={size} fills={board.tiles.map((tile) => (tile.kind === 'property' ? board.groups[tile.group].color : MINI_COLORS[tile.kind] ?? 'var(--con-1)'))} />;
}

/** One coloured square for each square of a board. */
export function Ring({ fills, size = 72 }: { fills: string[]; size?: number }) {
  const cells = fills.length / 4 + 1;
  return (
    <svg className="bd-mini" width={size} height={size} viewBox={`0 0 ${cells} ${cells}`} aria-hidden>
      {fills.map((fill, i) => {
        const { row, col } = tileCell(cells - 2, i);
        return <rect key={i} x={col - 0.92} y={row - 0.92} width={0.84} height={0.84} rx={0.14} fill={fill} />;
      })}
    </svg>
  );
}
