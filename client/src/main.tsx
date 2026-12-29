import { Component, lazy, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { MAPS } from '../../shared/content/maps.ts';
import { connect, send, useStore } from './store.ts';
import './styles.css';

/** Last resort: a screen that broke says so. Reloading brings the player back to their seat. */
class Safety extends Component<{ children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="ui-broken">
        <p>რაღაც გაფუჭდა. შენი ადგილი შენახულია.<br />Something broke. Your seat is kept.</p>
        <button type="button" className="ui-btn" onClick={() => location.reload()}>განახლება · Reload</button>
      </div>
    );
  }
}

if (import.meta.env.DEV) Object.assign(window, { kv: useStore, kvSend: send, kvMaps: MAPS });
// One square of the pixel type covers whole pixels of this screen (it is drawn on a grid of 12 per em).
const dot = () => document.documentElement.style.setProperty('--dot', `${12 / devicePixelRatio}px`);
dot();
addEventListener('resize', dot); // zooming as well
const Admin = lazy(() => import('./admin/Admin.tsx').then((m) => ({ default: m.Admin })));
const isAdmin = /^\/admin\/?$/.test(location.pathname);
if (!isAdmin) connect();
createRoot(document.getElementById('root')!).render(<Safety>{isAdmin ? <Suspense><Admin /></Suspense> : <App />}</Safety>);
