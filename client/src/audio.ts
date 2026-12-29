// Sound: effects by name and background music. Files in sound/sfx replace the built-in synthesis.
import { create } from 'zustand';
import { EFFECTS, LEVEL, TRIM } from './sound/effects.ts';
import remixUrl from './sound/music/remix.mp3';
import weatherUrl from './sound/music/weather.mp3';
import { rnd, roomBus } from './sound/voices.ts';

export type Sfx = 'click' | 'switch' | 'dice' | 'step' | 'lift' | 'phone' | 'chat' | 'cash' | 'pay' | 'holiday' | 'buy' | 'build' | 'unbuild'
  | 'auction' | 'bid' | 'decline' | 'stuck' | 'free' | 'offer' | 'trade' | 'notice' | 'bankrupt' | 'win' | 'turn' | 'tick' | 'message' | 'join';

// ---------------------------------------------------------------- volume

export interface SoundState { muted: boolean; master: number; effects: number; music: number }

function readSaved(): Partial<SoundState> {
  try { return JSON.parse(localStorage.getItem('kv.sound') ?? '{}'); } catch { return {}; }
}
export const useSound = create<SoundState>(() => ({ muted: false, master: 0.8, effects: 0.7, music: 0.35, ...readSaved() }));

export function setSound(patch: Partial<SoundState>) {
  useSound.setState(patch);
  try { localStorage.setItem('kv.sound', JSON.stringify(useSound.getState())); } catch { /* not allowed or full: lasts until the page is closed */ }
  applyVolume();
}

// ---------------------------------------------------------------- files

const urls = (found: Record<string, unknown>) => Object.entries(found) as [path: string, url: string][];
const sfxFiles = urls(import.meta.glob('./sound/sfx/*.{mp3,ogg,wav,m4a}', { eager: true, query: '?url', import: 'default' }));

const samples = new Map<string, AudioBuffer[]>(); // decoded files by effect name

async function loadSamples(ctx: AudioContext) {
  await Promise.all(sfxFiles.map(async ([path, url]) => {
    const name = path.match(/([a-z]+)(-\d+)?\.\w+$/)?.[1];
    if (!name) return;
    try {
      const buffer = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      samples.set(name, [...(samples.get(name) ?? []), buffer]);
    } catch { /* a broken file: the built-in sound stays */ }
  }));
}

// ---------------------------------------------------------------- graph

interface Graph { ctx: AudioContext; master: GainNode; effects: GainNode; room: GainNode; music: GainNode }
let graph: Graph | null = null;
let gestureAt = 0;

function createGraph(): Graph {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  // The compressor catches pile-ups; its make-up gain is taken back so that nothing reaches full scale.
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 6, ratio: 16, attack: 0.002, release: 0.12 });
  master.connect(limiter).connect(new GainNode(ctx, { gain: 0.6 })).connect(ctx.destination);
  const effects = ctx.createGain();
  effects.connect(master);
  const music = new GainNode(ctx, { gain: 0 });
  music.connect(master);
  return { ctx, master, effects, room: roomBus(ctx, effects, 0.22, 0.7), music };
}

// Browsers only allow sound after a real gesture, and may suspend it again later.
function onGesture() {
  if (!navigator.userActivation?.isActive) return;
  gestureAt = performance.now();
  if (!graph) {
    graph = createGraph();
    applyVolume();
    void loadSamples(graph.ctx);
  }
  if (graph.ctx.state !== 'running') void graph.ctx.resume();
}
for (const type of ['mousedown', 'touchend', 'keydown']) window.addEventListener(type, onGesture, { capture: true, passive: true });
document.addEventListener('visibilitychange', applyVolume);

function applyVolume() {
  if (!graph) return;
  const { ctx, master, effects, music } = graph;
  const v = useSound.getState();
  const playing = !v.muted && v.master > 0 && v.music > 0 && !document.hidden;
  master.gain.setTargetAtTime(v.muted ? 0 : v.master, ctx.currentTime, 0.02);
  effects.gain.setTargetAtTime(v.effects, ctx.currentTime, 0.02);
  music.gain.setTargetAtTime(playing ? v.music : 0, ctx.currentTime, 0.08);
  runMusic(playing);
}

// ---------------------------------------------------------------- effects

const lastPlayed: Partial<Record<Sfx, number>> = {};
let bids = 0;

/** `step`: how many of them came before in the same run; each sounds a little higher. `always`: also while the tab is in the background. */
export function sfx(name: Sfx, step = 0, always = name === 'turn' || name === 'offer') {
  const v = useSound.getState();
  if (!graph || v.muted || !v.master || !v.effects) return;
  if (document.hidden && !always) return;
  const now = performance.now();
  if (graph.ctx.state !== 'running' && now - gestureAt > 500) return; // would all play at once on resume
  const since = now - (lastPlayed[name] ?? -Infinity);
  if (since < 40) return; // the same sound several times for one update
  lastPlayed[name] = now;

  if (name === 'auction') bids = 0;
  if (name === 'bid') bids = since > 15000 ? 0 : bids + 1;

  const { ctx, room, effects } = graph;
  const variants = samples.get(name);
  if (variants) {
    const rate = name === 'bid' ? 2 ** (Math.min(bids, 12) / 24) : name === 'step' ? 2 ** (Math.min(step, 12) / 24) * rnd(0.98, 1.02) : 1;
    const src = new AudioBufferSourceNode(ctx, { buffer: variants[Math.floor(Math.random() * variants.length)], playbackRate: rate });
    src.connect(new GainNode(ctx, { gain: LEVEL[name] / 0.7 })).connect(effects);
    src.start();
  } else {
    const out = new GainNode(ctx, { gain: TRIM[name] ?? 1 });
    out.connect(room);
    EFFECTS[name]({ ctx, out, t: ctx.currentTime + 0.005 }, bids);
  }
}

// ---------------------------------------------------------------- background music

/** `tense`: late in a game, when it gets dangerous. Then the remix plays, otherwise always the weather music. */
export const useMusic = create(() => ({ tense: false }));
export function setTense(tense: boolean) {
  if (tense === useMusic.getState().tense) return;
  useMusic.setState({ tense });
  applyVolume();
}

const WEATHER_GAIN = 0.6;
const REMIX_GAIN = 0.44; // the file is louder
/** The remix sounds exactly the same at these two places (seconds), so the jump back cannot be heard. */
const REMIX_LOOP = { loopStart: 7.5163, loopEnd: 71.1898 };
const FADE = 0.5; // seconds until two thirds of the change are done

let weather: { el: HTMLAudioElement; gain: GainNode } | null = null;
let remix: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let remixFile: Promise<AudioBuffer> | null = null;

function runMusic(playing: boolean) {
  const { ctx, music } = graph!;
  const { tense } = useMusic.getState();
  if (tense && !remix && playing) {
    remixFile ??= fetch(remixUrl).then((r) => r.arrayBuffer()).then((data) => ctx.decodeAudioData(data));
    remixFile.then((buffer) => {
      if (remix || !useMusic.getState().tense) return;
      const src = new AudioBufferSourceNode(ctx, { buffer, loop: true, ...REMIX_LOOP }), gain = new GainNode(ctx, { gain: REMIX_GAIN });
      src.connect(gain).connect(music);
      src.start();
      remix = { src, gain };
      applyVolume(); // now the weather music may go
    }, () => { remixFile = null; }); // not loaded: the weather music goes on
  }
  if (!tense && remix) {
    remix.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE);
    remix.src.stop(ctx.currentTime + FADE * 6);
    remix = remixFile = null;
  }
  if (!weather) {
    const el = new Audio(weatherUrl);
    el.loop = true;
    weather = { el, gain: new GainNode(ctx, { gain: WEATHER_GAIN }) };
    ctx.createMediaElementSource(el).connect(weather.gain).connect(music);
  }
  const { el, gain } = weather;
  gain.gain.setTargetAtTime(remix ? 0 : WEATHER_GAIN, ctx.currentTime, FADE);
  if (!playing) el.pause();
  else if (!remix) void el.play().catch(() => {});
  else setTimeout(() => { if (remix) el.pause(); }, FADE * 6000);
}
