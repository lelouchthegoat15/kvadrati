// Plays what happened (dice, steps, cards, money) before the new state is shown.
import type { GameEvent, GameState, LogItem } from '../../shared/types.ts';
import { sfx } from './audio.ts';
import { FLIGHT, planWalk } from './board/walk.ts';
import { commit, useStore, type Fx } from './store.ts';
import type { Mood } from './ui/faces.ts';

// store.ts and this file import each other, so the store is only touched when called.
const get = () => useStore.getState();
const set: typeof useStore.setState = (patch) => useStore.setState(patch);

let queue: { game: GameState; events: LogItem[] }[] = [];
let run = 0; // bumped to cancel a running playback
let busy = false;
let floatId = 0;

/** Never comes back when the playback was reset meanwhile, so an old animation cannot touch the new state. */
const wait = (ms: number) => {
  const mine = run;
  return new Promise<void>((done) => setTimeout(() => { if (run === mine) done(); }, ms));
};
const fx = (patch: Partial<Fx>) => set((s) => ({ fx: { ...s.fx, ...patch } }));

export function resetPlayback() {
  run++;
  queue = [];
  busy = false;
}

export function pushUpdate(game: GameState, events: LogItem[]) {
  queue.push({ game, events });
  if (!busy) void play();
}

/** A player makes a face for a while. */
export function feel(p: string, mood: Mood | 'talk', ms = 2000) {
  fx({ mood: { ...get().fx.mood, [p]: mood } });
  setTimeout(() => {
    const { [p]: now, ...rest } = get().fx.mood;
    if (now === mood) fx({ mood: rest });
  }, ms);
}

/** Money floating up over a player, who is pleased or not. */
function float(p: string, amount: number, mood: Mood | null = amount >= 200 ? 'rich' : amount > 0 ? 'glad' : amount > -200 ? 'sad' : 'broke') {
  if (!amount) return;
  if (mood) feel(p, mood);
  const id = ++floatId;
  fx({ floats: [...get().fx.floats, { id, p, amount }] });
  setTimeout(() => fx({ floats: get().fx.floats.filter((f) => f.id !== id) }), 1600);
}

function log(item: LogItem) {
  const { room } = get();
  if (room) set({ room: { ...room, log: [...room.log.slice(-119), item] } });
}

/** Holds a message up in front of the board for a while. */
export function showCard({ p, deck, card }: Extract<GameEvent, { e: 'card' }>) {
  const id = ++floatId;
  sfx(deck === 'phone' ? 'phone' : 'chat');
  fx({ card: { id, p, deck, card } });
  setTimeout(() => { if (get().fx.card?.id === id) fx({ card: null }); }, 5500);
}

async function play() {
  busy = true;
  while (queue.length) {
    const { game, events } = queue.shift()!;
    // Nobody is looking, or we are far behind: skip straight to the result.
    const fast = document.hidden || queue.length > 3;
    for (const item of events) {
      // 'turn' and 'offer' only make a sound, and that one is for people who are in another tab.
      if (!fast || item.ev.e === 'turn' || item.ev.e === 'offer') await animate(item.ev);
      log(item);
    }
    commit(game);
    fx({ pos: {} });
    if (game.phase === 'over' && events.some((x) => x.ev.e === 'win')) set({ tile: null, modal: null });
  }
  busy = false;
}

async function animate(ev: GameEvent) {
  const { me } = get();
  switch (ev.e) {
    case 'dice':
      sfx('dice');
      feel(ev.p, 'tense', 1250);
      fx({ dice: { n: get().fx.dice.n + 1, d: ev.d, rolling: true } });
      await wait(1050);
      fx({ dice: { ...get().fx.dice, rolling: false } });
      await wait(200);
      break;
    case 'move': {
      const id = ++floatId, { p, path, how } = ev;
      const landings = how === 'lift' ? [FLIGHT] : planWalk(path.length).hops.map((hop) => hop.at + hop.ms);
      if (how === 'lift') sfx('lift');
      fx({ pos: { ...get().fx.pos, [p]: path[path.length - 1] }, walk: { id, p, path, how } });
      setTimeout(() => { if (get().fx.walk?.id === id) fx({ walk: null }); }, landings[landings.length - 1] + 900);
      for (const [i, at] of landings.entries()) {
        await wait(at - (landings[i - 1] ?? 0));
        sfx('step', i);
      }
      await wait(280);
      break;
    }
    case 'card': showCard(ev); await wait(1700); break;
    case 'salary': sfx('cash'); float(ev.p, ev.amount); break;
    case 'cash': sfx(ev.amount > 0 ? 'cash' : 'pay'); float(ev.p, ev.amount); await wait(200); break;
    case 'pay': case 'rent':
      sfx(ev.to === me ? 'cash' : 'pay');
      float(ev.p, -ev.amount); float(ev.to, ev.amount);
      await wait(350);
      break;
    case 'tax': sfx('pay'); float(ev.p, -ev.amount); await wait(250); break;
    case 'holiday': sfx('holiday'); float(ev.p, ev.pot, null); feel(ev.p, 'rest', 3500); await wait(250); break;
    case 'buy': case 'sold':
      sfx('buy');
      float(ev.p, -ev.price, 'glad');
      fx({ lit: ev.tile });
      setTimeout(() => { if (get().fx.lit === ev.tile) fx({ lit: null }); }, 1200);
      break;
    case 'build': sfx('build'); float(ev.p, -ev.cost, 'glad'); break;
    case 'unbuild': sfx('unbuild'); float(ev.p, ev.refund, 'sad'); break;
    case 'mortgage': case 'sell': sfx('unbuild'); float(ev.p, ev.amount, 'sad'); break;
    case 'redeem': sfx('buy'); float(ev.p, -ev.amount, 'glad'); break;
    case 'auction': sfx('auction'); break;
    case 'bid': sfx('bid'); break;
    case 'unsold': sfx('decline'); break;
    case 'stuck': sfx('stuck'); feel(ev.p, 'dizzy', 3200); await wait(300); break;
    case 'free': sfx('free'); feel(ev.p, 'glad'); break;
    case 'offer': if (ev.trade.to === me) sfx('offer'); break;
    case 'trade': sfx('trade'); feel(ev.trade.from, 'love', 2600); feel(ev.trade.to, 'love', 2600); break;
    case 'decline': if (me === (ev.p === ev.trade.from ? ev.trade.to : ev.trade.from)) sfx('decline'); break;
    case 'notice': sfx('notice'); await wait(400); break;
    case 'bankrupt': sfx('bankrupt'); feel(ev.p, 'out'); await wait(700); break;
    case 'win': sfx('win'); feel(ev.p, 'star', 60_000); break;
    case 'turn': if (ev.p === me) sfx('turn'); break;
    case 'admin': {
      const { change } = ev;
      if (change.type === 'cash') { sfx(change.amount > 0 ? 'cash' : 'pay'); float(change.player, change.amount); }
      if (change.type === 'level') sfx(change.level ? 'build' : 'unbuild');
      if (change.type === 'lift' && !change.stuck) { sfx('free'); feel(change.player, 'glad'); }
      if (change.type === 'owner') {
        sfx('buy');
        fx({ lit: change.tile });
        setTimeout(() => { if (get().fx.lit === change.tile) fx({ lit: null }); }, 1200);
      }
      break;
    }
    default:
  }
}
