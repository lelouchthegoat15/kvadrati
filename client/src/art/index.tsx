// Built-in illustrations: hand-drawn flat SVG on a 64x64 grid.
// A picture dropped into ./raster/<id>.(png|webp|jpg) replaces the SVG with the same id.
import type { JSX } from 'react';
import { EMBLEMS } from './emblems.tsx';
import { FACADES } from './facades.tsx';
import { MAP_COVERS } from './maps.tsx';
import { PLACES } from './places.tsx';

const files = import.meta.glob<string>([
  './raster/*.{png,webp,jpg}',
  '!./raster/{pigeon,cat,dog,ac,dish,cone,scooter,washer,chair,cart,drill,router,cactus,tv,umbrella,key}.*',
], { eager: true, query: '?url', import: 'default' });
const RASTER = new Map(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]));

const TILES: Record<string, JSX.Element> = { ...EMBLEMS, ...FACADES, ...MAP_COVERS };
const SCENES: Record<string, JSX.Element> = { ...PLACES, ...TILES };

/** Every built-in picture except the players' pieces. */
export const ART_IDS: string[] = Object.keys(SCENES);

const UNKNOWN = (
  <>
    <path fill="#173d4a" d="M4 4h56v56H4z" />
    <path fill="#ffc23d" d="M14 14h16v16H14zM34 34h16v16H34z" />
    <path fill="#3a6d7d" d="M34 14h16v16H34zM14 34h16v16H14z" />
  </>
);

function Picture({ id, svg, cover }: { id: string; svg: JSX.Element; cover?: boolean }) {
  const url = RASTER.get(id);
  if (url) return <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: cover ? 'cover' : 'contain' }} />;
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" preserveAspectRatio={cover ? 'xMidYMid slice' : undefined} aria-hidden="true">
      {svg}
    </svg>
  );
}

export function Art({ id }: { id: string }) {
  return <Picture id={id} svg={Object.hasOwn(SCENES, id) ? SCENES[id] : UNKNOWN} cover={Object.hasOwn(TILES, id)} />;
}
