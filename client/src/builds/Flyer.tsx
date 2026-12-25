// A sheet on the notice board in the entrance hall: one published build. Whoever plays it tears off a strip at the bottom.
import { Bot, Dices, EyeOff, Flag, Grid3x3, Heart, Timer, Trophy, Users, Wallet, type LucideIcon } from 'lucide-react';
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { BuildInfo } from '../../../shared/builds.ts';
import { DEFAULT_SETTINGS, type GameSettings } from '../../../shared/types.ts';
import { MINI_COLORS, Ring } from '../board/BoardGrid.tsx';
import { labelOf } from '../board/label.ts';
import { HOUSE_RULES } from '../lobby/SettingsPanel.tsx';
import { formatMoney, useL, useStore, useT } from '../store.ts';
import { Img } from '../ui/index.tsx';
import './builds.css';

const KINDS: Record<string, string | undefined> = { A: MINI_COLORS.airport, C: MINI_COLORS.company, T: MINI_COLORS.tax, M: MINI_COLORS.card };
const STRIPS = 8;

/** The picture of a build, framed by its own squares. */
export function BuildWindow({ info: { squares, groups, image } }: { info: Pick<BuildInfo, 'squares' | 'groups' | 'image'> }) {
  const fills = useMemo(() => [...squares].map((c) => (c >= 'a' ? groups[c.charCodeAt(0) - 97]?.color : KINDS[c]) ?? 'var(--con-1)'), [squares, groups]);
  return (
    <span className="lb-win" style={{ '--n': squares.length / 4 + 1 } as CSSProperties}>
      <Ring fills={fills} />
      <span><Img image={image} /></span>
    </span>
  );
}

/** Always the same number for the same text, so that a sheet hangs the same way every time. */
const throwOf = (text: string) => [...text].reduce((n, c) => { const x = Math.imul(n ^ c.charCodeAt(0), 0x01000193); return (x ^ (x >>> 13)) >>> 0; }, 0x811c9dc5);
/** Every time a build has been played twice as often, one more strip is gone. The last one always stays. */
const tornOf = (id: string, plays: number) => {
  const gone = Math.min(STRIPS - 1, Math.floor(Math.log2(plays + 1)));
  const order = Array.from({ length: STRIPS }, (_, i) => i).sort((a, b) => throwOf(`${a}${id}`) - throwOf(`${b}${id}`));
  return new Set(order.slice(0, gone));
};
/** How a sheet hangs: a little askew, on a pin of one of five colours. */
export const hangOf = (id: string) => {
  const n = throwOf(id);
  return { '--turn': `${((n % 7) - 3) * 0.42}deg`, '--pin': `var(--pin-${n % 5})` } as CSSProperties;
};

/** What stands on the sheet and the strips below it, with the id where a telephone number would be. `name`, `note`, `by`: fields to write in, in place of the words. */
export function Sheet({ info, name, note, by }: { info: BuildInfo; name?: ReactNode; note?: ReactNode; by?: ReactNode }) {
  const L = useL();
  const T = useT();
  const torn = useMemo(() => tornOf(info.id, info.plays), [info.id, info.plays]);
  return (
    <>
      <span className="bu-paper">
        {name ?? <b className="bu-name">{T(info.name)}</b>}
        <BuildWindow info={info} />
        {note ?? (T(info.note) && <span className="bu-note">{T(info.note)}</span>)}
        <span className="bu-foot">
          <span className="bu-by">{by ?? info.by.name}</span>
          {info.likes > 0 && <i className="num" title={L('Likes', 'მოწონება')}><Heart className={info.liked ? 'on' : ''} />{info.likes}</i>}
          {info.plays > 0 && <i className="num" title={L('Games played', 'ნათამაშები')}><Dices />{info.plays}</i>}
        </span>
        {info.hidden && <span className="bu-hidden"><EyeOff />{L('Hidden after complaints. Only you see it.', 'საჩივრების გამო დამალულია. მხოლოდ შენ ხედავ.')}</span>}
      </span>
      <span className="bu-strips" aria-hidden>
        {Array.from({ length: STRIPS }, (_, i) => <i key={i} className={torn.has(i) ? 'torn' : ''}>{info.at > 0 && !torn.has(i) && <span>{info.id.split('-')[0]}</span>}</i>)}
      </span>
    </>
  );
}

export function Flyer({ info, mini, onOpen }: { info: BuildInfo; mini?: boolean; onOpen: () => void }) {
  // The name is broken into lines and scaled like on a square of the board. A small sheet has larger letters for its size.
  const { lines, size } = labelOf(useT()(info.name), 0.86, mini ? 0.145 : 0.11);
  const on = useStore((s) => s.room?.build?.id === info.id);
  return (
    <button type="button" className={`bu-flyer ${mini ? 'mini' : ''} ${on ? 'on' : ''}`} data-id={info.id} style={hangOf(info.id)} onClick={onOpen}>
      <Sheet info={info} name={<b className="bu-name" style={{ '--size': size } as CSSProperties}>{lines.join('\n')}</b>} />
    </button>
  );
}

/** What is different here from the usual rules. */
export function useDifferences(settings: GameSettings): { icon: LucideIcon; text: string }[] {
  const L = useL();
  const T = useT();
  const { currency, startingCash, salary, turnSeconds, maxRounds, row, maxPlayers, allowBots } = settings;
  const M = (n: number) => formatMoney(n, currency);
  const usual = DEFAULT_SETTINGS;
  const list: [boolean, LucideIcon, string][] = [
    [startingCash !== usual.startingCash, Wallet, L(`${M(startingCash)} to start with`, `საწყისი თანხა ${M(startingCash)}`)],
    [salary !== usual.salary, Flag, L(`${M(salary)} for each lap`, `წრის ბონუსი ${M(salary)}`)],
    [turnSeconds !== usual.turnSeconds, Timer, turnSeconds ? L(`${turnSeconds} seconds per turn`, `სვლაზე ${turnSeconds} წამი`) : L('No time limit', 'დრო ულიმიტოა')],
    [maxRounds !== usual.maxRounds, Trophy, L(`${maxRounds} rounds`, `${maxRounds} წრე`)],
    [row !== usual.row, Grid3x3, L(`${row} squares in a row`, `რიგში ${row} უჯრა`)],
    [maxPlayers !== usual.maxPlayers, Users, L(`Up to ${maxPlayers} players`, `მაქსიმუმ ${maxPlayers} მოთამაშე`)],
    ...HOUSE_RULES.map(({ key, icon, name }): [boolean, LucideIcon, string] => [settings[key] !== usual[key], icon, settings[key] ? T(name) : L(`Off: ${T(name)}`, `გამორთულია: ${T(name)}`)]),
    [allowBots !== usual.allowBots, Bot, L('Off: Bots', 'გამორთულია: ბოტები')],
  ];
  return list.flatMap(([different, icon, text]) => (different ? { icon, text } : []));
}

/** "11 sets, 26 cities, ₾" */
export function useFacts({ squares, groups, settings }: Pick<BuildInfo, 'squares' | 'groups' | 'settings'>) {
  const L = useL();
  const cities = [...squares].filter((c) => c >= 'a').length;
  const sign = settings.currency === 'GEL' ? '₾' : '$';
  return L(`${groups.length} sets, ${cities} cities, ${sign}`, `${groups.length} კომპლექტი, ${cities} ქალაქი, ${sign}`);
}
