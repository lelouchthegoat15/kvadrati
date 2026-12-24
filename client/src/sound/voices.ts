// Small instruments shared by the effects and the music. Every voice cleans itself up when it ends.
export interface Kit { ctx: BaseAudioContext; out: AudioNode; t: number } // t = start time of the effect

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const rnd = (min: number, max: number) => min + Math.random() * (max - min);

let noiseBuf: AudioBuffer | undefined;
function noiseBuffer(rate: number) {
  if (noiseBuf?.sampleRate !== rate) {
    noiseBuf = new AudioBuffer({ length: rate * 2, sampleRate: rate });
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function env(k: Kit, at: number, attack: number, dur: number, peak: number, pan = 0) {
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  g.gain.linearRampToValueAtTime(0, at + dur + 0.01);
  if (pan) {
    const p = k.ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(k.out);
  } else g.connect(k.out);
  return g;
}

interface ToneOpts { f: number; to?: number; glide?: number; dur: number; g: number; a?: number; type?: OscillatorType; lp?: number; am?: number; pan?: number }
/** Oscillator with an optional pitch glide, lowpass and amplitude buzz (`am` in Hz). */
export function tone(k: Kit, at: number, o: ToneOpts) {
  const t = k.t + at;
  const osc = k.ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.dur));
  let node: AudioNode = osc;
  if (o.lp) node = node.connect(new BiquadFilterNode(k.ctx, { type: 'lowpass', frequency: o.lp, Q: 0.5 }));
  if (o.am) {
    const vca = new GainNode(k.ctx, { gain: 0.55 });
    const lfo = new OscillatorNode(k.ctx, { frequency: o.am });
    lfo.connect(new GainNode(k.ctx, { gain: 0.45 })).connect(vca.gain);
    lfo.start(t);
    lfo.stop(t + o.dur + 0.02);
    node = node.connect(vca);
  }
  node.connect(env(k, t, o.a ?? 0.003, o.dur, o.g, o.pan));
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

interface NoiseOpts { f: number; to?: number; q?: number; type?: BiquadFilterType; dur: number; g: number; a?: number; pan?: number }
/** Filtered noise burst. */
export function noise(k: Kit, at: number, o: NoiseOpts) {
  const t = k.t + at;
  const src = new AudioBufferSourceNode(k.ctx, { buffer: noiseBuffer(k.ctx.sampleRate), loop: true });
  const filter = new BiquadFilterNode(k.ctx, { type: o.type ?? 'bandpass', frequency: o.f, Q: o.q ?? 1 });
  if (o.to) {
    filter.frequency.setValueAtTime(o.f, t);
    filter.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  }
  src.connect(filter).connect(env(k, t, o.a ?? 0.001, o.dur, o.g, o.pan));
  src.start(t, Math.random() * 1.5);
  src.stop(t + o.dur + 0.02);
}

/** Something hard landing on wood. */
export function wood(k: Kit, at: number, f: number, g: number, pan = 0) {
  tone(k, at, { f, to: f * 0.82, dur: 0.09, g, a: 0.001, pan });
  tone(k, at, { f: f * 2.71, dur: 0.035, g: g * 0.35, a: 0.001, pan });
  noise(k, at, { f: f * 3, q: 0.8, dur: 0.022, g: g * 0.9, pan });
}

/** Round bell: a few partials, the high ones fade first. */
export function bell(k: Kit, at: number, f: number, g: number, dur: number, pan = 0) {
  tone(k, at, { f, dur, g, pan });
  tone(k, at, { f: f * 2.003, dur: dur * 0.6, g: g * 0.32, pan });
  tone(k, at, { f: f * 3.01, dur: dur * 0.3, g: g * 0.16, pan });
  tone(k, at, { f: f * 5.42, dur: dur * 0.1, g: g * 0.1, pan });
}

/** Electric piano: FM pair for the body, a short high partial for the tine. */
export function epiano(k: Kit, at: number, midi: number, g: number, dur: number, pan = 0, wobble?: AudioNode) {
  const t = k.t + at;
  const f = hz(midi);
  const car = new OscillatorNode(k.ctx, { frequency: f, detune: rnd(-3, 3) });
  const mod = new OscillatorNode(k.ctx, { frequency: f });
  const index = new GainNode(k.ctx);
  index.gain.setValueAtTime(f * (0.5 + g * 3), t);
  index.gain.exponentialRampToValueAtTime(f * 0.08, t + Math.min(dur, 0.9));
  mod.connect(index).connect(car.frequency);
  wobble?.connect(car.detune);
  car.connect(env(k, t, 0.006, dur, g, pan));
  for (const o of [car, mod]) { o.start(t); o.stop(t + dur + 0.02); }
  tone(k, at, { f: f * 7.02, dur: 0.07, g: g * 0.07, pan });
}

const strings = new Map<string, AudioBuffer>();
/** Plucked string (Karplus-Strong, rendered once per pitch). */
export function pluck(k: Kit, at: number, midi: number, g: number, dur = 1, pan = 0, lp = 3200) {
  const rate = k.ctx.sampleRate;
  const id = `${midi}@${rate}`;
  let buffer = strings.get(id);
  if (!buffer) {
    buffer = new AudioBuffer({ length: Math.round(rate * 1.4), sampleRate: rate });
    const d = buffer.getChannelData(0);
    const period = rate / hz(midi) - 0.5; // the averaging below adds half a sample
    const n = Math.floor(period);
    const frac = period - n;
    let soft = 0;
    for (let i = 0; i <= n; i++) d[i] = soft += 0.45 * (Math.random() * 2 - 1 - soft);
    const mean = d.subarray(0, n + 1).reduce((a, b) => a + b, 0) / (n + 1);
    for (let i = 0; i <= n; i++) d[i] -= mean;
    for (let i = n + 1; i < d.length; i++) {
      const read = (j: number) => (j > 0 ? d[j] * (1 - frac) + d[j - 1] * frac : d[0]);
      d[i] = 0.4985 * (read(i - n) + read(i - n - 1));
    }
    const peak = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    for (let i = 0; i < d.length; i++) d[i] /= peak;
    strings.set(id, buffer);
  }
  const t = k.t + at;
  const src = new AudioBufferSourceNode(k.ctx, { buffer });
  src.connect(new BiquadFilterNode(k.ctx, { type: 'lowpass', frequency: lp, Q: 0.3 })).connect(env(k, t, 0.002, dur, g, pan));
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** A bus with a little room around it. */
export function roomBus(ctx: BaseAudioContext, out: AudioNode, wet: number, seconds: number) {
  const bus = ctx.createGain();
  const impulse = new AudioBuffer({ length: Math.round(ctx.sampleRate * seconds), numberOfChannels: 2, sampleRate: ctx.sampleRate });
  for (let c = 0; c < 2; c++) {
    const d = impulse.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < d.length; i++) d[i] = soft += 0.35 * ((Math.random() * 2 - 1) * (1 - i / d.length) ** 3 - soft);
  }
  bus.connect(out);
  bus.connect(new ConvolverNode(ctx, { buffer: impulse })).connect(new GainNode(ctx, { gain: wet })).connect(out);
  return bus;
}
