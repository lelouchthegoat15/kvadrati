// What /admin puts on everybody's screen. The board stays usable underneath, and everybody can close it for themselves.
import { X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { Show } from '../../../shared/admin.ts';
import { useSound } from '../audio.ts';
import { endShow, useL, useStore } from '../store.ts';
import { IconButton } from '../ui/index.tsx';
import './stage.css';

export function Stage() {
  const { text, picture, sound } = useStore((s) => s.shows);
  return (
    <>
      {picture && <Picture key={picture.id} show={picture} />}
      {text?.kind === 'text' && <Text key={text.id} show={text} />}
      {sound?.kind === 'audio' && <Player key={sound.id} show={sound} />}
    </>
  );
}

/** The time starts once the player is looking: somebody in another tab sees it when they come back. */
function useEnd(show: Show, seconds: number | null) {
  useEffect(() => {
    if (seconds === null) return;
    let timer = 0;
    const begin = () => { if (!document.hidden && !timer) timer = window.setTimeout(() => endShow(show.id), seconds * 1000); };
    begin();
    document.addEventListener('visibilitychange', begin);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', begin);
    };
  }, [show, seconds]);
}

function Text({ show }: { show: Extract<Show, { kind: 'text' }> }) {
  useEnd(show, show.seconds);
  const word = Math.max(...show.text.split(' ').map((w) => w.length)); // the longest one has to fit into a line
  return <div className="st-text" role="status"><b style={{ '--n': show.text.length, '--word': word } as CSSProperties}>{show.text}</b></div>;
}

function Picture({ show }: { show: Show }) {
  const L = useL();
  const muted = useSound((s) => s.muted);
  useEnd(show, 'seconds' in show ? show.seconds : null);
  return (
    <div className="st-picture">
      {show.kind === 'image' && <img src={show.src} alt="" onError={() => endShow(show.id)} />}
      {show.kind === 'video' && <Player show={show} />}
      {show.kind === 'youtube' && (
        <iframe title="YouTube" allow="autoplay; encrypted-media" src={`https://www.youtube-nocookie.com/embed/${show.video}?autoplay=1&playsinline=1${muted ? '&mute=1' : ''}`} />
      )}
      <IconButton label={L('Close', 'დახურვა')} onClick={() => endShow(show.id)}><X /></IconButton>
    </div>
  );
}

/** A film or a sound, as loud as this player has set the game. */
function Player({ show }: { show: Extract<Show, { kind: 'video' | 'audio' }> }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const volume = useSound((s) => (s.muted ? 0 : s.master));
  useEffect(() => { ref.current!.volume = volume; }, [volume]);
  useEffect(() => {
    const el = ref.current!;
    el.play().catch(() => { // no sound before the first click on the page: then at least the picture
      if (show.kind !== 'video' || !el.isConnected) return;
      el.muted = true;
      void el.play().catch(() => {});
    });
  }, [show]);
  const props = { ref, src: show.src, onEnded: () => endShow(show.id), onError: () => endShow(show.id) };
  return show.kind === 'video' ? <video {...props} playsInline /> : <audio {...props} />;
}
