// Tells the background music when a game gets tense.
import { useEffect } from 'react';
import { alive, isOwnable, maxCash, rentOf } from '../../../shared/queries.ts';
import type { Game } from '../../../shared/types.ts';
import { setTense, useMusic } from '../audio.ts';
import { useGame, useStore } from '../store.ts';

/** Nearly everything is sold, or most of it and one bad roll could throw every third player out. In games of bots that is about halfway through. */
function isTense(game: Game) {
  const { board, state } = game;
  const owned = Object.entries(state.owned), sold = owned.length / board.tiles.filter(isOwnable).length;
  if (sold < 0.75) return false;
  const players = alive(game);
  const inDanger = players.filter((id) => owned.some(([tile, { owner }]) => owner !== id && rentOf(game, Number(tile)) > maxCash(game, id)));
  return sold > 0.95 || inDanger.length >= players.length / 3;
}

export function Music() {
  const game = useGame();
  const playing = useStore((s) => s.room?.phase === 'playing');
  useEffect(() => {
    if (!playing || !game) setTense(false);
    else if (!useMusic.getState().tense && isTense(game)) setTense(true); // from now on until the end
  }, [playing, game?.state]);
  return null;
}
