import { Check, PencilRuler } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { buildBoard, cityCount, fitRecipe } from '../../../shared/board.ts';
import { MAPS } from '../../../shared/content/maps.ts';
import type { BoardRecipe, Currency, GameSettings } from '../../../shared/types.ts';
import { BoardGrid } from '../board/BoardGrid.tsx';
import { BoardTabs } from '../builds/BoardTabs.tsx';
import { openModal, useIsHost, useL, useStore, useT } from '../store.ts';
import { loadTemplates } from '../studio/templates.ts';
import { Button, Img, Modal } from '../ui/index.tsx';
import { BoardWindow, putBoard } from './SettingsPanel.tsx';

interface Entry { key: string; name?: string; recipe: BoardRecipe; currency: Currency }

const READY = MAPS.map((recipe): Entry => ({ key: recipe.id, recipe, currency: recipe.region === 'georgia' ? 'GEL' : 'USD' }));
const isOwn = (recipe: BoardRecipe) => !MAPS.some((m) => m.id === recipe.id);

/** The wall with the boards: one button hangs one of them up in the room. */
export function MapsModal({ onClose }: { onClose: () => void }) {
  const L = useL();
  const T = useT();
  const isHost = useIsHost();
  const recipe = useStore((s) => s.room!.recipe);
  const settings = useStore((s) => s.room!.settings);
  const { row, currency } = settings;
  const [preview, setPreview] = useState<Entry | null>(null);
  const [saved] = useState(() => loadTemplates().filter((t) => isOwn(t.recipe)).map((t): Entry => ({ key: t.id, name: t.name, recipe: t.recipe, currency: t.settings.currency })));
  // The board on the table may be one that nobody has saved here. A published one hangs with the others.
  const published = useStore((s) => !!s.room!.build);
  const own = published || !isOwn(recipe) || saved.some((e) => e.recipe.id === recipe.id) ? saved : [{ key: 'here', recipe, currency }, ...saved];
  const active = [...READY, ...own].find((e) => e.recipe.id === recipe.id)?.key;
  const last = useRef(active); // the board in view on a phone: the one just looked at, else the one on the table
  const here = useRef<HTMLElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: 'nearest' }); }, [preview]);
  const nameOf = (e: Entry) => e.name ?? T(e.recipe.name);
  const use = (e: Entry) => { putBoard(e.recipe, e.currency); onClose(); };

  const facts = (e: Entry) => {
    const fitted = fitRecipe(e.recipe, row), cities = cityCount(fitted), sign = e.currency === 'GEL' ? '₾' : '$';
    return <p className="lb-facts">{L(`${fitted.groups.length} sets, ${cities} cities, ${sign}`, `${fitted.groups.length} კომპლექტი, ${cities} ქალაქი, ${sign}`)}</p>;
  };

  if (preview) {
    return (
      <Modal title={nameOf(preview)} onClose={() => setPreview(null)} width={1240}>
        <div className="lb-preview">
          <div>
            {facts(preview)}
            <div className="lb-preview-btns">
              {isHost && (preview.key === active ? <Chosen /> : <Button onClick={() => use(preview)}>{L('Choose', 'აირჩიე')}</Button>)}
              {isHost && <Button kind="dark" onClick={() => openModal({ kind: 'studio', recipe: preview.recipe, rules: { currency: preview.currency } })}><PencilRuler />{L('Change a copy', 'ასლის შეცვლა')}</Button>}
              <Button kind="dark" onClick={() => setPreview(null)}>{L('All boards', 'ყველა დაფა')}</Button>
            </div>
            <ul>
              {fitRecipe(preview.recipe, row).groups.map((g) => (
                <li key={g.id} style={{ '--c': g.color } as CSSProperties}><Img image={g.image} /><b>{T(g.name)}</b><span className="num">{g.cities.length}</span></li>
              ))}
            </ul>
          </div>
          <Whole recipe={preview.recipe} rules={{ ...settings, currency: preview.currency }} />
        </div>
      </Modal>
    );
  }

  const house = (e: Entry) => {
    const look = () => { last.current = e.key; setPreview(e); };
    return (
      <article key={e.key} className={`lb-house ${active === e.key ? 'on' : ''}`} ref={last.current === e.key ? here : undefined}>
        <h3>{nameOf(e)}</h3>
        <button type="button" className="lb-pane" tabIndex={-1} aria-hidden="true" onClick={look}><BoardWindow recipe={e.recipe} row={row} /></button>
        {facts(e)}
        {active === e.key ? <Chosen /> : isHost && <Button onClick={() => use(e)}>{L('Choose', 'აირჩიე')}</Button>}
        <button type="button" className="lb-more" onClick={look}>{L('Look closer', 'დაათვალიერე')}</button>
      </article>
    );
  };
  return (
    <Modal onClose={onClose} width={1720}>
      <div className="lb-boards">
        <header className="bu-head">
          <BoardTabs on="maps" />
          {!isHost && <p>{L('The host picks the board.', 'დაფას მასპინძელი ირჩევს.')}</p>}
        </header>
        <div className="lb-street">
          {READY.map(house)}
          {isHost && (
            <article className="lb-house new">
              <h3>{L('Your own', 'შენი დაფა')}</h3>
              <button type="button" className="lb-pane" tabIndex={-1} aria-hidden="true" onClick={() => openModal({ kind: 'studio' })}>
                <span className="lb-win"><svg viewBox={`0 0 ${row} ${row}`}><rect x=".5" y=".5" width={row - 1} height={row - 1} /></svg><b className="px">+</b></span>
              </button>
              <p className="lb-facts">{L('Your cities, prices and messages', 'შენი ქალაქები, ფასები, მესიჯები')}</p>
              <Button onClick={() => openModal({ kind: 'studio' })}>{L('Build your own', 'ააწყვე შენი დაფა')}</Button>
              <button type="button" className="lb-more" onClick={() => openModal({ kind: 'ai' })}>{L('Or ask an AI', 'ან AI-ს სთხოვე')}</button>
            </article>
          )}
        </div>
        {own.length > 0 && (
          <section className="lb-own">
            <h3>{L('Your boards', 'შენი დაფები')}</h3>
            <div>{own.map(house)}</div>
          </section>
        )}
      </div>
    </Modal>
  );
}

function Chosen() {
  const L = useL();
  return <p className="lb-chosen"><Check />{L('Chosen', 'არჩეულია')}</p>;
}

/** The whole board as it will lie on the table. */
export function Whole({ recipe, rules }: { recipe: BoardRecipe; rules: GameSettings }) {
  const board = useMemo(() => buildBoard(recipe, rules.row), [recipe, rules.row]);
  return <div className="lb-whole"><BoardGrid board={board} rules={rules}><div><Img image={recipe.image} /></div></BoardGrid></div>;
}
