// Time left for the current turn: the electronic clock over the entrance.
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MAX_GRANTS } from '../../../shared/queries.ts';
import type { Game } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { act, serverNow, useL, useStore } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Button } from '../ui/index.tsx';

/** Milliseconds left until a moment, refreshed four times a second. */
export function useLeft(until: number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, until - now);
}

const LAMPS = 18; // under the digits; they go out one by one

export function Timer({ game, deadline }: { game: Game; deadline: number }) {
  const L = useL();
  const me = useStore((s) => s.me);
  const { state, settings } = game;
  const left = useLeft(deadline);
  const seconds = Math.ceil(left / 1000);
  const mine = state.turn === me;
  const total = settings.turnSeconds * 1000 + state.granted * 60_000;
  useEffect(() => { if (mine && seconds > 0 && seconds <= 5) sfx('tick'); }, [mine, seconds]);
  const canGrant = !mine && state.players[me] && !state.players[me].out && state.granted < MAX_GRANTS;
  return (
    <div className={`bd-timer ${seconds <= 15 ? 'late' : ''}`}>
      {canGrant && (
        <Button kind="ghost" size="small" onClick={() => act({ type: 'grantTime' })}><Plus />{L('Give 1 min', '1 წუთი მიეცი')}</Button>
      )}
      <div className="bd-clock">
        <Bulbs text={`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`} height={30} />
        <span aria-hidden>{Array.from({ length: LAMPS }, (_, i) => <i key={i} className={i < (left / total) * LAMPS ? 'on' : ''} />)}</span>
      </div>
    </div>
  );
}
