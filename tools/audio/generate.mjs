// Export the exact requests for Codex Sound. No network or account access.
// node tools/audio/generate.mjs pilot  (or rest, all, or explicit names)
// Submit each request with Sound generate_audio. Save the WAV and its matching
// continuation under the listed base name in KV_AUDIO_DIR, then run master.mjs.
// The final mix uses both takes for some effects. Reproduce the full set with
// node tools/audio/generate.mjs all and node tools/audio/master.mjs all.
import { prompts, select } from './prompts.mjs';
import { retakes } from './retakes.mjs';

const names = select(process.argv.slice(2));
const entries = names.flatMap(name => {
  const extra = name+'.2';
  return [[name,prompts[name].request],...(retakes[extra] ? [[extra,retakes[extra]]] : [])];
});
console.log(JSON.stringify(Object.fromEntries(entries), null, 2));
