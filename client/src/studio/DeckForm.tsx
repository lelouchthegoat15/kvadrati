// The sheet of a card deck: every card is a message, who sent it, what it says and what it does.
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { GEORGIA_DECKS } from '../../../shared/content/georgia.ts';
import { WORLD_DECKS } from '../../../shared/content/world.ts';
import type { BoardRecipe, CardDef, CardEffect, DeckId } from '../../../shared/types.ts';
import { useL, useMoney } from '../store.ts';
import { Select } from '../ui/index.tsx';
import { MAX_CARDS, MIN_CARDS, patchIn, uid, type Desk } from './draft.ts';
import { Details, Field, Identity, NumberLine, TextField, Translation, useText } from './fields.tsx';

export function DeckForm({ desk, id }: { desk: Desk; id: DeckId }) {
  const L = useL();
  const T = useText();
  const does = useEffectText(desk.draft);
  const [open, setOpen] = useState<string | null>(null);
  const deck = desk.draft.decks[id];
  const { cards } = deck;
  const patch = (p: Partial<typeof deck>, tag?: string) => desk.edit((d) => ({ ...d, decks: { ...d.decks, [id]: { ...d.decks[id], ...p } } }), tag);
  const patchCard = (card: CardDef, p: Partial<CardDef>, tag: string) => patch({ cards: patchIn(cards, card.id, p) }, `${tag}-${card.id}`);
  const add = () => {
    const card: CardDef = { id: uid(), from: { en: 'Neighbour', ka: 'მეზობელი' }, text: { en: '' }, effect: { kind: 'cash', amount: 50 } };
    patch({ cards: [card, ...cards] });
    setOpen(card.id);
  };
  const load = (decks: typeof WORLD_DECKS) => { patch({ cards: decks[id].cards }); setOpen(null); };
  return (
    <>
      <Identity now={{ type: 'art', id }}>
        <TextField big need label={L('Name of the deck', 'დასტის სახელი')} value={deck.name} onChange={(name) => patch({ name }, `deck-${id}`)} />
        <p className="st-facts">{L('Whoever lands on this square draws one of these cards.', 'ვინც ამ უჯრაზე დადგება, აქედან ერთ ბარათს იღებს.')}</p>
      </Identity>
      <section className="st-deck">
        <header><h3>{L(`${cards.length} cards`, `${cards.length} ბარათი`)}</h3></header>
        {cards.length < MAX_CARDS && <button type="button" className="st-add" onClick={add}><Plus />{L('Write a new card', 'ახალი ბარათის დაწერა')}</button>}
        <ul>
          {cards.map((card) => {
            const [text, mood] = does(card.effect);
            const on = open === card.id;
            return (
              <li key={card.id} className={on ? 'open' : ''}>
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : card.id)}>
                  <b>{T(card.from) || L('Who sends it?', 'ვინ გზავნის?')}</b><i className={`num ${mood}`}>{text}</i>
                  {!on && <span>{T(card.text) || L('Nothing written yet', 'ჯერ არაფერი წერია')}</span>}
                </button>
                {on && (
                  <div>
                    <TextField need label={L('Who sends it', 'ვინ გზავნის')} value={card.from} onChange={(from) => patchCard(card, { from }, 'from')} />
                    <TextField need long fresh={!T(card.text)} max={240} label={L('What it says', 'რა წერია')} value={card.text} onChange={(t) => patchCard(card, { text: t }, 'text')} />
                    <EffectPicker effect={card.effect} onChange={(effect) => patchCard(card, { effect }, 'effect')} />
                    <Details>
                      <Translation what={L('Who sends it, in Georgian', 'ვინ გზავნის, ინგლისურად')} value={card.from} onChange={(from) => patchCard(card, { from }, 'from')} />
                      <Translation what={L('What it says, in Georgian', 'რა წერია, ინგლისურად')} max={240} value={card.text} onChange={(t) => patchCard(card, { text: t }, 'text')} />
                    </Details>
                    {cards.length > MIN_CARDS
                      ? <button type="button" className="st-quiet red" onClick={() => patch({ cards: cards.filter((c) => c.id !== card.id) })}><Trash2 />{L('Throw this card away', 'ამ ბარათის წაშლა')}</button>
                      : <p className="st-facts">{L(`A deck needs at least ${MIN_CARDS} cards, so this one stays.`, `დასტაში მინიმუმ ${MIN_CARDS} ბარათი უნდა იყოს, ამიტომ ეს რჩება.`)}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <Details>
        <Translation value={deck.name} onChange={(name) => patch({ name }, `deck-${id}`)} />
        <Field label={L('Swap all cards of this deck for ready-made ones', 'დასტის ყველა ბარათის შეცვლა მზა ბარათებით')}>
          <div className="st-from">
            <button type="button" className="st-pick" onClick={() => load(WORLD_DECKS)}>{L('World', 'მსოფლიო')}</button>
            <button type="button" className="st-pick" onClick={() => load(GEORGIA_DECKS)}>{L('Georgia', 'საქართველო')}</button>
          </div>
        </Field>
      </Details>
    </>
  );
}

// ---------------------------------------------------------------- what a card does

/** What a card does in two or three words, and whether the player will like it. */
function useEffectText({ corners }: BoardRecipe) {
  const L = useL();
  const T = useText();
  const M = useMoney();
  const to = { start: T(corners.start.name), holiday: T(corners.holiday.name), airport: L('next airport', 'აეროპორტი'), company: L('next company', 'კომპანია'), random: L('anywhere', 'სადაც მოხვდები') };
  return (effect: CardEffect): [string, 'good' | 'bad' | ''] => {
    switch (effect.kind) {
      case 'cash': return effect.amount > 0 ? [`+${M(effect.amount)}`, 'good'] : [M(effect.amount), 'bad'];
      case 'cashEach': return effect.amount > 0 ? [L(`+${M(effect.amount)} from each`, `ყველასგან +${M(effect.amount)}`), 'good'] : [L(`${M(effect.amount)} to each`, `ყველას ${M(effect.amount)}`), 'bad'];
      case 'poorest': return [L(`${M(-effect.amount)} to the poorest`, `ყველაზე ღარიბს ${M(-effect.amount)}`), 'bad'];
      case 'goto': return [`→ ${to[effect.target]}`, ''];
      case 'steps': return effect.steps > 0 ? [L(`${effect.steps} forward`, `${effect.steps} წინ`), ''] : [L(`${-effect.steps} back`, `${-effect.steps} უკან`), ''];
      case 'stuck': return [T(corners.lift.name), 'bad'];
      case 'freeCard': return [L('gets you out of the lift', 'ლიფტიდან გიშვებს'), 'good'];
      case 'repairs': return [L(`${M(-effect.perFloor)} per floor`, `სართულზე ${M(-effect.perFloor)}`), 'bad'];
      case 'nothing': return ['', ''];
    }
  };
}

type Target = Extract<CardEffect, { kind: 'goto' }>['target'];
type Choice = 'get' | 'pay' | 'fromEach' | 'toEach' | 'poorest' | `goto-${Target}` | 'forward' | 'back' | 'stuck' | 'freeCard' | 'repairs' | 'nothing';

function choiceOf(effect: CardEffect): Choice {
  switch (effect.kind) {
    case 'cash': return effect.amount > 0 ? 'get' : 'pay';
    case 'cashEach': return effect.amount > 0 ? 'fromEach' : 'toEach';
    case 'goto': return `goto-${effect.target}`;
    case 'steps': return effect.steps > 0 ? 'forward' : 'back';
    default: return effect.kind;
  }
}

function makeEffect(choice: Choice, amount = 50): CardEffect {
  switch (choice) {
    case 'get': return { kind: 'cash', amount };
    case 'pay': return { kind: 'cash', amount: -amount };
    case 'fromEach': return { kind: 'cashEach', amount };
    case 'toEach': return { kind: 'cashEach', amount: -amount };
    case 'poorest': return { kind: 'poorest', amount };
    case 'forward': return { kind: 'steps', steps: Math.min(12, amount) };
    case 'back': return { kind: 'steps', steps: -Math.min(12, amount) };
    case 'repairs': return { kind: 'repairs', perFloor: 25, perTower: 100 };
    case 'stuck': case 'freeCard': case 'nothing': return { kind: choice };
    default: return { kind: 'goto', target: choice.slice(5) as Target };
  }
}

function EffectPicker({ effect, onChange }: { effect: CardEffect; onChange: (effect: CardEffect) => void }) {
  const L = useL();
  const choice = choiceOf(effect);
  const options: { value: Choice; label: string }[] = [
    { value: 'get', label: L('Get money from the bank', 'ბანკი გიხდის') },
    { value: 'pay', label: L('Pay the bank', 'ბანკს უხდი') },
    { value: 'fromEach', label: L('Every player pays you', 'ყველა მოთამაშე გიხდის') },
    { value: 'toEach', label: L('Pay every player', 'ყველა მოთამაშეს უხდი') },
    { value: 'poorest', label: L('Pay the poorest player', 'ყველაზე ღარიბ მოთამაშეს უხდი') },
    { value: 'goto-start', label: L('Go to Start', 'გადადი სტარტზე') },
    { value: 'goto-holiday', label: L('Go to Day off', 'გადადი შვებულებაზე') },
    { value: 'goto-airport', label: L('Go to the next airport', 'გადადი უახლოეს აეროპორტზე') },
    { value: 'goto-company', label: L('Go to the next company', 'გადადი უახლოეს კომპანიაზე') },
    { value: 'goto-random', label: L('Go to a random square', 'გადადი შემთხვევით უჯრაზე') },
    { value: 'forward', label: L('Move forward', 'წადი წინ') },
    { value: 'back', label: L('Move back', 'წადი უკან') },
    { value: 'stuck', label: L('Get stuck in the lift', 'გაიჭედე ლიფტში') },
    { value: 'freeCard', label: L('Card that frees you from the lift', 'ლიფტიდან გამოსვლის ბარათი') },
    { value: 'repairs', label: L('Pay for every floor you own', 'გადაიხადე თითო სართულზე') },
    { value: 'nothing', label: L('Nothing, just a message', 'არაფერი, უბრალოდ შეტყობინებაა') },
  ];
  const steps = effect.kind === 'steps';
  const amount = 'amount' in effect ? Math.abs(effect.amount) : steps ? Math.abs(effect.steps) : undefined;
  const line = (label: string, value: number, max: number, write: (value: number) => void, unit?: string) => (
    <NumberLine key={`${choice}-${label}`} label={label} min={1} max={max} value={value} unit={unit} onChange={(v) => v && write(v)}>{label}</NumberLine>
  );
  return (
    <>
      <Field label={L('What it does', 'რას აკეთებს')}>
        <Select<Choice> label={L('What it does', 'რას აკეთებს')} value={choice} options={options} onChange={(c) => onChange(makeEffect(c, c === 'forward' || c === 'back' ? 3 : steps ? 50 : amount))} />
      </Field>
      {amount !== undefined && (steps
        ? line(L('How many squares', 'რამდენი უჯრა'), amount, 12, (v) => onChange(makeEffect(choice, v)), '')
        : line(L('How much', 'რამდენი'), amount, 2000, (v) => onChange(makeEffect(choice, v))))}
      {effect.kind === 'repairs' && (
        <>
          {line(L('For each floor', 'თითო სართულზე'), effect.perFloor, 500, (perFloor) => onChange({ ...effect, perFloor }))}
          {line(L('For each tower', 'თითო კოშკზე'), effect.perTower, 1000, (perTower) => onChange({ ...effect, perTower }))}
        </>
      )}
    </>
  );
}
