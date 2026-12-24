// Offline mastering of original Sound WAVs. Requires ffmpeg with libmp3lame.
// node tools/audio/master.mjs --check pilot   (trial encode, no installation)
// node tools/audio/master.mjs buy dice-1=2 turn night-windows
// KV_AUDIO_DIR defaults to the kvadrati-audio-takes folder in the OS temp directory.
// Use buy for buy.wav or buy=2 for buy.2.wav. Original WAVs are untouched.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { choices, editEffect } from './effects.mjs';
import { prompts, select } from './prompts.mjs';

const root = resolve(process.env.KV_AUDIO_DIR || join(tmpdir(), 'kvadrati-audio-takes'));
const rate = 44100;
const db = amplitude => 20 * Math.log10(amplitude);
const linear = decibels => 10 ** (decibels / 20);
const checkOnly = process.argv.slice(2).includes('--check');
const selected = new Map();
for (const arg of process.argv.slice(2).filter(arg => arg !== '--check')) {
  const [, key, number] = /^([\w-]+)(?:=([1-9]\d*))?$/.exec(arg) ?? [];
  if (!key || (number && !Object.hasOwn(prompts, key))) throw Error('Invalid selection: ' + arg);
  for (const name of select([key])) {
    if (selected.has(name)) throw Error('Repeated selection: ' + name);
    const file = join(root, name + (number ? '.' + number : choices.has(name) ? '.2' : '') + '.wav');
    if (!existsSync(file)) throw Error('Missing take: ' + file);
    selected.set(name, file);
  }
}
if (!selected.size) console.log('Usage: node tools/audio/master.mjs [--check] pilot|rest|all|name[=take] ...');

function ff(args, input) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-nostdin', '-y', ...args], {
    input, windowsHide: true, maxBuffer: 96 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr.toString());
  return result;
}
const raw = channels => ['-f', 'f32le', '-ar', String(rate), '-ac', String(channels)];
function decode(file, channels, filter = 'anull') {
  const { stdout } = ff(['-i', file, '-vn', '-af', filter, ...raw(channels), 'pipe:1']);
  return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length / 4);
}
function peak(samples) {
  let highest = 0;
  for (const sample of samples) highest = Math.max(highest, Math.abs(sample));
  if (!(highest > 1e-6 && Number.isFinite(highest))) throw Error('Empty or invalid audio');
  return highest;
}
function measure(input, data) {
  const meter = 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json';
  const log = ff([...input, '-af', meter, '-f', 'null', '-'], data).stderr.toString();
  const stats = JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1));
  const loudness = Number(stats.input_i), tp = Number(stats.input_tp);
  if (![loudness, tp].every(Number.isFinite)) throw Error('Cannot measure track loudness');
  return { loudness, tp };
}

function prepare(name, file, channels, music) {
  const cutoff = music ? 15 : name.startsWith('click-') ? 150 : 30;
  const speeds = {'click-1':.91, 'click-3':.84, 'bid':.84, stuck:.86, bankrupt:.8, unbuild:.94};
  let filter = 'highpass=f=' + cutoff;
  if (speeds[name]) filter += ',aresample=44100,asetrate=' + Math.round(rate*speeds[name]) + ',aresample=44100';
  if (name === 'offer') filter += ',atempo=0.83';
  if (name === 'trade') filter += ',atempo=0.63';
  const source = decode(file, channels, filter);
  const load = id => decode(join(root, id + '.wav'),1,'highpass=f=30');
  const samples = channels === 1 ? editEffect(name, source, load, rate) : source;
  const level = peak(samples);
  // Detect relative to the take, with a short pre-roll to retain the transient.
  const onset = samples.findIndex(x => Math.abs(x) > level * (music ? 0.001 : 0.012));
  const end = samples.findLastIndex(x => Math.abs(x) > level * 0.001);
  let start = Math.max(0, Math.floor(onset / channels) - 40);
  const target = Math.round(rate * (music ? 165 : prompts[name].seconds));
  // A faint pre-click or recording noise can precede the actual hit on a short take.
  if (!music && target < rate / 3) {
    const hit = Math.floor(samples.findIndex(x => Math.abs(x) >= level * 0.18) / channels);
    if (hit - start > target * 0.65) start = Math.max(start, hit - Math.round(0.003 * rate));
  }
  // Keep natural short decays. Use the extra permitted tail for dice and win.
  const last = Math.floor(end / channels) + 1;
  const limit = name === 'win' ? 3.01 * rate : name.startsWith('dice-') ? 1.1 * rate : target;
  const frames = Math.min(Math.round(limit), (music ? last : samples.length/channels) - start);
  if (music && frames < 120 * rate) throw Error(name + ' is too short after trimming. Review the take.');
  const data = samples.subarray(start * channels, (start + frames) * channels);
  const fade = music ? Math.round(rate * 2.5) : Math.min(Math.round(rate * 0.008), Math.floor(frames / 3));
  const sums = Array(channels).fill(0);
  const gainAt = i => Math.sin(Math.PI / 2 * Math.min(1, i / 20, (frames - 1 - i) / fade)) ** 2;
  // Compute DC with the same envelope used for rendering, so both ends stay at zero.
  let weight = 0;
  for (let i = 0; i < frames; i++) {
    const gain = gainAt(i);
    weight += gain;
    for (let c = 0; c < channels; c++) sums[c] += gain * data[i * channels + c];
  }
  for (let i = 0; i < frames; i++) {
    const gain = gainAt(i);
    for (let c = 0; c < channels; c++) {
      const k = i * channels + c;
      data[k] = gain * (data[k] - sums[c] / weight);
    }
  }
  return data;
}

function master(name, file, output) {
  const { kind } = prompts[name];
  const music = kind === 'music';
  const channels = music || ['buy', 'win', 'trade', 'holiday'].includes(name) ? 2 : 1;
  const data = prepare(name, file, channels, music);
  const source = [...raw(channels), '-i', 'pipe:0'];
  // Reserve standard ID3 tag space on the shortest effects so Vite emits a
  // separate file even when a natural decay finishes well under 50 ms.
  const tags = ['-metadata', 'title=' + name, '-metadata', 'album=KVADRATI',
    '-metadata', 'comment=Original ' + (music ? 'instrumental' : 'game effect') + ' created with OpenAI Sound'];
  if (data.length / channels < rate * 0.1) tags.push('-metadata_header_padding', '1500');
  let gain = music ? -16 - measure(source, data).loudness : -3 - db(peak(data));
  let ceiling = -1.9;
  for (let pass = 0; pass < 5; pass++) {
    // Re-encode from the prepared float samples, never a previous MP3.
    const filters = ['volume=' + linear(gain) + ':precision=double'];
    if (music) filters.push('aresample=176400', 'alimiter=limit=' + linear(ceiling) +
      ':level=false:latency=true:attack=5:release=80', 'aresample=' + rate);
    ff([...source, '-af', filters.join(','), '-map_metadata', '-1', ...tags, '-c:a', 'libmp3lame',
      '-b:a', music ? '192k' : '320k', '-write_xing', '1', output], data);
    const size = statSync(output).size;
    if (size >= 4000000) throw Error(name + ' exceeds the size budget');
    if (size < 4096) throw Error(name + ' would be inlined in the application bundle');
    const decoded = decode(output, channels);
    const seconds = decoded.length / channels / rate;
    const samplePeak = db(peak(decoded));
    if (Math.abs(decoded.length - data.length) > channels * 2) throw Error(name + ' changed length during encoding');
    let summary = samplePeak.toFixed(2) + ' dBFS';
    if (music) {
      const { loudness, tp } = measure(['-i', output]);
      if (tp > -1.15) ceiling -= tp + 1.45;
      gain += -16 - loudness;
      if (tp > -1.15 || Math.abs(loudness + 16) > 0.25) continue;
      summary = loudness.toFixed(2) + ' LUFS, ' + tp.toFixed(2) + ' dBTP';
    } else if (Math.abs(samplePeak + 3) > 0.06) {
      gain += -3 - samplePeak;
      continue;
    }
    if (!checkOnly) {
      const folder = new URL('../../client/src/sound/' + kind + '/', import.meta.url);
      mkdirSync(folder, { recursive: true });
      copyFileSync(output, new URL(name + '.mp3', folder));
    }
    console.log(name, seconds.toFixed(3) + ' s,', summary + ',', size + ' bytes');
    return;
  }
  throw Error(name + ' missed the mastering targets. Review the take.');
}

for (const [name, file] of selected) {
  const temp = join(root, '.' + name + '.' + process.pid + '.master.mp3');
  try { master(name, file, temp); }
  finally { if (existsSync(temp)) unlinkSync(temp); }
}
