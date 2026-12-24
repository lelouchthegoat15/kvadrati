// The board itself: a square ring of tiles around a courtyard.
import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { buildBoard } from '../../../shared/board.ts';
import { isOwnable, rentOf } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Board, type BoardRecipe, type ImageRef, type Tile } from '../../../shared/types.ts';
import { useGame, useL, useMoney, useStore, useT } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Img } from '../ui/index.tsx';
import { COIN, depthOf, GAP, KERB, spanOf, STAIRS, tileBox, tileCell, WINDOW } from './geometry.ts';
import { labelOf } from './label.ts';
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
function Name({ text, room, enough }: { text: string; room: number; enough: number }) {
  const { lines, size } = labelOf(text, room, enough);
  return <span className="bd-name" style={{ '--size': size } as CSSProperties}>{lines.join('\n')}</span>;
}

/** The picture of a square; behind a city it hangs as a cloth as well. On it stands what was built, with the number of floors like a house number. */
export function Picture({ image, city, level = 0, mortgaged }: { image: ImageRef; city: boolean; level?: number; mortgaged?: boolean }) {
  const abroad = !city && image.type === 'flag'; // an airport of that country
  return (
    <>
      {city && <span className={`bd-cloth ${image.type}`} aria-hidden><Img image={image} /></span>}
      <span className={`bd-pic ${image.type}`}>
        <Img image={abroad ? { type: 'art', id: 'airport' } : image} />
        {abroad && <span className="bd-mark"><Img image={image} /></span>}
        {level > 0 && <span key={level} className="bd-house" />}
        {mortgaged && <span className="bd-shutter" />}
        {level > 0 && <span className="bd-floors num">{level}</span>}
      </span>
    </>
  );
}

/** What a square says about itself. */
interface Face {
  name: string;
  under: string; // price, rent or amount
  stairs?: string; // second label of the lift corner
  band?: string;
  owner?: string; // colour
  level: number;
  mortgaged: boolean;
  lit: boolean;
}

export const TileView = memo(function TileView({
  tile, side, strip, name, under, stairs, band, owner, level, mortgaged, selected, pressed, lit, enough, onTile,
}: Face & {
  tile: Tile;
  side: number;
  strip?: 'top' | 'bottom'; // in a row with others as in the upper or the lower row, not in its place on the ring
  selected?: boolean;
  pressed?: boolean; // picked, where squares can be picked
  enough: number; // a comfortable size of type, in tile widths
  onTile?: (index: number) => void;
}) {
  const cell = tileCell(side, tile.index), { row, col } = cell;
  const edge = strip && cell.edge !== 'corner' ? strip : cell.edge;
  const { x, y } = strip ? { x: tile.index % side, y: 0 } : tileBox(side, tile.index);
  const depth = depthOf(side);
  const across = edge === 'corner' ? depth * (stairs ? 0.45 : 0.9) : edge === 'top' || edge === 'bottom' ? 0.9 : depth - (band ? COIN / 2 + 0.1 : WINDOW + 0.17);
  const room = across - (tile.kind === 'airport' ? 0.1 : tile.kind === 'tax' ? 0.07 : 0);
  const classes = ['bd-tile', edge, `k-${tile.kind}`, tile.kind === 'card' && `d-${tile.deck}`, owner && 'owned', mortgaged && 'shut', selected && 'selected', lit && 'lit', level > 0 && `f${level}`];
  const style = { ...(!strip && { gridRow: row, gridColumn: col }), '--x': x, '--y': y, '--g': band, '--o': owner } as CSSProperties;
  return (
    <button type="button" className={classes.filter(Boolean).join(' ')} style={style} title={name} aria-label={name} aria-pressed={pressed} data-tile={tile.index} onClick={() => onTile?.(tile.index)}>
      {stairs && <span className="bd-stairs">{stairs}</span>}
      <span className="bd-text">
        <Name text={name} room={room} enough={enough} />
        {under && (tile.kind === 'holiday' ? <span className="bd-pot"><Bulbs text={under} height={10} dim={false} /></span> : <span className="bd-under num">{under}</span>)}
      </span>
      <Picture image={tileImage(tile)} city={!!band} level={level} mortgaged={mortgaged} />
      {lit && <span className="bd-flash" />}
    </button>
  );
});

/** Sizes that the styles of a square need, in tile widths. */
export const measures = (side: number) => ({
  '--n': spanOf(side), '--gap': GAP, '--kerb': KERB, '--d': depthOf(side), '--side': side, '--coin': COIN, '--window': WINDOW, '--stairs': STAIRS,
}) as CSSProperties;

/** What every square of a board shows now. */
export function useFaces(board: Board): (tile: Tile) => Face {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const running = useGame();
  const settings = useStore((s) => s.room?.settings);
  const lit = useStore((s) => s.fx.lit);
  const game = running?.board === board ? running : null; // the Studio previews boards that are not being played
  const under = (tile: Tile) => {
    if (isOwnable(tile)) {
      const holding = game?.state.owned[tile.index];
      if (!game || !holding) return M(tile.price);
      if (holding.mortgaged) return '';
      return tile.kind === 'company' ? `×${rentOf(game, tile.index, 1)}` : M(rentOf(game, tile.index));
    }
    if (tile.kind === 'tax') return tile.mode === 'percent' ? `${tile.amount}%` : M(tile.amount);
    if (tile.kind === 'start' && settings) return `+${M(settings.salary)}`;
    if (tile.kind === 'holiday' && game?.settings.holidayCash && game.state.pot > 0) return M(game.state.pot);
    return '';
  };
  return (tile) => {
    const holding = game?.state.owned[tile.index];
    const owner = holding && game!.state.players[holding.owner];
    return {
      name: T(tile.name), under: under(tile), stairs: tile.kind === 'lift' ? L('On the\nstairs', 'კიბით\nმიდიხარ') : undefined,
      band: tile.kind === 'property' ? board.groups[tile.group].color : undefined, owner: owner && PLAYER_COLORS[owner.color],
      level: holding?.level ?? 0, mortgaged: holding?.mortgaged ?? false, lit: !!game && lit === tile.index,
    };
  };
}

export function BoardGrid({ board, selected, onTile, children }: {
  board: Board; selected?: number | null; onTile?: (index: number) => void; children?: ReactNode;
}) {
  const face = useFaces(board);
  const running = useGame();
  const lit = useStore((s) => s.fx.lit);
  const game = running?.board === board ? running : null;
  const { side } = board;
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(940); // of the board, roughly: smaller tiles break their names earlier
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.max(320, Math.round(entry.contentRect.width / 40) * 40)));
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);

  return (
    <div className="bd" ref={root}>
      <div className="bd-grid" style={measures(side)}>
        {board.tiles.map((tile) => (
          <TileView key={tile.index} tile={tile} side={side} {...face(tile)} selected={selected === tile.index} enough={(12.5 * spanOf(side)) / width} onTile={onTile} />
        ))}
        <div className="bd-centre">
          {game && (
            <div className="bd-glow" aria-hidden>
              {board.tiles.map(({ index }) => {
                const holding = game.state.owned[index];
                if (!holding || holding.mortgaged) return null;
                const { row, col, edge } = tileCell(side, index);
                const at = edge === 'top' || edge === 'bottom' ? col : row;
                return <i key={index} className={`${edge} ${lit === index ? 'lit' : ''}`} style={{ '--i': at - 2, color: poolOf(PLAYER_COLORS[game.state.players[holding.owner].color]) } as CSSProperties} />;
              })}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

const MINI_COLORS: Partial<Record<Tile['kind'], string>> = {
  airport: 'var(--sky-5)', company: 'var(--sky-5)', tax: 'var(--sky-4)', card: 'var(--sky-4)',
};

/** Colour-only thumbnail of a board. */
export function MiniBoard({ recipe, row, size = 72 }: { recipe: BoardRecipe; row: number; size?: number }) {
  const board = useMemo(() => buildBoard(recipe, row), [recipe, row]);
  const cells = board.side + 2;
  return (
    <svg className="bd-mini" width={size} height={size} viewBox={`0 0 ${cells} ${cells}`} aria-hidden>
      {board.tiles.map((tile) => {
        const { row, col } = tileCell(board.side, tile.index);
        const fill = tile.kind === 'property' ? board.groups[tile.group].color : MINI_COLORS[tile.kind] ?? 'var(--con-1)';
        return <rect key={tile.index} x={col - 0.92} y={row - 0.92} width={0.84} height={0.84} rx={0.14} fill={fill} />;
      })}
    </svg>
  );
}
