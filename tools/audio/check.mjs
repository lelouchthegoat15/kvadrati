// node tools/audio/check.mjs [pilot|all|names...] [--dist]
// Inspect decoded masters, then review the spectrograms and listen to the files.
// Reports go outside the game, alongside the original takes.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prompts, select } from './prompts.mjs';

const args = process.argv.slice(2);
const checkDist = args.includes('--dist');
const names = select(args.some(a => a !== '--dist') ? args.filter(a => a !== '--dist') : ['all']);
const repo = fileURLToPath(new URL('../../',import.meta.url));
const report = join(process.env.KV_AUDIO_DIR || join(tmpdir(),'kvadrati-audio-takes'), 'review');
const dist = join(repo,'dist','assets');
const rows = [], issues = [];
const db = v => 20 * Math.log10(v);
const round = (x, digits=2) => Number(x.toFixed(digits));

function run(program,argv) {
  const result = spawnSync(program,argv,{windowsHide:true,maxBuffer:96*1024*1024});
  if(result.error) throw result.error;
  if(result.status) throw Error(result.stderr.toString());
  return result;
}

function check(name,file) {
  const { kind, seconds } = prompts[name];
  const music = kind === 'music';
  const meta = JSON.parse(run('ffprobe',['-v','error','-select_streams','a:0','-show_entries',
    'stream=channels,sample_rate,bit_rate','-of','json',file]).stdout).streams[0];
  const rate = Number(meta.sample_rate), channels = Number(meta.channels);
  const input = ['-nostdin','-hide_banner','-nostats','-y','-i',file];
  const raw = run('ffmpeg',[...input,'-vn','-f','f32le','pipe:1']).stdout;
  const audio = new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  const frames = audio.length/channels;
  let peak=0, clipped=0, first=frames, last=-1, mono=0, stereo=0;
  const sums = Array(channels).fill(0);
  for(let i=0;i<frames;i++) {
    let center=0;
    for(let c=0;c<channels;c++) {
      const v=audio[i*channels+c], a=Math.abs(v);
      sums[c]+=v;
      peak=Math.max(peak,a);
      if(a>=1) clipped++;
      if(a>=0.001) { first=Math.min(first,i); last=i; }
      center+=v/channels;
      stereo+=v*v/channels;
    }
    mono+=center*center;
  }
  const duration=frames/rate, head=first*1000/rate, tail=(frames-1-last)*1000/rate;
  const dc=Math.max(...sums.map(x=>Math.abs(x)/frames));
  const meter=run('ffmpeg',[...input,'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-']).stderr.toString();
  const stats=JSON.parse(meter.slice(meter.lastIndexOf('{'),meter.lastIndexOf('}')+1));
  const lufs=Number(stats.input_i),tp=Number(stats.input_tp), size=statSync(file).size;
  if(![44100,48000].includes(rate)||clipped||dc>.0002||head>5||!peak) issues.push(name+' check onset, sample rate, clipping or DC');
  const correctLength = name === 'win' ? duration >= 3 && duration <= 3.5
    : name.startsWith('dice-') ? duration >= 1 && duration <= 1.1
    : Math.abs(duration-seconds) <= seconds*.06;
  if(music){
    if(duration<120||duration>165||size>=4000000||channels!==2||Number(meta.bit_rate)!==192000||
      !Number.isFinite(lufs)||Math.abs(lufs+16)>.5||!Number.isFinite(tp)||tp>=-1||mono<stereo*.5)
      issues.push(name+' review track duration, size, format, mono fold or mastering');
  }else if(Math.abs(db(peak)+3)>.15||!correctLength||tail>20){
    issues.push(name+' check effect peak, duration or tail');
  }
  if(checkDist) {
    const match=readdirSync(dist).find(f=>f.startsWith(name+'-')&&f.endsWith('.mp3')&&readFileSync(join(dist,f)).equals(readFileSync(file)));
    if(!match)issues.push(name+' missing from built assets');
  }
  mkdirSync(report,{recursive:true});
  run('ffmpeg',[...input,'-lavfi','showspectrumpic=s=1000x384:scale=log:fscale=log:legend=1',
    '-frames:v','1','-update','1',join(report,name+'.png')]);
  rows.push({file:name+'.mp3',s:round(duration,4),dBFS:round(db(peak)),LUFS:Number.isFinite(lufs)?lufs:'below gate',
    dBTP:Number.isFinite(tp)?tp:'n/a',headMs:round(head),tailMs:round(tail),clipped,dc:dc.toExponential(2),
    monoLossDb:round(10*Math.log10(mono/stereo)),rate,channels,bytes:size});
}

for(const name of names) {
  const file=join(repo,'client','src','sound',prompts[name].kind,name+'.mp3');
  if(!existsSync(file)) { issues.push(name+' missing'); continue; }
  check(name,file);
}
if(rows.length) {
  console.table(rows);
  writeFileSync(join(report,'measurements.json'),JSON.stringify({rows,issues},null,2));
  console.log('Measurements and spectrograms saved in',report);
}
console.log('Inspected',rows.length,'of',names.length,'masters');
if(issues.length){ console.error(issues.join('\n')); process.exitCode=1; }
