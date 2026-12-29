import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { Stage } from './admin/Stage.tsx';
import { BoardView } from './board/BoardView.tsx';
import { Home } from './home/Home.tsx';
import { BrandBar } from './lobby/BrandBar.tsx';
import { ChatPanel } from './lobby/ChatPanel.tsx';
import { JoinOverlay } from './lobby/JoinOverlay.tsx';
import { MapsModal } from './lobby/MapsModal.tsx';
import { PlayersPanel } from './lobby/PlayersPanel.tsx';
import { SettingsPanel } from './lobby/SettingsPanel.tsx';
import { SharePanel } from './lobby/SharePanel.tsx';
import { GameOver } from './panels/GameOver.tsx';
import { HelpModal } from './panels/HelpModal.tsx';
import { PropertiesPanel } from './panels/PropertiesPanel.tsx';
import { StatsModal, StatsPanel } from './panels/Stats.tsx';
import { TradeModal, ViewTradeModal } from './panels/TradeModal.tsx';
import { TradesPanel } from './panels/TradesPanel.tsx';
import { PhoneRoom } from './phone/Phone.tsx';
import { Music } from './sound/Music.tsx';
import { codeIn, openModal, useL, useMySeat, useStore, useT } from './store.ts';
import { Button, Modal } from './ui/index.tsx';

export function App() {
  const L = useL();
  const lang = useStore((s) => s.lang);
  const room = useStore((s) => s.room);
  const conn = useStore((s) => s.conn);
  const path = useStore((s) => s.path);
  const myTurn = useStore((s) => s.room?.phase === 'playing' && s.room.game?.turn === s.me);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { document.title = myTurn ? `${L('Your turn', 'შენი სვლაა')} · Kvadrati` : 'Kvadrati'; });
  return (
    <>
      {room ? <Room /> : !codeIn(path) && <Home />}
      <Modals />
      {room && <Stage />}
      <Toasts />
      <Music />
      {conn === 'lost' && <div className="ui-toasts"><div className="ui-toast">{L('Connection lost. Reconnecting…', 'კავშირი გაწყდა. ვაკავშირებთ…')}</div></div>}
    </>
  );
}

const Studio = lazy(() => import('./studio/Studio.tsx').then((m) => ({ default: m.Studio }))); // large, and most people never open it
const BuildsModal = lazy(() => import('./builds/BuildsModal.tsx').then((m) => ({ default: m.BuildsModal })));
const PublishModal = lazy(() => import('./builds/PublishModal.tsx').then((m) => ({ default: m.PublishModal })));
const AiModal = lazy(() => import('./builds/AiModal.tsx').then((m) => ({ default: m.AiModal })));
const PHONE = matchMedia('(max-width: 1080px)');
const watchPhone = (tell: () => void) => { PHONE.addEventListener('change', tell); return () => PHONE.removeEventListener('change', tell); };

function Room() {
  const L = useL();
  const phase = useStore((s) => s.room!.phase);
  const wide = useStore((s) => s.wide);
  const seat = useMySeat();
  const phone = useSyncExternalStore(watchPhone, () => PHONE.matches);
  const lobby = phase === 'lobby';
  const [peek, setPeek] = useState(false); // the game is over, and the result is put aside to look at the board
  useEffect(() => setPeek(false), [phase]);
  const board = (
    <>
      <BoardView>
        {lobby && !seat && <JoinOverlay />}
        {phase === 'over' && !peek && <GameOver onPeek={() => setPeek(true)} />}
      </BoardView>
      {peek && <Button className="gp-over-back" onClick={() => setPeek(false)}>{L('Show the result', 'შედეგის ჩვენება')}</Button>}
    </>
  );
  if (phone) return <PhoneRoom>{board}</PhoneRoom>;
  return (
    <div className={`rm ${wide ? 'wide' : ''}`}>
      <div className="rm-side">
        <BrandBar />
        <SharePanel />
        <div className="grow"><ChatPanel /></div>
      </div>
      <main className="rm-board">{board}</main>
      <div className="rm-side">
        <PlayersPanel />
        <div className="grow">
          {lobby && <SettingsPanel />}
          {phase === 'playing' && <><TradesPanel /><PropertiesPanel /></>}
          {phase === 'over' && <StatsPanel />}
        </div>
      </div>
    </div>
  );
}

function Modals() {
  const L = useL();
  const modal = useStore((s) => s.modal);
  const close = () => openModal(null);
  if (!modal) return null;
  switch (modal.kind) {
    case 'trade': return <TradeModal key={modal.counter?.id ?? modal.to} to={modal.to} counter={modal.counter} onClose={close} />;
    case 'viewTrade': return <ViewTradeModal trade={modal.trade} sure={modal.sure} onClose={close} />;
    case 'maps': return <MapsModal onClose={close} />;
    case 'studio': return <Suspense><Studio start={modal.recipe} rules={modal.rules} build={modal.build} fresh={modal.fresh} onClose={close} /></Suspense>;
    case 'builds': return <Suspense><BuildsModal key={modal.id} id={modal.id} wall={modal.wall} last={modal.last} first={modal.sort} onClose={close} /></Suspense>;
    case 'publish': return <Suspense><PublishModal build={modal.build} replaces={modal.replaces} onTable={modal.onTable} onBack={modal.back && (() => openModal(modal.back!))} onClose={close} /></Suspense>;
    case 'ai': return <Suspense><AiModal base={modal.base} own={modal.build} wish={modal.wish} made={modal.made} onClose={close} /></Suspense>;
    case 'help': return <HelpModal onClose={close} />;
    case 'stats': return <StatsModal onClose={close} />;
    case 'settings': return <Modal title={<span className="px">{L('Room rules', 'ოთახის წესები')}</span>} onClose={close}><SettingsPanel readOnly /></Modal>;
  }
}

function Toasts() {
  const T = useT();
  const toasts = useStore((s) => s.toasts);
  return <div className="ui-toasts" role="status">{toasts.map((t) => <div key={t.id} className="ui-toast">{T(t.text)}</div>)}</div>;
}
