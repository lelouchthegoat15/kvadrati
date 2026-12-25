// Finds JSON in whatever was copied out of a chat: with sentences or code fences around it, comments, curly quotes,
// forgotten commas and brackets, or cut off in the middle.
import { isObject } from './validate.ts';

type Raw = Record<string, unknown>;

const CLOSED_BY: Record<string, string> = { '"': '"', "'": "'", '“': '”“"', '”': '”"', '„': '“”"', '«': '»', '‘': "’'", '`': '`' };
const WORDS: Record<string, unknown> = { true: true, yes: true, on: true, false: false, no: false, off: false, null: null, none: null, undefined: null };

function read(s: string, from: number): { value: Raw; cut: boolean; end: number } {
  let i = from;
  let cut = false;

  const space = () => {
    for (;;) {
      while (i < s.length && /[\s\ufeff]/.test(s[i])) i++;
      if (s.startsWith('//', i)) i = s.indexOf('\n', i) + 1 || s.length;
      else if (s.startsWith('/*', i)) {
        const end = s.indexOf('*/', i + 2);
        i = end < 0 ? s.length : end + 2;
      } else return;
    }
  };
  /** A quote ends the text only where something follows that can follow a text: quotes inside of it are often not escaped. */
  const ends = () => /^[ \t]*([,:}\]\r\n]|$|\/[/*])/.test(s.slice(i + 1, i + 100));
  const string = (): string | undefined => {
    const closedBy = CLOSED_BY[s[i++]];
    let out = '';
    for (; i < s.length; i++) {
      if (s[i] === '\\') {
        const code = /^u([0-9a-f]{4})/i.exec(s.slice(++i, i + 5));
        out += code ? String.fromCharCode(parseInt(code[1], 16)) : /[nrt]/.test(s[i]) ? ' ' : s[i] ?? '';
        if (code) i += 4;
      } else if (closedBy.includes(s[i]) && ends()) {
        i++;
        return out;
      } else out += s[i];
    }
    cut = true;
    return undefined; // half a name is no name
  };
  const word = () => {
    const [found] = /^(?:(?!\/[/*])[^,:{}[\]\n])*/.exec(s.slice(i, i + 200))!;
    i += found.length || 1;
    if (i >= s.length) cut = true;
    const text = found.trim();
    const known = text.toLowerCase();
    return Object.hasOwn(WORDS, known) ? WORDS[known] : text && Number.isFinite(Number(text)) ? Number(text) : text;
  };
  const value = (): unknown => {
    space();
    if (i >= s.length) { cut = true; return undefined; }
    return s[i] === '{' ? object() : s[i] === '[' ? array() : s[i] in CLOSED_BY ? string() : word();
  };
  const array = () => {
    const out: unknown[] = [];
    for (i++; ;) {
      space();
      if (i >= s.length) { cut = true; return out; }
      if (s[i] === ']') { i++; return out; }
      if (s[i] === '}') return out; // its own bracket was forgotten
      if (s[i] === ',') { i++; continue; }
      const item = value();
      if (item !== undefined) out.push(item);
    }
  };
  const object = (): Raw => {
    const out: Raw = {};
    for (i++; ;) {
      space();
      if (i >= s.length) { cut = true; return out; }
      if (s[i] === '}') { i++; return out; }
      if (s[i] === ']') return out;
      if (s[i] === ',') { i++; continue; }
      const key = value();
      space();
      if (s[i] !== ':') continue;
      i++;
      const item = value();
      if (typeof key === 'string' && item !== undefined) out[key] = item;
    }
  };
  return { value: object(), cut, end: i };
}

/** The object in the text that is `wanted`, or null. Of several the last one with countries counts, as in a copied chat, and the others for what it does not say. `cut`: the text ended before the object did. */
export function looseJson(text: string, wanted: (value: Raw) => boolean): { value: Raw; cut: boolean } | null {
  try {
    const value: unknown = JSON.parse(text); // a whole file, perhaps with large pictures in it
    if (isObject(value) && wanted(value)) return { value, cut: false };
  } catch { /* the usual case */ }
  const all: ReturnType<typeof read>[] = [];
  try {
    let at = text.indexOf('{');
    for (let tries = 0; at >= 0 && tries < 40; tries++) {
      const found = read(text, at);
      const good = wanted(found.value);
      if (good) all.push(found);
      at = text.indexOf('{', good ? found.end : at + 1);
    }
  } catch { /* thousands of brackets inside of each other */ }
  if (!all.length) return null;
  all.sort((a, b) => Number(Array.isArray(a.value.countries)) - Number(Array.isArray(b.value.countries)));
  return { value: Object.assign({}, ...all.map((x) => x.value)), cut: all.some((x) => x.cut) };
}
