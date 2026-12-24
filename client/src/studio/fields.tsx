// What the sheets of paper are filled in with. Every label and every word on them is handwriting.
import { ChevronRight, ImageUp, Plus } from 'lucide-react';
import { useState, type CSSProperties, type DragEvent, type ReactNode } from 'react';
import { COUNTRIES } from '../../../shared/content/countries.ts';
import { autoRents, GROUP_COLORS } from '../../../shared/board.ts';
import type { CityDef, ImageRef, LocalText } from '../../../shared/types.ts';
import { ART_IDS } from '../art/index.tsx';
import { labelOf } from '../board/label.ts';
import { toast, useL, useMoney, useStore, useT } from '../store.ts';
import { Img } from '../ui/index.tsx';
import { matches, pictureFrom, withRent } from './draft.ts';

/** Like useT, but a text still missing in one language shows the other one. */
export function useText() {
  const T = useT();
  return (text: LocalText) => T(text).trim() || text.ka || '';
}
/** Browsers cannot divide a long Georgian word: it gets soft hyphens where the ring would break it. */
export const soft = (text: string) => text.replace(/[ა-ჰ]{11,}/g, (word) => labelOf(word).lines.map((line) => line.replace(/-$/, '')).join('\u00ad'));
/** ₾ or $ */
const useSign = () => useMoney()(0).replace('0', '');

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <div className={`st-field ${className}`}><span className="st-label">{label}</span>{children}</div>;
}

const NONE: LocalText = { en: '' };

/** A text in the reader's language. `need`: it cannot stay empty. `bare`: the label is only for screen readers. */
export function TextField({ label, value = NONE, onChange, max = 40, long, need, big, bare, fresh }: {
  label: string; value?: LocalText; onChange: (value: LocalText) => void; max?: number; long?: boolean; need?: boolean; big?: boolean; bare?: boolean; fresh?: boolean;
}) {
  const L = useL();
  const lang = useStore((s) => s.lang);
  const other = lang === 'ka' ? 'en' : 'ka';
  const [first] = useState(value);
  const [typed, setTyped] = useState(false);
  const missing = need && !value.en.trim() && !value.ka?.trim();
  // Not on a phone: its keyboard would cover the sheet before anybody has seen it.
  const [focus] = useState(() => fresh && window.matchMedia('(min-width: 1081px)').matches);
  const props = {
    className: `ui-input ${big ? 'big' : ''}`, maxLength: max, 'aria-label': label, 'aria-invalid': missing || undefined,
    value: value[lang] || (typed ? '' : value[other] ?? ''), autoFocus: focus,
    onFocus: (e: { target: { select(): void } }) => { if (focus && !typed) e.target.select(); },
    onChange: (e: { target: { value: string } }) => {
      setTyped(true);
      // A new name makes its old translation wrong, so that goes. The details have a line for a new one.
      const stale = !!first[lang]?.trim() && value[other] === first[other];
      onChange({ en: '', ...(stale ? {} : value), [lang]: e.target.value });
    },
  };
  return (
    <label className="st-field">
      {!bare && <span className="st-label">{label}</span>}
      {long ? <textarea rows={2} {...props} /> : <input {...props} />}
      {missing && <span className="st-missing">{L('Write something here.', 'აქ რამე დაწერე.')}</span>}
    </label>
  );
}

/** The same text for players who read the other language. Left empty, they see the first one. */
export function Translation({ value = NONE, onChange, max = 40, what }: { value?: LocalText; onChange: (value: LocalText) => void; max?: number; what?: string }) {
  const L = useL();
  const lang = useStore((s) => s.lang);
  const other = lang === 'ka' ? 'en' : 'ka';
  const label = what ?? L('Name in Georgian', 'სახელი ინგლისურად');
  return (
    <Field label={label}>
      <input
        className="ui-input" lang={other} aria-label={label} maxLength={max} placeholder={value[lang]} value={value[other] ?? ''}
        onChange={(e) => onChange({ ...value, [other]: e.target.value })}
      />
    </Field>
  );
}

export function NoteField({ value, onChange }: { value: LocalText | undefined; onChange: (value: LocalText | undefined) => void }) {
  const L = useL();
  const write = (t: LocalText) => onChange(t.en || t.ka ? t : undefined);
  return (
    <>
      <TextField label={L('A line on its title deed', 'წარწერა ქონების საბუთზე')} value={value} max={160} long onChange={write} />
      {value && <Translation what={L('The same line in Georgian', 'იგივე წარწერა ინგლისურად')} value={value} max={160} onChange={write} />}
    </>
  );
}

/** `auto`: what it is as long as nobody writes anything else; an empty field goes back to it. Keeps what is being typed until the field is left. */
export function NumberField({ value, auto, onChange, min = 0, max = 9999, label, unit }: {
  value: number | undefined; auto?: number; onChange: (value: number | undefined) => void; min?: number; max?: number; label: string; unit?: string;
}) {
  const sign = useSign();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <span className="st-num">
      <input
        className="ui-input num" inputMode="numeric" aria-label={label} value={typed ?? value ?? auto ?? ''}
        onFocus={(e) => e.target.select()} onBlur={() => setTyped(null)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
          setTyped(digits);
          if (digits) onChange(Math.min(max, Math.max(min, Number(digits))));
          else if (auto !== undefined) onChange(undefined);
        }}
      />
      <i>{unit ?? sign}</i>
    </span>
  );
}

/** Name left, number right. */
export function NumberLine({ children, ...field }: { children: ReactNode } & Parameters<typeof NumberField>[0]) {
  return <label className="st-line"><span>{children}</span><NumberField {...field} /></label>;
}

export function RentTable({ price, rents, levels, onChange }: {
  price: number; rents: CityDef['rents']; levels: LocalText[]; onChange: (rents: CityDef['rents']) => void;
}) {
  const L = useL();
  const T = useText();
  return (
    <Field label={L('Rent. Clear a number and it follows the price again.', 'ქირა. წაშალე რიცხვი და ისევ ფასს მიჰყვება.')}>
      <div className="st-rents">
        {autoRents(price).map((value, i) => {
          const label = i === 0 ? L('Empty land', 'ცარიელი მიწა') : T(levels[i - 1]);
          return (
            <NumberLine key={i} label={label} auto={value} value={rents?.[i] ?? undefined} onChange={(v) => onChange(withRent(rents, i, v))}>
              <i className={`st-house b${i}`} />{label}
            </NumberLine>
          );
        })}
      </div>
    </Field>
  );
}

let kept = false;
/** What hardly anybody needs. Once opened, it is open on the next sheet too. */
export function Details({ children }: { children: ReactNode }) {
  const L = useL();
  const [open] = useState(kept);
  return (
    <details className="st-more" open={open} onToggle={(e) => { kept = e.currentTarget.open; }}>
      <summary><ChevronRight />{L('Details', 'დეტალები')}</summary>
      <div>{children}</div>
    </details>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const L = useL();
  const known = GROUP_COLORS.includes(value);
  const any = L('Any other colour', 'სხვა ფერი');
  return (
    <div className="st-colors">
      {GROUP_COLORS.map((c, i) => (
        <button
          key={c} type="button" aria-label={L(`Colour ${i + 1}`, `ფერი ${i + 1}`)} aria-pressed={c === value} className={c === value ? 'on' : ''}
          style={{ background: c }} onClick={() => onChange(c)}
        />
      ))}
      <label className={known ? '' : 'on'} title={any} style={known ? {} : { background: value }}>
        <Plus /><input type="color" value={value} aria-label={any} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

const EMOJI = ['🏙️', '🏝️', '🏔️', '🌋', '🏜️', '🚀', '🛸', '🏟️', '⚓', '🎮', '🐈', '🤖', '🎸', '⚽', '👑', '🦖', '🎲', '🎪', '🏰', '🌈'];
const firstChar = (text: string) => [...new Intl.Segmenter().segment(text.trim())].at(-1)?.segment;

function usePicture(onChange: (image: ImageRef) => void) {
  return async (file: File | undefined) => {
    if (!file) return;
    const data = await pictureFrom(file);
    if (data) onChange({ type: 'upload', data });
    else toast('That file is not a picture. Try a JPG or PNG.', 'ეს ფაილი სურათი არ არის. სცადე JPG ან PNG.');
  };
}
const FileInput = ({ onFile }: { onFile: (file: File | undefined) => void }) => (
  <input type="file" accept="image/*" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
);

/** Picture and name, the top of every sheet. The picture can be clicked, dropped on, or chosen from what the game has. `now`: what the board shows. */
export function Identity({ now, value, onImage, children, color }: {
  now: ImageRef; value?: ImageRef; onImage?: (image: ImageRef | undefined) => void; children: ReactNode; color?: string;
}) {
  const L = useL();
  const T = useT();
  const [from, setFrom] = useState<'flag' | 'art' | 'emoji' | null>(null);
  const [query, setQuery] = useState('');
  const [over, setOver] = useState(false);
  const set = onImage ?? (() => {});
  const upload = usePicture(set);
  const photo = <><Img image={now} />{color && <i style={{ background: color }} />}</>;
  if (!onImage) return <div className="st-who"><span className="st-photo">{photo}</span><div>{children}</div></div>;
  const drop = {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files[0]); },
  };
  const kinds = [['flag', L('Flag', 'დროშა')], ['art', L('Drawing', 'ნახატი')], ['emoji', L('Emoji', 'ემოჯი')]] as const;
  const cell = (key: string, image: ImageRef, on: boolean, name: string) => (
    <button key={key} type="button" title={name} aria-label={name} aria-pressed={on} className={on ? 'on' : ''} onClick={() => set(image)}><Img image={image} /></button>
  );
  return (
    <>
      <div className={`st-who ${over ? 'over' : ''}`} {...drop}>
        <label className="st-photo" title={L('Choose your own picture', 'აირჩიე შენი სურათი')}>{photo}<b><ImageUp /></b><FileInput onFile={upload} /></label>
        <div>{children}</div>
      </div>
      <Field label={L('Picture', 'სურათი')}>
        <div className="st-from">
          <label className="st-pick up"><ImageUp />{L('Upload your own', 'ატვირთე შენი')}<FileInput onFile={upload} /></label>
          {kinds.map(([id, label]) => (
            <button key={id} type="button" className={`st-pick ${from === id ? 'on' : ''}`} aria-expanded={from === id} onClick={() => setFrom(from === id ? null : id)}>{label}</button>
          ))}
        </div>
        {from && (
          <div className={`st-pics ${from}`}>
            {from === 'flag' && (
              <>
                <input className="ui-input" placeholder={L('Search a country', 'მოძებნე ქვეყანა')} value={query} onChange={(e) => setQuery(e.target.value)} />
                {COUNTRIES.filter((c) => matches(query, c.name)).map((c) => cell(c.code, { type: 'flag', code: c.code }, value?.type === 'flag' && value.code === c.code, T(c.name)))}
              </>
            )}
            {from === 'art' && ART_IDS.map((id, i) => cell(id, { type: 'art', id }, value?.type === 'art' && value.id === id, L(`Drawing ${i + 1}`, `ნახატი ${i + 1}`)))}
            {from === 'emoji' && (
              <>
                <input
                  className="ui-input" placeholder={L('Type or paste any emoji', 'ჩაწერე ნებისმიერი ემოჯი')} value={value?.type === 'emoji' ? value.char : ''}
                  onChange={(e) => { const char = firstChar(e.target.value); if (char) set({ type: 'emoji', char }); }}
                />
                {EMOJI.map((char) => cell(char, { type: 'emoji', char }, value?.type === 'emoji' && value.char === char, char))}
              </>
            )}
          </div>
        )}
      </Field>
    </>
  );
}

/** − 12 + */
export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (value: number) => void; label: string }) {
  const L = useL();
  return (
    <span className="st-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={L('Less', 'ნაკლები')} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <b className="num" style={{ '--w': String(max).length } as CSSProperties}>{value}</b>
      <button type="button" aria-label={L('More', 'მეტი')} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}
