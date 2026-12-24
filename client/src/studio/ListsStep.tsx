// Step 2: everything on the board that is not a country, as plain lists. A row opens its sheet.
import { Pencil, Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ImageRef, PlaceDef, TaxDef } from '../../../shared/types.ts';
import { useL, useMoney } from '../store.ts';
import { IconButton, Img } from '../ui/index.tsx';
import { CORNER_IDS, DECKS, type Desk } from './draft.ts';
import { useText } from './fields.tsx';
import { kindOf, PRICE, type PlaceKind } from './places.ts';

function Row({ image, name, value, onOpen, onRemove }: { image: ImageRef; name: string; value?: string; onOpen: () => void; onRemove?: () => void }) {
  const L = useL();
  return (
    <li>
      <button type="button" onClick={onOpen}><span className="st-win"><Img image={image} /></span><b>{name || '—'}</b>{value && <span className="num">{value}</span>}<Pencil /></button>
      {onRemove && <IconButton label={L(`Take off the board: ${name}`, `დაფიდან მოხსნა: ${name}`)} onClick={onRemove}><X /></IconButton>}
    </li>
  );
}

const List = ({ title, n, children, foot }: { title: string; n?: number; children: ReactNode; foot?: ReactNode }) => (
  <section className="st-list"><h3>{title}{n !== undefined && <i className="num">{n}</i>}</h3><ul>{children}</ul>{foot}</section>
);

export function ListsStep({ desk, onAdd }: { desk: Desk; onAdd: (kind: PlaceKind) => void }) {
  const L = useL();
  const T = useText();
  const M = useMoney();
  const { draft, select, edit } = desk;
  const places = (kind: PlaceKind) => {
    const { key, image, words } = kindOf(kind);
    const here = draft[key] as (PlaceDef & Partial<TaxDef>)[];
    const value = (p: PlaceDef & Partial<TaxDef>) => (kind === 'tax' ? (p.mode === 'percent' ? `${p.amount}%` : M(p.amount!)) : M(p.price ?? PRICE[kind]));
    return (
      <List
        title={T(words.title)} n={here.length}
        foot={<button type="button" className="st-add" onClick={() => onAdd(kind)}><Plus />{T(words.add)}</button>}
      >
        {here.map((p) => (
          <Row
            key={p.id} image={p.image ?? image(p)} name={T(p.name)} value={value(p)} onOpen={() => select({ kind, id: p.id })}
            onRemove={() => edit((d) => ({ ...d, [key]: here.filter((x) => x.id !== p.id) }))}
          />
        ))}
      </List>
    );
  };
  return (
    <div className="st-scroll st-lists">
      <div>
        {places('airport')}
        {places('company')}
      </div>
      <div>
        <List title={L('Cards', 'ბარათები')}>
          {DECKS.map((id) => {
            const { name, cards } = draft.decks[id];
            return <Row key={id} image={{ type: 'art', id }} name={T(name)} value={L(`${cards.length} cards`, `${cards.length} ბარათი`)} onOpen={() => select({ kind: 'deck', id })} />;
          })}
        </List>
        {places('tax')}
        <List title={L('Corners and floors', 'კუთხეები და სართულები')}>
          {CORNER_IDS.map((id) => <Row key={id} image={draft.corners[id].image ?? { type: 'art', id }} name={T(draft.corners[id].name)} onOpen={() => select({ kind: 'corner', id })} />)}
          <Row image={{ type: 'art', id: 'f-tukhareli' }} name={L('Names of the floors', 'სართულების სახელები')} onOpen={() => select({ kind: 'levels' })} />
        </List>
      </div>
    </div>
  );
}
