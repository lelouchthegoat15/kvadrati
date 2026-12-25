import { useEffect } from 'react';
import { sfx } from '../audio.ts';
import { openModal, send, useL, useStore } from '../store.ts';
import { Flyer } from './Flyer.tsx';

/** On the home page: the three builds that are played most, and the way to all the others. */
export function Best() {
  const L = useL();
  const best = useStore((s) => s.best);
  const online = useStore((s) => s.conn === 'open');
  useEffect(() => { if (online) send({ t: 'builds', sort: 'top', find: '', from: 0 }); }, [online]);
  if (!best.length) return null;
  const open = (id?: string) => { sfx('click'); openModal({ kind: 'builds', id }); };
  return (
    <section className="bu-best">
      <header>
        <h2 className="px">{L('Community builds', 'დაფები')}</h2>
        <button type="button" onClick={() => open()}>{L('See all', 'ყველას ნახვა')}</button>
      </header>
      <div>{best.map((info) => <Flyer key={info.id} mini info={info} onOpen={() => open(info.id)} />)}</div>
    </section>
  );
}
