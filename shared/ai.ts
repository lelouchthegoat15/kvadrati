// The way to any AI chat and back: a text with the form, the limits and the build as it is, and a reader for the answer.
import { cityCount, contentCount, fitRecipe, GROUP_COLORS, MAX_CONTENT, roomFor } from './board.ts';
import type { Build } from './builds.ts';
import { COUNTRIES, countryAirport, countryGroup } from './content/countries.ts';
import { FLAGS } from './content/flags.ts';
import { GEORGIA_DECKS, GEORGIA_REGIONS, TBILISI_DISTRICTS } from './content/georgia.ts';
import { WORLD_DECKS } from './content/world.ts';
import { looseJson } from './loose.ts';
import type { BoardRecipe, CardDef, CardEffect, CityDef, CornerId, GroupDef, ImageRef, Lang, LocalText, PlaceDef, TaxDef } from './types.ts';
import { cleanRecipe, cleanSettings, isObject, NUMBERS, SWITCHES, TURN_SECONDS } from './validate.ts';

type Raw = Record<string, unknown>;

/** Sets the game has its own cities for. */
const READY = new Map([...COUNTRIES.map((c) => countryGroup(c, '', 4)), ...GEORGIA_REGIONS, ...TBILISI_DISTRICTS].map((g) => [g.id, g]));
const ICONS = ['power', 'water', 'internet', 'parking', 'elevator', 'gas', 'parcel', 'security'];
const STATIONS = ['airport', 'metro', 'bus'];
const CORNERS: CornerId[] = ['start', 'lift', 'holiday', 'goToLift'];
const MAX_SETS = 14;
const MAX_CITIES = 4;
const MIN_MESSAGES = 8;
const MAX_CARDS = 60; // in a deck

/** How many messages of this board somebody wrote for it. An AI does not get to see them. */
const USUAL = new Set([WORLD_DECKS, GEORGIA_DECKS].flatMap((decks) => Object.values(decks)).flatMap((deck) => deck.cards.map((c) => c.text.en)));
const ownMessages = ({ decks }: BoardRecipe) => Object.values(decks).flatMap((deck) => deck.cards).filter((c) => !USUAL.has(c.text.en)).length;

// ---------------------------------------------------------------- the way there

/** The player's own pictures. An AI cannot see them, it only moves them around by number. */
const picturesOf = (r: BoardRecipe) => [...new Set([r.image, ...r.groups.map((g) => g.image), ...r.airports.map((p) => p.image), ...r.companies.map((p) => p.image)]
  .flatMap((image) => (image?.type === 'upload' ? image.data : [])))];

function formOf({ settings: { isPrivate, ...settings }, recipe }: Build) {
  const pictures = picturesOf(recipe);
  const pic = (image?: ImageRef) => {
    switch (image?.type) {
      case 'flag': return image.code;
      case 'art': return [...READY.values()].find((g) => g.image.type === 'art' && g.image.id === image.id)?.id ?? image.id;
      case 'emoji': return image.char;
      case 'upload': return `picture ${pictures.indexOf(image.data) + 1}`;
    }
  };
  return {
    name: recipe.name,
    cover: pic(recipe.image),
    settings,
    countries: recipe.groups.map((g) => ({ flag: pic(g.image), ...g.name, cities: g.cities.map((c) => ({ ...c.name, price: c.price })) })),
    airports: recipe.airports.map((p) => ({ flag: pic(p.image), ...p.name, price: p.price })),
    companies: recipe.companies.map((p) => ({ icon: pic(p.image), ...p.name, price: p.price })),
    taxes: recipe.taxes.map((t) => ({ ...t.name, [t.mode === 'percent' ? 'percent' : 'amount']: t.amount })),
    corners: Object.fromEntries(CORNERS.map((id) => [id, recipe.corners[id].name])),
    floors: recipe.levels,
  };
}

/** One line for every country and so on: short, and still readable. */
const print = (form: object) => `{\n${Object.entries(form).map(([key, value]) => `"${key}": ${Array.isArray(value) && value.length
  ? `[\n  ${value.map((item) => JSON.stringify(item)).join(',\n  ')}\n]` : JSON.stringify(value)}`).join(',\n')}\n}`;

const span = (key: keyof typeof NUMBERS) => `${NUMBERS[key][0]} to ${NUMBERS[key][1]}`;

const HELLO = 'KVADRATI is an online board game: players walk around a square board, buy cities and collect rent.';
const WISH = 'What I want:';

/** Ends with the wish. Without one the player types it right behind the text, in the chat. */
export const aiPrompt = (build: Build, wish: string, lang: Lang) => `${HELLO} Please make a board for me.

My board as it is now stands below as JSON. Change it the way I ask at the very end and answer with the complete JSON in the same form, in one code block: valid JSON, no comments, nothing shortened. Whatever I do not mention stays as it is. If I have not said what I want, ask me first. Talk to me in ${lang === 'ka' ? 'Georgian' : 'English'}, unless I write in another language.

The form:
- name: what the board is called. If the theme changes, make up a short one that fits. Every name has "en" (English) and "ka" (Georgian), at most 40 characters each. Cities, airports, companies, taxes and corners stand on small squares: one or two short words, 14 characters at most, or nobody can read them.
- cover: the picture in the middle of the board: one emoji or a flag that fits the theme.
- countries: 2 to ${MAX_SETS}, from the cheapest to the dearest. They can be anything that comes in sets: countries, regions, districts, planets, clubs. Each has 2 to ${MAX_CITIES} "cities", also from cheap to dear.
  - flag: a country code in lower case ("ge", "jp", "gb-eng"), or one emoji for what has no flag.
  - optional: "color" of a set ("#e85c9c") and "price" of a city (10 to 2000). Without them the game finds good ones itself.
  - The game has cities of its own for the sets in this list. If they are fine, write only the code, "jp" instead of the whole object: ${COUNTRIES.map((c) => c.code).join(' ')}. Regions of Georgia: ${GEORGIA_REGIONS.map((g) => g.id).join(' ')}. Districts of Tbilisi: ${TBILISI_DISTRICTS.map((g) => g.id).join(' ')}.
- airports: up to 8. Ports, stations or spaceports will do as well. "flag" as above.
- companies: up to 8. "icon" is ${ICONS.join(', ')}, or one emoji.
- taxes: up to 6, each with "amount" (0 to 2000) or "percent" (1 to 50, of the player's cash).
- corners, floors: the words for the four corners and the five building levels.
- messages: the cards that players draw. ${ownMessages(build.recipe) ? `This board has ${ownMessages(build.recipe)} of its own, which are not below. They stay, and yours are added to them, so write some only if I ask for them: 1 to 60` : `The game has its own, so write some only if I ask for them: ${MIN_MESSAGES} to 60`}, half of them good news. {"from":{"en":"Bank","ka":"ბანკი"},"text":{"en":"…","ka":"…"},"money":-50}. The text has at most 240 characters. Instead of "money" (from or to the bank) a message can have one of: "moneyFromEach":20 (every other player pays that; below 0 the player pays everybody), "steps":-3 (walk), "goTo":"start", "dayOff", "airport", "company", "random" or "lift" (stuck there, like in jail), "liftPass":true (gets out of the lift for free), "repairs":25 (for every floor the player has built).
- settings:
  - row: squares in a row of the board, ${span('row')}. This many cities, airports, companies and taxes have room together: ${[8, 10, 12, 14, 17].map((row) => `row ${row}: ${roomFor(row)}`).join(', ')}. If there are more, the cheapest cities stay out.
  - currency "GEL" or "USD", startingCash ${span('startingCash')}, salary for each lap ${span('salary')}, maxPlayers ${span('maxPlayers')}
  - turnSeconds ${TURN_SECONDS.join(', ')} (0 = no limit), maxRounds ${span('maxRounds')} (0 = until one player is left, otherwise the richest wins at the end)
  - true or false: allowBots, doubleRent (on a full set), holidayCash (taxes go into a pot, whoever stops on Day off takes it), auction (for what nobody buys), noRentInLift, mortgage, evenBuild, randomOrder (of the players), notices (a surprise rule every 4th round)
${picturesOf(build.recipe).length ? '- "picture 1" and so on are pictures of my own. Leave them where they are.\n' : ''}
My board:
\`\`\`json
${print(formOf(build))}
\`\`\`

${WISH} ${wish.trim()}`;

// ---------------------------------------------------------------- the way back

/** `notes`: what could not be taken over the way it was written. */
export type Reading = { build: Build; notes: LocalText[] } | { problem: LocalText };

const KEYS = ['countries', 'settings', 'airports', 'companies', 'taxes', 'messages', 'corners', 'floors', 'recipe', 'groups'];
const LABELS: Record<keyof typeof NUMBERS, [en: string, ka: string]> = {
  maxPlayers: ['Players', 'მოთამაშეები'], row: ['Squares in a row', 'უჯრები რიგში'], startingCash: ['Starting cash', 'საწყისი თანხა'],
  salary: ['Lap bonus', 'წრის ბონუსი'], maxRounds: ['Rounds', 'წრეები'],
};
const ALIASES: Record<string, string> = { uk: 'gb', en: 'gb', england: 'gb-eng', scotland: 'gb-sct', wales: 'gb-wls', turkey: 'tr', usa: 'us', america: 'us' };

const num = (x: unknown) => {
  const n = typeof x === 'number' ? x : typeof x === 'string' ? parseFloat(x.replace(/[−–]/g, '-').replace(/[^\d.-]/g, '')) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
const line = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

let codes: Map<string, string> | undefined; // country names to codes
function codeOf(text: string): string | undefined {
  const s = text.trim().toLowerCase().replace(/^\u{1f3f4}([\u{e0061}-\u{e007a}]+)\u{e007f}$/u, (_, tags: string) => // the flags of England, Scotland and Wales spell their code in signs of their own
    String.fromCharCode(...Array.from(tags, (c) => c.codePointAt(0)! - 0xe0000)).replace(/^gb/, 'gb-'));
  const letters = [...s].map((c) => c.codePointAt(0)! - 0x1f1e6); // an emoji flag is two letters out of an alphabet of its own
  const code = letters.length === 2 && letters.every((n) => n >= 0 && n < 26) ? String.fromCharCode(...letters.map((n) => n + 97)) : ALIASES[s] ?? s;
  if (FLAGS.has(code)) return code;
  if (/^[a-z]{2}-/.test(code) && FLAGS.has(code.slice(0, 2))) return code.slice(0, 2);
  if (!codes) {
    codes = new Map();
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    for (const flag of FLAGS) if (flag.length === 2) codes.set(names.of(flag.toUpperCase())!.toLowerCase(), flag);
    for (const c of COUNTRIES) for (const name of [c.name.en, c.name.ka!]) codes.set(name.toLowerCase(), c.code);
  }
  return codes.get(s);
}

/** What a country is called that the game has no set for. */
function countryOf(code?: string): LocalText | undefined {
  if (code?.length !== 2) return undefined;
  const [en, ka] = ['en', 'ka'].map((lang) => new Intl.DisplayNames([lang], { type: 'region' }).of(code.toUpperCase())!);
  return { en, ka };
}

const BROKEN = { problem: { en: 'This board cannot be played. Ask the AI for the whole JSON once more.', ka: 'ამ დაფით თამაში არ გამოვა. სთხოვე AI-ს მთლიანი JSON კიდევ ერთხელ.' } };

const same = (a?: LocalText, b?: LocalText) => !!a && !!b && (a.en.toLowerCase() === b.en.toLowerCase() || (!!a.ka && a.ka === b.ka));

function effectOf(m: Raw): CardEffect {
  const [money, each, steps, repairs] = [m.money, m.moneyFromEach, m.steps, m.repairs].map(num);
  if (money) return { kind: 'cash', amount: money };
  if (each) return { kind: 'cashEach', amount: each };
  if (steps) return { kind: 'steps', steps };
  if (repairs) return { kind: 'repairs', perFloor: repairs, perTower: repairs * 4 };
  if (m.liftPass) return { kind: 'freeCard' };
  const to = line(m.goTo).toLowerCase();
  if (to === 'lift') return { kind: 'stuck' };
  if (to === 'dayoff' || to === 'holiday') return { kind: 'goto', target: 'holiday' };
  if (to === 'start' || to === 'airport' || to === 'company' || to === 'random') return { kind: 'goto', target: to };
  return { kind: 'nothing' };
}

/** Takes the answer of an AI, or a saved KVADRATI file. What it does not say is taken from `base`; `id` is for the new board. */
export function readAnswer(text: string, base: Build, id: string): Reading {
  if (text.includes(HELLO)) text = text.slice(text.lastIndexOf(WISH)); // the whole chat was copied: the answer comes after our own text
  if (text.startsWith(WISH) && !text.includes('{')) return { problem: { en: 'This is the text for the AI. Send it to the AI first, then copy its answer and paste it here.', ka: 'ეს AI-სთვის განკუთვნილი ტექსტია. ჯერ AI-ს გაუგზავნე, მერე დააკოპირე მისი პასუხი და აქ ჩასვი.' } };
  const found = looseJson(text, (x) => KEYS.some((key) => isObject(x[key]) || Array.isArray(x[key])));
  if (!found) {
    return { problem: text.includes('{')
      ? { en: 'This does not look like a board. Copy the whole answer, from the first { to the last }.', ka: 'ეს დაფას არ ჰგავს. დააკოპირე მთელი პასუხი, პირველი { ნიშნიდან ბოლო } ნიშნამდე.' }
      : { en: 'There is no board in this text yet. Copy the answer of the AI, the part with the { } in it.', ka: 'ამ ტექსტში დაფა ჯერ არ არის. დააკოპირე AI-ის პასუხი, ის ნაწილი, სადაც { } ნიშნებია.' } };
  }
  const { value: raw, cut } = found;
  if (isObject(raw.recipe) || isObject(raw.decks)) { // a file from this site
    const recipe = cleanRecipe(raw.recipe ?? raw);
    if (recipe) return { build: { recipe: { ...recipe, id }, settings: { ...base.settings, ...cleanSettings(raw.settings) } }, notes: [] };
    if (!raw.countries) return BROKEN;
  }

  const notes: LocalText[] = [];
  const note = (en: string, ka: string) => { notes.push({ en, ka }); };
  if (cut) note('The answer stops in the middle, so something may be missing. Ask the AI for the whole JSON once more.', 'პასუხი შუაში წყდება, შეიძლება რაღაც აკლდეს. სთხოვე AI-ს, მთლიანი JSON თავიდან მოგცეს.');

  // ---- words and pictures
  const old = base.recipe;
  const oldCities = [...old.groups, ...READY.values()].flatMap((g) => g.cities);
  const known = new Map<string, LocalText>(); // names that are already there in both languages
  for (const { name } of [...READY.values(), ...oldCities, ...old.groups, ...old.airports, ...old.companies]) for (const t of [name.en, name.ka]) if (t) known.set(t.toLowerCase(), name);
  const textOf = (x: unknown): LocalText | undefined => {
    if (!isObject(x)) return line(x) ? known.get(line(x).toLowerCase()) ?? { en: line(x) } : undefined;
    const [en, ka] = [line(x.en), line(x.ka)];
    return en && ka ? { en, ka } : en || ka ? known.get((en || ka).toLowerCase()) ?? { en: en || ka, ...(ka && { ka }) } : textOf(x.name);
  };
  const pictures = picturesOf(old);
  const arts = new Set([...ICONS, ...STATIONS, ...[old, ...old.groups, ...old.airports, ...old.companies].flatMap(({ image }) => (image?.type === 'art' ? image.id : []))]);
  const imageOf = (x: unknown): ImageRef | undefined => {
    const s = line(x);
    if (!s) return undefined;
    const own = pictures[Number(/^picture (\d+)$/i.exec(s)?.[1]) - 1];
    if (own) return { type: 'upload', data: own };
    if (arts.has(s)) return { type: 'art', id: s };
    const ready = READY.get(s.toLowerCase());
    if (ready) return ready.image;
    const code = codeOf(s);
    if (code) return { type: 'flag', code };
    return /\p{Extended_Pictographic}/u.test(s) && s.length <= 16 ? { type: 'emoji', char: s } : undefined;
  };

  // ---- countries and their cities
  const cityOf = (x: unknown, first: CityDef[] = []): CityDef | undefined => {
    const name = textOf(x);
    if (!name) return undefined;
    const before = [...first, ...oldCities].find((c) => same(c.name, name)); // two sets can have an Old Town each
    const price = isObject(x) ? num(x.price) : undefined;
    return { id: before?.id ?? '', name, note: (isObject(x) && textOf(x.note)) || before?.note, price, rents: price === before?.price ? before?.rents : undefined };
  };
  const setOf = (x: unknown, i: number): GroupDef | undefined => {
    const flag = isObject(x) ? line(x.flag) : line(x);
    const name = isObject(x) ? textOf(x) : undefined;
    const ready = READY.get(flag.toLowerCase()) ?? READY.get(codeOf(flag) ?? '') ?? [...READY.values()].find((g) => same(g.name, name));
    const image = imageOf(flag);
    const before = old.groups.find((g) => same(g.name, name ?? ready?.name));
    const title = name ?? ready?.name ?? countryOf(codeOf(flag)) ?? textOf(flag);
    if (!title) return undefined;
    const given = isObject(x) && Array.isArray(x.cities) ? x.cities.flatMap((c) => cityOf(c, before?.cities) ?? []) : [];
    const usual = before?.cities.every((c) => ready?.cities.some((r) => same(r.name, c.name))); // a code stands for the cities of the game, but perhaps not all of them are on the board
    const cities = given.length ? given : (name || usual ? before?.cities : undefined) ?? ready?.cities ?? [];
    if (!cities.length) { note(`${title.en} has no cities, so it stays out. Ask the AI to add some.`, `${title.ka ?? title.en}: ქალაქები არ უწერია, ამიტომ დაფაზე არ არის. სთხოვე AI-ს, ქალაქები დაუმატოს.`); return undefined; }
    if (cities.length > MAX_CITIES) note(`${title.en} has ${cities.length} cities. Only the last ${MAX_CITIES} are taken.`, `${title.ka ?? title.en}: ${cities.length} ქალაქიდან მხოლოდ ბოლო ${MAX_CITIES} ავიღეთ.`);
    const color = isObject(x) && /^#[0-9a-f]{6}$/i.test(line(x.color)) ? line(x.color) : before?.color ?? '';
    const picture = image ?? before?.image ?? ready?.image;
    if (!picture) note(`${title.en} has no flag. Pick a picture for it with “Change by hand”.`, `${title.ka ?? title.en}: დროშა ვერ ვიპოვეთ. სურათის ასარჩევად დააჭირე „ხელით შეცვლას“.`);
    // Ids of their own: the Studio keeps sets and cities of all boards side by side.
    return { id: before?.id ?? (same(ready?.name, title) ? ready!.id : `${id}-${i}`), name: title, color, image: picture ?? { type: 'art', id: 'm-custom' }, cities: cities.slice(-MAX_CITIES).map((c, n) => (c.id ? c : { ...c, id: `${id}-${i}-${n}` })) };
  };
  const wishes = raw.countries ?? raw.groups;
  if (wishes && !Array.isArray(wishes)) return BROKEN;
  let groups = Array.isArray(wishes) ? wishes.flatMap((x, i) => setOf(x, i) ?? []) : old.groups;
  if (groups.length > MAX_SETS) {
    const out = groups.slice(MAX_SETS).map((g) => g.name);
    note(`A board has at most ${MAX_SETS} countries. Left out: ${out.map((n) => n.en).join(', ')}.`, `დაფაზე მაქსიმუმ ${MAX_SETS} ქვეყანაა. არ მოხვდა: ${out.map((n) => n.ka ?? n.en).join(', ')}.`);
    groups = groups.slice(0, MAX_SETS);
  }
  if (groups.length < 2) return { problem: { en: 'A board needs at least 2 countries with cities. Ask the AI for the whole JSON.', ka: 'დაფას მინიმუმ 2 ქვეყანა სჭირდება, თავისი ქალაქებით. სთხოვე AI-ს მთლიანი JSON.' } };
  const taken = new Set(groups.map((g) => g.color));
  groups = groups.map((g, i) => {
    const color = g.color || GROUP_COLORS.find((c) => !taken.has(c)) || GROUP_COLORS[i % GROUP_COLORS.length];
    taken.add(color);
    return { ...g, color, cities: [...g.cities] };
  });

  // ---- everything else on the board
  const placesOf = (list: unknown, before: PlaceDef[], fallback: (i: number) => ImageRef | undefined): PlaceDef[] => (Array.isArray(list) ? list.flatMap((x, i) => {
    const country = typeof x === 'string' && COUNTRIES.find((c) => c.code === codeOf(x));
    if (country) return countryAirport(country);
    const name = textOf(x);
    if (!name) return [];
    const was = same(before[i]?.name, name) ? before[i] : before.find((p) => same(p.name, name));
    const fields = isObject(x) ? x : {};
    return { id: was?.id ?? '', name, note: textOf(fields.note) ?? was?.note, image: imageOf(fields.flag ?? fields.icon) ?? was?.image ?? fallback(i), price: num(fields.price) };
  }) : before);
  const taxes = Array.isArray(raw.taxes) ? raw.taxes.flatMap((x): TaxDef[] => {
    const name = textOf(x);
    if (!name || !isObject(x)) return [];
    const percent = num(x.percent);
    const was = old.taxes.find((t) => same(t.name, name));
    return [{ id: was?.id ?? '', name, note: textOf(x.note) ?? was?.note, mode: percent ? 'percent' : 'flat', amount: percent || (num(x.amount) ?? 100) }];
  }) : old.taxes;
  const messages = Array.isArray(raw.messages) ? raw.messages.flatMap((x): CardDef[] => {
    const [from, words] = isObject(x) ? [textOf(x.from), textOf(x.text)] : [];
    return from && words ? [{ id: '', from, text: words, effect: effectOf(x as Raw) }] : [];
  }) : [];
  const there = new Set(Object.values(old.decks).flatMap((deck) => deck.cards.map((c) => c.text.en)));
  const added = ownMessages(old) > 0 && !messages.some((m) => there.has(m.text.en)); // the AI does not know the old ones, unless it wrote them in the same chat: then it sends all of them again
  if (added && messages.length) note('The new messages were added to those you had. What you do not need, throw away with “Change by hand”.', 'ახალი მესიჯები ძველებს დაემატა. ზედმეტები „ხელით შეცვლით“ წაშალე.');
  if (!added && messages.length && messages.length < MIN_MESSAGES) note(`You need at least ${MIN_MESSAGES} messages of your own, so the usual ones stay.`, `საკუთარი მესიჯები მინიმუმ ${MIN_MESSAGES} უნდა იყოს, ამიტომ ჩვეულებრივები დარჩა.`);
  // In twos: good and bad news often take turns, and each deck should get both.
  const gain = ({ effect: e }: CardDef) => ('amount' in e ? e.amount : 0);
  const dealt = [...messages].sort((a, b) => gain(b) - gain(a)); // both decks get good and bad news, in whatever order it came
  const half = (deck: 'phone' | 'chat', n: number) => {
    const more = dealt.filter((_, i) => i % 2 === n);
    return { ...old.decks[deck], ...(added ? { cards: [...old.decks[deck].cards, ...more].slice(-MAX_CARDS) } : messages.length >= MIN_MESSAGES && { cards: more }) };
  };
  const corners = isObject(raw.corners) ? raw.corners : {};
  const floors = Array.isArray(raw.floors) ? raw.floors : [];

  const recipe: BoardRecipe = {
    ...old,
    id,
    name: textOf(raw.name) ?? old.name,
    region: 'custom',
    image: imageOf(raw.cover) ?? old.image,
    groups,
    airports: placesOf(raw.airports, old.airports, () => undefined).slice(0, 8),
    companies: placesOf(raw.companies, old.companies, (i) => ({ type: 'art', id: ICONS[i % ICONS.length] })).slice(0, 8),
    taxes: taxes.slice(0, 6),
    corners: Object.fromEntries(CORNERS.map((c) => [c, { ...old.corners[c], name: textOf(corners[c]) ?? old.corners[c].name }])) as BoardRecipe['corners'],
    decks: { phone: half('phone', 0), chat: half('chat', 1) },
    levels: old.levels.map((level, i) => textOf(floors[i]) ?? level),
  };
  const over = contentCount(recipe) - MAX_CONTENT;
  for (let n = 0; n < over; n++) groups.reduce((a, b) => (b.cities.length > a.cities.length ? b : a)).cities.shift();
  if (over > 0) note(`That was too much for one board, so ${over} of the cheapest cities stay out.`, `ერთი დაფისთვის ეს ძალიან ბევრია, ამიტომ ყველაზე იაფი ქალაქებიდან ${over} ამოვიღეთ.`);

  // ---- rules
  const asked = isObject(raw.settings) ? raw.settings : {};
  const rules: Raw = {};
  for (const key of Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]) {
    const [min, max] = NUMBERS[key];
    const n = num(asked[key]);
    if (n === undefined) continue;
    rules[key] = n;
    if (n < min || n > max) note(`${LABELS[key][0]}: ${min} to ${max} is possible.`, `${LABELS[key][1]}: შესაძლებელია ${min}-დან ${max}-მდე.`);
  }
  for (const key of SWITCHES) if (key !== 'isPrivate' && asked[key] !== undefined) rules[key] = asked[key] === true || asked[key] === 'true';
  const seconds = num(asked.turnSeconds);
  if (seconds !== undefined) rules.turnSeconds = TURN_SECONDS.reduce((a, b) => ((b > 0 || !seconds) && Math.abs(b - seconds) < Math.abs(a - seconds) ? b : a), seconds ? 180 : 0);
  if (/gel|₾|lari/i.test(line(asked.currency))) rules.currency = 'GEL';
  if (/usd|\$|dollar/i.test(line(asked.currency))) rules.currency = 'USD';
  const settings = { ...base.settings, ...cleanSettings(rules) };

  const clean = cleanRecipe(recipe);
  if (!clean) return BROKEN;
  const sets = fitRecipe(clean, settings.row).groups.length;
  if (sets < clean.groups.length) {
    note(`Only ${sets} of ${clean.groups.length} countries have room with ${settings.row} squares in a row. A longer row takes more.`, `${settings.row}-უჯრიან რიგში ${clean.groups.length} ქვეყნიდან მხოლოდ ${sets} ეტევა. გრძელ რიგში მეტი დაეტევა.`);
  }
  return { build: { settings, recipe: clean }, notes };
}

/** For the line under a build: how many of its cities lie on the board. */
export const citiesOn = ({ recipe, settings }: Build) => cityCount(fitRecipe(recipe, settings.row));
