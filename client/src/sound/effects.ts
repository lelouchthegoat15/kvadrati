// Built-in effects, used for every name that has no file in sound/sfx/.
import type { Sfx } from '../audio.ts';
import { bell, epiano, hz, noise, pluck, rnd, tone, wood, type Kit } from './voices.ts';

/** Peak level of each effect in the mix; files are expected to peak at -3 dBFS and are turned down to it. */
export const LEVEL: Record<Sfx, number> = {
  click: 0.22, switch: 0.32, dice: 0.5, step: 0.26, lift: 0.45, phone: 0.4, chat: 0.36, cash: 0.42, pay: 0.4, holiday: 0.5,
  buy: 0.5, build: 0.36, unbuild: 0.36, auction: 0.6, bid: 0.42, decline: 0.42, stuck: 0.6, free: 0.45, offer: 0.5, trade: 0.5,
  notice: 0.4, bankrupt: 0.55, win: 0.65, turn: 0.55, tick: 0.3, message: 0.24, join: 0.32,
};

/** Brings the synthesized version to its LEVEL (measured). */
export const TRIM: Partial<Record<Sfx, number>> = {
  step: 0.8, cash: 1.75, holiday: 1.65, build: 0.7, unbuild: 0.88, auction: 0.85, decline: 0.82, stuck: 0.76, free: 1.5,
  offer: 1.25, notice: 1.65, win: 0.8, turn: 1.1, join: 0.6,
};

/** `n` counts repeated bids, so that they climb. */
export const EFFECTS: Record<Sfx, (k: Kit, n: number) => void> = {
  click(k) {
    noise(k, 0, { f: rnd(2100, 2700), dur: 0.022, g: 0.32 });
    tone(k, 0, { f: rnd(760, 900), to: 520, dur: 0.035, g: 0.12, a: 0.001 });
  },
  switch(k) {
    noise(k, 0, { f: 2300, dur: 0.018, g: 0.3 });
    noise(k, 0.045, { f: 1300, dur: 0.03, g: 0.5 });
    tone(k, 0.045, { f: 240, to: 150, dur: 0.06, g: 0.26, a: 0.001 });
  },
  dice(k) {
    // Two cubes tumble, slow down and settle just before the roll animation ends.
    const hits = [0, 0.06, 0.11, 0.18, 0.24, 0.33, 0.41, 0.52, 0.6, 0.73, 0.8, 0.9, 0.94];
    hits.forEach((at, i) => {
      const loud = i === 0 ? 0.45 : (0.4 - i * 0.022) * rnd(0.75, 1.1);
      wood(k, Math.max(0, at + rnd(-0.012, 0.012)), rnd(430, 760) * (i % 2 ? 1.25 : 1), loud, rnd(-0.4, 0.4));
    });
  },
  step(k) {
    const f = rnd(235, 300);
    tone(k, 0, { f, to: f * 0.62, dur: 0.075, g: 0.3, a: 0.002 });
    noise(k, 0, { f: rnd(900, 1500), q: 0.6, dur: 0.03, g: 0.16 });
  },
  lift(k) {
    bell(k, 0, 1046, 0.3, 0.9);
    tone(k, 0.1, { f: 58, to: 66, dur: 1.15, g: 0.3, a: 0.25 });
    tone(k, 0.1, { f: 116, to: 132, dur: 1.1, g: 0.14, a: 0.25, type: 'triangle' });
    noise(k, 0.1, { f: 260, q: 0.7, dur: 1, g: 0.08, a: 0.3 });
  },
  phone(k) {
    for (const at of [0, 0.4]) {
      tone(k, at, { f: 158, dur: 0.3, g: 0.6, a: 0.02, type: 'square', lp: 420, am: 31 });
      noise(k, at, { f: 900, q: 1.5, dur: 0.26, g: 0.1, a: 0.03 });
      wood(k, at + 0.02, 190, 0.12);
    }
  },
  chat(k) {
    tone(k, 0, { f: 380, to: 720, glide: 0.05, dur: 0.09, g: 0.4 });
    tone(k, 0.12, { f: 520, to: 1000, glide: 0.05, dur: 0.1, g: 0.36 });
  },
  cash(k) {
    for (let i = 0; i < 5; i++) {
      const at = i * 0.035 + rnd(0, 0.015);
      const f = rnd(2700, 4300);
      const pan = rnd(-0.3, 0.3);
      tone(k, at, { f, dur: 0.13, g: 0.07, a: 0.001, pan });
      tone(k, at, { f: f * 1.47, dur: 0.07, g: 0.05, a: 0.001, pan });
      noise(k, at, { f: 5200, dur: 0.012, g: 0.1, pan });
    }
    pluck(k, 0.06, 79, 0.3, 0.45);
    pluck(k, 0.16, 84, 0.34, 0.6);
  },
  pay(k) {
    pluck(k, 0, 67, 0.36, 0.3, 0, 1300);
    pluck(k, 0.11, 60, 0.4, 0.4, 0, 1000);
    tone(k, 0.11, { f: 130, to: 82, dur: 0.14, g: 0.22 });
  },
  holiday(k) {
    [53, 60, 64, 67, 72, 76].forEach((m, i) => epiano(k, i * 0.075, m, 0.15, 1.9 - i * 0.08, (i - 2.5) * 0.12));
    pluck(k, 0.62, 79, 0.16, 0.9, 0.2);
    pluck(k, 0.82, 76, 0.13, 1, 0.2);
  },
  buy(k) {
    EFFECTS.switch(k, 0);
    [48, 55, 64, 67, 71, 74].forEach((m, i) => epiano(k, 0.08 + i * 0.014, m, 0.15, 1.2, (i - 2.5) * 0.12));
    bell(k, 0.16, hz(86), 0.07, 0.8, 0.2);
  },
  build(k) {
    tone(k, 0, { f: 88, to: 125, dur: 0.15, g: 0.4, a: 0.02, type: 'sawtooth', lp: 900, am: 42 });
    noise(k, 0, { f: 1900, q: 0.8, dur: 0.14, g: 0.12, a: 0.02 });
    for (const [at, g] of [[0.21, 0.42], [0.36, 0.34]]) {
      wood(k, at, rnd(330, 370), g);
      tone(k, at, { f: 1730, dur: 0.09, g: g * 0.12, a: 0.001 });
    }
  },
  unbuild(k) {
    noise(k, 0, { f: 500, to: 1500, q: 1.2, dur: 0.24, g: 0.35, a: 0.2 });
    tone(k, 0, { f: 180, to: 330, dur: 0.24, g: 0.16, a: 0.2, type: 'triangle' });
    wood(k, 0.25, 250, 0.36);
    tone(k, 0.27, { f: 220, to: 105, dur: 0.2, g: 0.25 });
  },
  auction(k) {
    for (const [at, g] of [[0, 0.55], [0.2, 0.42]]) {
      wood(k, at, 310, g);
      tone(k, at, { f: 120, to: 62, dur: 0.17, g: g * 0.8, a: 0.002 });
    }
  },
  bid(k, n) {
    const up = 2 ** (Math.min(n, 12) / 12);
    wood(k, 0, 560 * up, 0.35);
    pluck(k, 0.015, 69 + Math.min(n, 12), 0.22, 0.25);
  },
  decline(k) {
    wood(k, 0, 205, 0.4);
    wood(k, 0.13, 172, 0.45);
  },
  stuck(k) {
    tone(k, 0, { f: 74, dur: 0.24, g: 0.3, a: 0.03, type: 'triangle' });
    tone(k, 0.17, { f: 105, to: 36, dur: 0.38, g: 0.75, a: 0.002 });
    noise(k, 0.17, { f: 420, q: 0.6, dur: 0.12, g: 0.55 });
    noise(k, 0.24, { f: 1250, to: 820, q: 9, dur: 0.3, g: 0.35, a: 0.05 });
    tone(k, 0.28, { f: 118, to: 34, dur: 0.95, g: 0.35, a: 0.05, type: 'triangle' });
  },
  free(k) {
    wood(k, 0, 170, 0.22);
    noise(k, 0.04, { f: 380, to: 1100, q: 0.9, dur: 0.5, g: 0.28, a: 0.16 });
    wood(k, 0.5, 210, 0.22);
    bell(k, 0.42, hz(76), 0.17, 0.8);
    bell(k, 0.56, hz(81), 0.19, 1);
  },
  offer(k) {
    for (const [at, m] of [[0, 71], [0.15, 76]]) {
      pluck(k, at, m, 0.35, 0.7);
      epiano(k, at, m, 0.2, 0.8);
    }
  },
  trade(k) {
    [53, 60, 69, 72].forEach((m, i) => epiano(k, i * 0.008, m, 0.2, 0.32, (i - 1.5) * 0.15));
    [48, 55, 67, 76].forEach((m, i) => epiano(k, 0.2 + i * 0.008, m, 0.22, 0.95, (i - 1.5) * 0.15));
    for (const at of [0, 0.2]) noise(k, at, { f: 850, q: 0.7, dur: 0.045, g: 0.2 });
  },
  notice(k) {
    for (const at of [0, 0.07, 0.13]) noise(k, at + rnd(0, 0.02), { f: rnd(2300, 3800), q: 0.7, dur: 0.07, g: 0.22, a: 0.02 });
    // Tape pulled off the roll: many tiny snaps, then the tear.
    for (let i = 0; i < 16; i++) noise(k, 0.26 + i * 0.013, { f: 1700 + i * 90, q: 1.4, dur: 0.02, g: 0.26 });
    noise(k, 0.48, { f: 3000, dur: 0.03, g: 0.5 });
    wood(k, 0.6, 190, 0.2);
  },
  bankrupt(k) {
    wood(k, 0, 230, 0.35);
    tone(k, 0.03, { f: 220, to: 29, dur: 1.25, g: 0.55, a: 0.02, type: 'sawtooth', lp: 650 });
    tone(k, 0.03, { f: 331, to: 44, dur: 1.1, g: 0.18, a: 0.02, type: 'triangle' });
    noise(k, 0.03, { f: 1200, to: 120, q: 0.8, dur: 1, g: 0.14, a: 0.02 });
    tone(k, 1.12, { f: 90, to: 42, dur: 0.22, g: 0.45, a: 0.002 });
  },
  win(k) {
    const tune = [
      [0, 67], [0.14, 72], [0.28, 76], [0.42, 79], [0.7, 76], [0.84, 79], [0.98, 84], [1.26, 81],
      [1.4, 84], [1.54, 86], [1.68, 84], [1.82, 81], [1.96, 79], [2.1, 83], [2.24, 84],
    ];
    for (const [at, m] of tune) {
      const last = at === 2.24;
      pluck(k, at, m, 0.3, last ? 1.3 : 0.5, 0.1);
      bell(k, at, hz(m), 0.12, last ? 1.4 : 0.45, -0.1);
    }
    const chords: [number, number, number[]][] = [[0, 48, [55, 64, 67]], [0.7, 45, [55, 60, 64]], [1.26, 41, [57, 60, 64]], [1.82, 43, [55, 59, 65]], [2.24, 36, [55, 64, 71, 74]]];
    chords.forEach(([at, bass, notes], i) => {
      const dur = i === 4 ? 1.4 : 0.6;
      tone(k, at, { f: hz(bass), dur, g: 0.24, type: 'triangle', lp: 500 });
      notes.forEach((m, j) => epiano(k, at, m, 0.1, dur, (j - 1) * 0.25));
      tone(k, at, { f: 115, to: 48, dur: 0.16, g: 0.3 });
    });
    noise(k, 2.24, { f: 6000, type: 'highpass', dur: 0.9, g: 0.05 });
  },
  turn(k) {
    bell(k, 0, hz(74), 0.36, 0.7, -0.1);
    bell(k, 0.17, hz(81), 0.4, 1.15, 0.1);
  },
  tick(k) {
    wood(k, 0, 1150, 0.22);
  },
  message(k) {
    tone(k, 0, { f: rnd(440, 480), to: 800, glide: 0.04, dur: 0.065, g: 0.3 });
  },
  join(k) {
    tone(k, 0, { f: 112, dur: 0.32, g: 0.5, a: 0.01, type: 'sawtooth', lp: 850, am: 50 });
    tone(k, 0, { f: 113.5, dur: 0.32, g: 0.3, a: 0.01, type: 'square', lp: 600 });
    wood(k, 0.31, 240, 0.35);
  },
};
