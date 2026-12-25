// Somebody in the players panel is being looked at: the lights go out everywhere but on their squares (BoardGrid), and in the courtyard everybody's
// money stands as a skyline. The higher the tower the richer; only the one of the player looked at has its lights on.
import { Building2, Crown, Wallet } from 'lucide-react';
import type { CSSProperties } from 'react';
import { netWorth, tilesOf } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Game } from '../../../shared/types.ts';
import { tileImage, useCount } from '../panels/bits.tsx';
import { bySet } from '../panels/worth.ts';
import { useL, useMoney, useName, useStore } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Badge, Img } from '../ui/index.tsx';
import './spotlight.css';

let timer = 0;
/** Who is looked at. Not at once, or the board would flicker under a pointer that only passes; from one to the next there is no wait. */
export function shineOn(id: string | null) {
  clearTimeout(timer);
  timer = window.setTimeout(() => useStore.setState({ spot: id }), id && useStore.getState().spot ? 0 : id ? 110 : 90);
}

export function Spotlight({ game, id }: { game: Game; id: string }) {
  const L = useL();
  const M = useMoney();
  const N = useName();
  const { state, board } = game;
  const all = state.order.map((p) => state.players[p]).filter((p) => !p.out).map((p) => ({ ...p, worth: netWorth(game, p.id) }));
  const who = all.find((p) => p.id === id)!, most = Math.max(1, ...all.map((p) => p.worth));
  const place = 1 + all.filter((p) => p.worth > who.worth).length, equal = all.every((p) => p.worth === who.worth);
  const shown = useCount(who.worth);
  const sets = bySet(board, tilesOf(game, id));
  return (
    <div className="sp-view" style={{ '--c': PLAYER_COLORS[who.color], '--count': all.length } as CSSProperties} aria-hidden>
      <header>
        <span className="sp-face"><Badge token={who.token} color={who.color} size="100%" alive /></span>
        <div>
          <h3>{N(who)}</h3>
          <p className={place === 1 && !equal ? 'first' : ''}>
            {equal ? L('Everybody has the same', 'ყველას თანაბრად აქვს') : place === 1 ? <><Crown />{L('The richest', 'ყველაზე მდიდარი')}</> : L(`Place ${place} of ${all.length}`, `მე-${place} ადგილი ${all.length}-დან`)}
          </p>
        </div>
        <span className="sp-sum m-glass"><Bulbs text={M(shown).replace(/[\s,]/g, '')} height={34} dim={false} /></span>
      </header>
      <ol className="sp-sky">
        {all.map((p) => (
          <li key={p.id} className={p.id === id ? 'on' : ''} style={{ '--c': PLAYER_COLORS[p.color], '--share': Math.max(0, p.worth / most) } as CSSProperties}>
            <span className="sp-top">{p.worth === most && !equal && <Crown />}<Badge token={p.token} color={p.color} size="100%" /></span>
            <span className="sp-tower"><i /><i /></span>
            <b className="num">{all.length > 8 ? M(p.worth).replace(/[$₾]/, '') : M(p.worth)}</b>
          </li>
        ))}
      </ol>
      <footer>
        <p><Wallet />{L('Cash', 'ფული')}<b className="num">{M(who.cash)}</b></p>
        <p><Building2 />{L('Property', 'ქონება')}<b className="num">{M(who.worth - who.cash)}</b></p>
        {sets.length > 0 && (
          <ul>
            {sets.map((s) => (
              <li key={s.id} className={s.tiles.length === s.size ? 'full' : ''}>
                <span><Img image={tileImage(board.tiles[s.tiles[0]] as Parameters<typeof tileImage>[0])} /></span>
                <i>{Array.from({ length: s.size }, (_, i) => <i key={i} className={i < s.tiles.length ? 'on' : ''} />)}</i>
              </li>
            ))}
          </ul>
        )}
      </footer>
    </div>
  );
}
