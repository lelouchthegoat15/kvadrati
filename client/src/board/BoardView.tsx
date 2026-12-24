// The board of the room with everything that happens in its courtyard.
import { Children, type ReactNode } from 'react';
import { openTile, useGame, useStore } from '../store.ts';
import { BoardGrid } from './BoardGrid.tsx';
import { Deed } from './Deed.tsx';
import { Pieces } from './Pieces.tsx';
import { Courtyard, Lobby } from './Yard.tsx';

const toggleTile = (index: number) => openTile(useStore.getState().tile === index ? null : index);

/** `children` cover the whole board (joining, game over). */
export function BoardView({ children }: { children?: ReactNode }) {
  const board = useStore((s) => s.board)!;
  const tile = useStore((s) => s.tile);
  const game = useGame();
  const covered = Children.toArray(children).length > 0;
  return (
    <div className={`bd-view ${covered ? 'covered' : ''}`}>
      <div className="bd-under-cover" inert={covered}>
        <BoardGrid board={board} selected={tile} onTile={toggleTile}>
          {game ? <Courtyard /> : <Lobby />}
        </BoardGrid>
        {game && <Pieces game={game} />}
        {tile !== null && board.tiles[tile] && <Deed board={board} index={tile} />}
      </div>
      {covered && <div className="bd-cover">{children}</div>}
    </div>
  );
}
