import { expect, test } from 'vitest';
import { aiPrompt, readAnswer } from '../shared/ai.ts';
import { contentCount, MAX_CONTENT } from '../shared/board.ts';
import type { Build } from '../shared/builds.ts';
import { MAPS } from '../shared/content/maps.ts';
import { looseJson } from '../shared/loose.ts';
import { DEFAULT_SETTINGS } from '../shared/types.ts';
import { cleanRecipe } from '../shared/validate.ts';

const base = (id = 'world'): Build => ({ settings: { ...DEFAULT_SETTINGS }, recipe: MAPS.find((m) => m.id === id)! });
const read = (text: string, from = base()) => {
  const got = readAnswer(text, from, 'new');
  if ('problem' in got) throw new Error(got.problem.en);
  return { ...got.build, notes: got.notes.map((n) => n.en) };
};
const json = (x: unknown) => JSON.stringify(x);
const jsonIn = (prompt: string) => /```json\n([\s\S]*)\n```/.exec(prompt)![1];
const names = (b: Build) => b.recipe.groups.map((g) => g.name.en);

test.each(MAPS.map((m) => m.id))('the board %s survives the way to the AI and back', (id) => {
  const { recipe, settings, notes } = read(jsonIn(aiPrompt(base(id), '', 'en')), base(id));
  expect(notes).toEqual([]);
  expect(settings).toEqual(DEFAULT_SETTINGS);
  expect({ ...recipe, id, region: base(id).recipe.region }).toEqual(cleanRecipe(base(id).recipe));
});

test('own pictures go along as a number and come back as they were', () => {
  const from = base();
  const picture = { type: 'upload', data: 'data:image/webp;base64,AAAA' } as const;
  from.recipe = { ...from.recipe, groups: from.recipe.groups.map((g, i) => (i === 2 ? { ...g, image: picture } : g)) };
  const prompt = aiPrompt(from, 'x', 'ka');
  expect(prompt).not.toContain('base64');
  expect(read(jsonIn(prompt), from).recipe.groups[2].image).toEqual(picture);
});

test('a code stands for a whole country, and names work as well', () => {
  const { recipe } = read(json({ countries: ['jp', 'GE', 'Brazil', 'საფრანგეთი', '🇮🇹', 'uk', 'adjara', { flag: 'gb-sct', en: 'Scotland', cities: ['Leith', 'Edinburgh'] }] }));
  expect(recipe.groups.map((g) => (g.image.type === 'flag' ? g.image.code : g.image.type === 'art' && g.image.id))).toEqual(['jp', 'ge', 'br', 'fr', 'it', 'gb', 'r-adjara', 'gb-sct']);
  expect(recipe.groups[0].cities.map((c) => c.name.ka)).toEqual(['საპორო', 'ოსაკა', 'კიოტო', 'ტოკიო']);
  expect(new Set(recipe.groups.map((g) => g.color)).size).toBe(8);
});

test('what the answer leaves out stays: cards, corners, rules, the Georgian name of a known city', () => {
  const from = base('georgia');
  const { recipe, settings } = read(json({ settings: { startingCash: '2 500' }, countries: ['tbilisi', { flag: '🍕', en: 'Naples', ka: 'ნეაპოლი', cities: [{ en: 'Vomero' }, { en: 'Tokyo', price: 300 }] }] }), from);
  expect(settings).toEqual({ ...DEFAULT_SETTINGS, startingCash: 2500 });
  expect(recipe.decks).toEqual(from.recipe.decks);
  expect(recipe.groups[0]).toEqual(from.recipe.groups.find((g) => g.id === 'tbilisi'));
  expect(recipe.groups[1]).toMatchObject({ image: { type: 'emoji', char: '🍕' }, cities: [{ name: { en: 'Vomero' } }, { name: { en: 'Tokyo', ka: 'ტოკიო' }, price: 300 }] });
});

test('settings are kept within the limits, and a word is said about it', () => {
  const { settings, notes } = read(json({ settings: { startingCash: 9000, row: 14, turnSeconds: 45, currency: 'lari ₾', auction: 'false', notices: false, isPrivate: true, maxRounds: 20 } }));
  expect(settings).toEqual({ ...DEFAULT_SETTINGS, startingCash: 5000, row: 14, turnSeconds: 30, currency: 'GEL', auction: false, notices: false, maxRounds: 20 });
  expect(notes).toEqual(['Starting cash: 500 to 5000 is possible.']);
});

test('messages of one’s own', () => {
  const say = (extra: object) => ({ from: { en: 'Bank', ka: 'ბანკი' }, text: { en: 'Hello', ka: 'გამარჯობა' }, ...extra });
  const wanted = [{ money: 100 }, { money: '-50' }, { moneyFromEach: 20 }, { steps: -3 }, { goTo: 'dayOff' }, { goTo: 'lift' }, { liftPass: true }, { repairs: 25 }, {}].map(say);
  const { decks } = read(json({ messages: wanted })).recipe;
  expect(decks.phone.cards.map((c) => c.effect)).toEqual([{ kind: 'cash', amount: 100 }, { kind: 'cash', amount: -50 }, { kind: 'goto', target: 'holiday' }, { kind: 'stuck' }, { kind: 'nothing' }]);
  expect(decks.chat.cards.map((c) => c.effect)).toEqual([{ kind: 'cashEach', amount: 20 }, { kind: 'steps', steps: -3 }, { kind: 'freeCard' }, { kind: 'repairs', perFloor: 25, perTower: 100 }]);
  const few = read(json({ messages: wanted.slice(0, 5) }));
  expect(few.recipe.decks).toEqual(base().recipe.decks);
  expect(few.notes[0]).toContain('at least 8');
  const inTurns = read(json({ messages: Array.from({ length: 8 }, (_, i) => say({ money: i % 2 ? '−50' : 50 })) })).recipe.decks; // with a real minus sign
  for (const { cards } of Object.values(inTurns)) expect(cards.map((c) => (c.effect as { amount: number }).amount)).toEqual([50, -50, 50, -50]);
});

test('a country the game has no cities for gets its name, and is not left out without a word', () => {
  const { recipe, notes } = read(json({ countries: ['al', 'mk', 'Atlantis', 'rs', { flag: 'mt', cities: ['Mdina', 'Valletta'] }] }));
  expect(recipe.groups.map((g) => g.name.en)).toEqual(['Albania', 'Serbia', 'Malta']);
  expect(recipe.groups[2].name.ka).toBe('მალტა');
  expect(notes).toEqual(['North Macedonia has no cities, so it stays out. Ask the AI to add some.', 'Atlantis has no cities, so it stays out. Ask the AI to add some.']);
});

test('too much of everything still gives a board', () => {
  const countries = Array.from({ length: 17 }, (_, i) => ({ flag: '🪐', en: `Planet ${i}`, cities: Array.from({ length: 6 }, (_, c) => `Crater ${i}-${c}`) }));
  const { recipe, notes } = read(json({ countries, airports: Array(12).fill('tr'), companies: Array.from({ length: 12 }, (_, i) => ({ en: `Firm ${i}` })), taxes: [{ en: 'A', percent: 90 }, { en: 'B' }] }));
  expect(recipe.groups).toHaveLength(14);
  expect(recipe.groups.every((g) => g.cities.length >= 2)).toBe(true);
  expect(contentCount(recipe)).toBe(MAX_CONTENT);
  expect(recipe.taxes.map((t) => t.amount)).toEqual([50, 100]);
  expect(new Set(recipe.groups.map((g) => g.id)).size).toBe(14);
  expect(notes.join(' ')).toContain('Left out: Planet 14, Planet 15, Planet 16.');
});

const BOARD = '{"name":{"en":"Isles","ka":"კუნძულები"},"countries":["is","cu","jp"]}';
test.each([
  ['in a code block with sentences around it', `Sure! Here is {your} board:\n\n\`\`\`json\n${BOARD}\n\`\`\`\n\nWant more {islands}?`],
  ['inside of something else', `{"board": ${BOARD}}`],
  ['with comments and too many commas', '{\n  // the name\n  "name": {"en":"Isles","ka":"კუნძულები",}, /* three\n of them */\n  "countries": ["is", "cu", "jp",],\n}'],
  ['with curly quotes', BOARD.replace(/"([^"]*)"/g, '“$1”')],
  ['with Georgian quotes', BOARD.replace(/"([^"]*)"/g, '„$1“')],
  ['with single quotes and bare keys', "{name: {en: 'Isles', ka: 'კუნძულები'}, countries: ['is', 'cu', 'jp']}"],
  ['without commas between the lines', '{\n"name": {"en":"Isles","ka":"კუნძულები"}\n"countries": [\n"is"\n"cu"\n"jp"\n]\n}'],
  ['with a forgotten bracket', '{"name":{"en":"Isles","ka":"კუნძულები"},"countries":["is","cu","jp"}'],
])('reads an answer %s', (_, text) => {
  const got = read(text);
  expect(got.recipe.name).toEqual({ en: 'Isles', ka: 'კუნძულები' });
  expect(names(got)).toEqual(['Iceland', 'Cuba', 'Japan']);
});

const RULES = '{"settings":{"startingCash":3000,"row":10}}';
test.each([
  ['the rules first', `The rules I changed:\n${RULES}\n\nAnd the whole board:\n${BOARD.replace('{', '{"settings":{"startingCash":3000,"row":10,"turnSeconds":60},')}`],
  ['the board and then the rules', `${BOARD}\n\nRules:\n\`\`\`\n${RULES}\n\`\`\``],
  ['the rules and then the board', `${RULES}\n\n${BOARD}`],
  ['a first version and then the last one', `${BOARD.replace('"is"', '"no"').replace('{', `{"settings":{"startingCash":500,"row":9},`)}\nWith Iceland:\n${BOARD.replace('{', '{"settings":{"startingCash":3000,"row":10},')}`],
])('puts an answer in several pieces together: %s', (_, text) => {
  const got = read(text);
  expect(names(got)).toEqual(['Iceland', 'Cuba', 'Japan']);
  expect(got.settings).toMatchObject({ startingCash: 3000, row: 10 });
});

test('a comment behind the last value of a block does not change it', () => {
  const { settings } = read('{"settings": {"evenBuild": true, // you asked for it\n"startingCash": 2000 /* was 1500 */,\n"row": 10 // was 12\n}, "countries": ["is", "cu", "jp"]}');
  expect(settings).toMatchObject({ evenBuild: true, startingCash: 2000, row: 10 });
});

test('the whole chat can be copied, with our own text in it', () => {
  const chat = `You said:\n${aiPrompt(base(), 'islands', 'en')}\nChatGPT said:\nHere you go:\n${BOARD}\nAnything else?`;
  expect(names(read(chat))).toEqual(['Iceland', 'Cuba', 'Japan']);
});

test('quotes inside of a text that nobody escaped', () => {
  const found = looseJson('{"messages": [{"text": "He said "no", and left "quickly".", "money": 5}]}', (x) => !!x.messages)!;
  expect(found.value.messages).toMatchObject([{ money: 5 }]);
});

test('an answer that was cut off gives what is there, and says so', () => {
  const whole = json({ countries: [{ flag: 'jp', en: 'Japan', cities: ['Osaka', 'Tokyo'] }, { flag: 'it', en: 'Italy', cities: ['Bari', 'Rome'] }, { flag: 'fr', en: 'France', cities: ['Lyon', 'Paris'] }] });
  for (let end = whole.indexOf('France'); end < whole.length; end++) {
    const got = read(whole.slice(0, end));
    expect(names(got).slice(0, 2)).toEqual(['Japan', 'Italy']);
    expect(got.notes[0]).toContain('stops in the middle');
  }
});

test('says what is wrong instead of making a wrong board', () => {
  const problem = (text: string) => { const got = readAnswer(text, base(), 'x'); return 'problem' in got ? got.problem.en : 'none'; };
  expect(problem('Which countries would you like?')).toContain('no board in this text');
  expect(problem('{"answer": 42}')).toContain('does not look like a board');
  expect(problem('{"countries": ["ge"]}')).toContain('at least 2 countries');
  expect(problem(aiPrompt(base(), 'islands', 'en'))).toContain('This is the text for the AI');
  for (const junk of ['', '{', '[', '{"countries":', '{"countries":[', '{"countries":{}}', '{"settings":[]}', '{'.repeat(5000), '{"a":'.repeat(500), '/*{', '{/*', '{"countries":["jp"/*']) problem(junk);
});

test('a saved KVADRATI file can be pasted as it is', () => {
  const { recipe, settings } = read(json({ id: 'x', name: 'Mine', savedAt: 1, settings: { ...DEFAULT_SETTINGS, row: 9 }, recipe: MAPS[2] }));
  expect(settings.row).toBe(9);
  expect(recipe).toEqual(cleanRecipe({ ...MAPS[2], id: 'new' }));
});
