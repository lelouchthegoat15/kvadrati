# Make the sound effects for KVADRATI

You are working in the repository of **KVADRATI**, an original online property game for 2-12 friends, set in an apartment
block at night. The code is finished. **You only add audio files. Do not edit code, texts or settings.** Quality matters more
than speed: make three effects first, check them in the running game (`npm install`, `npm run dev`, open
http://localhost:5173), then do the rest in the same style. If you run out of time, finish in this order: `buy`, `dice`, `turn`,
`win`, `step`, `trade`, `offer`, everything else.

The game already plays built-in synthesized sounds. Your files replace them automatically: `client/src/audio.ts` picks up anything placed in the folder below by file name. Do not touch any code. I want very good quality effects. "Good enough" placeholders are worse than what is already there.

**World:** an apartment block at night. Lift, light switches, intercom, phone on a kitchen table, paper notice taped to the door. Effects are close, warm, tactile and short: real objects in a small room. No 8-bit beeps, no casino, no cartoon boings, no voices.

## Method
1. If `ELEVENLABS_API_KEY` is set, use the ElevenLabs sound-effects API. **First ask me before spending credits** and give an estimate. Generate 3-4 takes for each sound, keep the best.
2. Otherwise use another audio generator you have access to, if its output may be used commercially.
3. Otherwise render offline with Python/numpy or Node, with real care: layer transient + body + tail, modal/FM/Karplus-Strong synthesis, slight saturation, convolution reverb, stereo width, humanised timing. Not bare sine waves.

Keep scripts and prompts in `tools/audio/` so that every file can be made again. Everything must be original: no samples or melodies of existing songs, no imitation of a named artist, song or game.

## Effects: `client/src/sound/sfx/<name>.mp3` (ogg is fine too)
Variants are `-1`, `-2`, `-3`; the game picks one at random. They must be clearly the same object, not copies.

| File | Length | Sound |
|---|---|---|
| `click-1..3` | 0.05 s | Soft tick of a good plastic button, no low end |
| `switch` | 0.15 s | Old wall light switch: small snap, then a firmer clack |
| `dice-1..3` | 1.0-1.1 s | Two wooden dice on a wooden table: 8-12 hits that slow down and settle by 1.0 s |
| `step-1..3` | 0.10 s | Wooden game piece set down on card, soft tap. Heard up to 12 times in a row, about 0.19 s apart |
| `lift` | 1.2 s | Lift bell, one clear "ding", then the low hum of the cabin moving |
| `phone` | 0.8 s | Phone vibrating on a table, two buzzes with a slight rattle |
| `chat` | 0.3 s | Two soft round pops, the second higher |
| `cash-1..3` | 0.6 s | A few coins into a palm, with a small rising two-note chime |
| `pay` | 0.5 s | Money leaving: two muted falling notes and a soft drawer thud. Not punishing |
| `holiday` | 2.0 s | Lazy strummed major-9th chord, electric piano and nylon guitar |
| `buy` | 1.2 s | Light switch clack, then a warm chord blooms: a window lights up. The signature sound, spend time on it |
| `build` | 0.5 s | Short drill burst, then two hammer hits, as heard from the flat next door |
| `unbuild` | 0.5 s | The reverse: a sucked-in scrape, then a dull thunk |
| `auction` | 0.5 s | Wooden gavel, two knocks |
| `bid` | 0.25 s | Paddle tick with a small pitched note. The game raises the pitch with each bid |
| `decline` | 0.3 s | Two low knuckle taps on wood |
| `stuck` | 1.3 s | Lift jolts to a stop: heavy thud, short metal creak, motor hum dying |
| `free` | 1.3 s | Lift doors slide open, soft two-note bell |
| `offer` | 0.8 s | Friendly rising two-note, plucked. Must cut through while the player is in another tab |
| `trade` | 1.1 s | Deal done: two quick warm chords, like a handshake, resolving |
| `notice` | 0.7 s | Paper rustle, tape pulled off the roll, pressed onto a door |
| `bankrupt` | 1.4 s | Power cut in a flat: breaker clunk, everything winds down |
| `win` | 3.0-3.5 s | Original happy fanfare, about 15 notes: plucks, bells, electric piano, light drums, held last chord |
| `turn` | 1.2 s | "Your turn": clear, pleasant two-note bell. Heard hundreds of times, so gentle |
| `tick` | 0.05 s | Dry wall-clock tick, played once a second at the end of the timer |
| `message` | 0.07 s | Tiny pop, quieter in character than `chat` |
| `join` | 0.4 s | Short intercom door buzzer and the latch releasing |

Peak -3 dBFS for every effect (the game sets the balance between them). Sound starts within 5 ms, silence trimmed, last 5-10 ms faded to zero, no DC offset, no clicks at the ends. 44.1 or 48 kHz. Short effects centred, width only on tails and chords. Each must stay clear on a phone speaker: nothing may rely only on content below 150 Hz.

## Music
Already chosen: `client/src/sound/music/weather.mp3` and `remix.mp3`. Make no music and leave that folder alone.

## Check before you finish
- Run a script (ffmpeg `loudnorm` / `astats`, or Python) over every file: length, peak, LUFS, leading and trailing silence, clipped samples, DC offset, size. Look at spectrograms for missing highs, noise and clicks.
- If you can listen, listen to every file, to `step` 12 times in a row and to each loop point. If you cannot, say so and tell me which files I should check first.
- File names must match exactly. Run `npm run build` and confirm that it passes and the files are in `dist/assets`.
- Finish with a short table: file, how it was made, length, peak or LUFS, size.
