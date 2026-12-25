// What hangs on the notice board from the first day, by the house itself. Written in the form that an AI fills in, see shared/ai.ts.
import { readAnswer } from '../ai.ts';
import type { Build } from '../builds.ts';
import { DEFAULT_SETTINGS, type LocalText } from '../types.ts';
import { MAPS } from './maps.ts';

/** `at`: its place among the newest. */
export interface Starter { id: string; at: number; note: LocalText; build: Build }

function starter(id: string, day: string, note: [en: string, ka: string], form: object): Starter {
  const got = readAnswer(JSON.stringify(form), { settings: DEFAULT_SETTINGS, recipe: MAPS[0] }, id);
  if ('problem' in got) throw new Error(`${id}: ${got.problem.en}`);
  return { id, at: Date.parse(day), note: { en: note[0], ka: note[1] }, build: got.build };
}

/** 'Name|სახელი', or just the name where the game knows it. */
const named = (text: string) => { const [en, ka] = text.split('|'); return ka ? { en, ka } : { en }; };
const set = (flag: string, ...cities: string[]) => ({ flag, cities: cities.map(named) });
const own = (flag: string, name: string, ...cities: string[]) => ({ ...set(flag, ...cities), ...named(name) });
const stop = (flag: string, name: string) => ({ flag, ...named(name) });
const firm = (icon: string, name: string) => ({ icon, ...named(name) });

export const STARTERS: Starter[] = [
  starter('ski-season', '2026-12-24', ['Twelve countries with snow. Some of it is real.', 'თორმეტი თოვლიანი ქვეყანა. ზოგან თოვლი ნამდვილია.'], {
    name: named('Ski season|სათხილამურო სეზონი'), cover: '⛷️', settings: { currency: 'GEL' },
    countries: [
      set('bg', 'Pamporovo|პამპოროვო', 'Borovets|ბოროვეცი', 'Bansko|ბანსკო'),
      set('tr', 'Erciyes|ერჯიესი', 'Palandöken|პალანდოქენი', 'Uludağ|ულუდაღი'),
      own('ad', 'Andorra|ანდორა', 'Arinsal|არინსალი', 'Soldeu|სოლდეუ'),
      set('no', 'Geilo|გეილო', 'Hemsedal|ჰემსედალი', 'Trysil|ტრისილი'),
      set('jp', 'Furano|ფურანო', 'Hakuba|ჰაკუბა', 'Niseko|ნისეკო'),
      set('it', 'Bormio|ბორმიო', 'Livigno|ლივინიო', 'Cortina|კორტინა'),
      set('ca', 'Banff|ბანფი', 'Whistler|უისლერი'),
      set('at', 'Ischgl|იშგლი', 'St. Anton|სანკტ-ანტონი', 'Kitzbühel|კიცბიუელი'),
      set('us', 'Park City|პარკ-სიტი', 'Vail|ვეილი', 'Aspen|ასპენი'),
      set('fr', 'Chamonix|შამონი', 'Val d’Isère|ვალ-დ’იზერი', 'Courchevel|კურშეველი'),
      set('ch', 'Davos|დავოსი', 'Verbier|ვერბიე', 'St. Moritz|სანკტ-მორიცი', 'Zermatt|ცერმატი'),
      set('ge', 'Goderdzi|გოდერძი', 'Mestia|მესტია', 'Bakuriani|ბაკურიანი', 'Gudauri|გუდაური'),
    ],
    airports: [stop('🚠', 'Cable car|საბაგირო'), stop('🚞', 'Mountain railway|მთის რკინიგზა'), stop('🚡', 'Gondola|გონდოლა'), stop('🚌', 'Ski bus|სათხილამურო ავტობუსი')],
    companies: [firm('🎿', 'Ski rental|თხილამურების გაქირავება'), firm('❄️', 'Snow cannon|თოვლის ქვემეხი'), firm('⛑️', 'Mountain rescue|მთის მაშველები')],
    taxes: [{ ...named('Resort tax|საკურორტო გადასახადი'), percent: 10 }, { ...named('Ski pass|სკი-პასი'), amount: 100 }],
  }),
  starter('football-cities', '2026-12-23', ['Eleven countries, like a team. One ball for everybody.', 'თერთმეტი ქვეყანა, როგორც გუნდში. ბურთი ყველასთვის ერთია.'], {
    name: named('Football cities|საფეხბურთო ქალაქები'), cover: '⚽',
    countries: [
      set('ge', 'Gori|გორი', 'Kutaisi', 'Batumi', 'Tbilisi'),
      set('nl', 'Utrecht', 'Eindhoven|ეინდჰოვენი', 'Rotterdam', 'Amsterdam'),
      set('pt', 'Guimarães|გიმარაინში', 'Braga', 'Porto', 'Lisbon'),
      set('tr', 'Bursa|ბურსა', 'Izmir', 'Trabzon|ტრაპიზონი', 'Istanbul'),
      set('ar', 'La Plata|ლა-პლატა', 'Córdoba', 'Rosario', 'Buenos Aires'),
      set('br', 'Porto Alegre|პორტუ-ალეგრი', 'Santos|სანტოსი', 'São Paulo', 'Rio de Janeiro'),
      set('fr', 'Lens|ლანსი', 'Lyon', 'Marseille', 'Paris'),
      set('de', 'Leipzig|ლაიფციგი', 'Leverkusen|ლევერკუზენი', 'Dortmund|დორტმუნდი', 'Munich'),
      set('it', 'Naples|ნეაპოლი', 'Turin|ტურინი', 'Rome', 'Milan'),
      own('gb-eng', 'England|ინგლისი', 'Newcastle|ნიუკასლი', 'London', 'Liverpool', 'Manchester'),
      set('es', 'Bilbao|ბილბაო', 'Seville', 'Barcelona', 'Madrid'),
    ],
    companies: [firm('🎟️', 'Ticket office|ბილეთების სალარო'), firm('📺', 'TV rights|ტელეუფლებები'), firm('👟', 'Boot factory|ბუცების ქარხანა')],
    taxes: [{ ...named('Agent’s fee|აგენტის საკომისიო'), percent: 10 }, { ...named('Yellow card|ყვითელი ბარათი'), amount: 75 }],
  }),
  starter('solar-system', '2026-12-22', ['Ten worlds. Rent is due on all of them.', 'ათი სამყარო. ქირა ყველგან გადასახდელია.'], {
    name: named('Solar system|მზის სისტემა'), cover: '🪐',
    countries: [
      own('⚪', 'Pluto|პლუტონი', 'Sputnik Plain|სპუტნიკის დაბლობი', 'Tombaugh Region|ტომბოს მხარე'),
      own('🔵', 'Neptune|ნეპტუნი', 'Proteus|პროტეუსი', 'Triton|ტრიტონი'),
      own('🧊', 'Uranus|ურანი', 'Oberon|ობერონი', 'Titania|ტიტანია', 'Miranda|მირანდა'),
      own('🌑', 'Mercury|მერკური', 'Rembrandt Crater|რემბრანდტის კრატერი', 'Caloris Plain|კალორისის დაბლობი'),
      own('🟡', 'Venus|ვენერა', 'Maat Mons|მაატის მთა', 'Maxwell Montes|მაქსველის მთები'),
      own('🪐', 'Saturn|სატურნი', 'Mimas|მიმასი', 'Enceladus|ენცელადი', 'Titan|ტიტანი'),
      own('🟠', 'Jupiter|იუპიტერი', 'Callisto|კალისტო', 'Io|იო', 'Ganymede|განიმედე', 'Europa|ევროპა'),
      own('🔴', 'Mars|მარსი', 'Gale Crater|გეილის კრატერი', 'Valles Marineris|მარინერის ხეობა', 'Jezero Crater|იეზეროს კრატერი', 'Olympus Mons|ოლიმპის მთა'),
      own('🌕', 'Moon|მთვარე', 'Copernicus|კოპერნიკის კრატერი', 'Tycho|ტიხოს კრატერი', 'Sea of Tranquility|სიმშვიდის ზღვა'),
      own('🌍', 'Earth|დედამიწა', 'North Pole|ჩრდილოეთ პოლუსი', 'Everest|ევერესტი', 'Rustavi'),
    ],
    airports: [stop('🚀', 'Baikonur|ბაიკონური'), stop('🚀', 'Kourou|კურუ'), stop('🚀', 'Tanegashima|ტანეგაშიმა'), stop('🚀', 'Cape Canaveral|კანავერალის კონცხი')],
    companies: [firm('gas', 'Oxygen supply|ჟანგბადის მიწოდება'), firm('internet', 'Space internet|კოსმოსური ინტერნეტი'), firm('parking', 'Orbital parking|ორბიტული პარკინგი')],
    taxes: [{ ...named('Gravity tax|გრავიტაციის გადასახადი'), percent: 10 }, { ...named('Landing fee|დაჯდომის საფასური'), amount: 100 }],
  }),
  starter('islands', '2026-12-21', ['Water on every side. The water company is sold separately.', 'ირგვლივ სულ წყალია. წყალი ცალკე იყიდება.'], {
    name: named('Islands|კუნძულები'), cover: '🏝️',
    countries: ['fj', 'lk', 'ph', 'cu', 'id', 'mt', 'cy', 'ie', 'is', 'nz', 'jp'],
    airports: [stop('⚓', 'Piraeus port|პირეოსის პორტი'), stop('⚓', 'Palermo port|პალერმოს პორტი'), stop('⚓', 'Dover port|დუვრის პორტი'), stop('⚓', 'Singapore port|სინგაპურის პორტი')],
    companies: [firm('water', 'Water company'), firm('⛴️', 'Ferries|ბორნები'), firm('⛱️', 'Sunbed rental|შეზლონგების გაქირავება')],
  }),
  starter('black-sea', '2026-12-20', ['Five countries around one sea. The sunbed costs extra.', 'ხუთი ქვეყანა ერთი ზღვის ირგვლივ. შეზლონგი ცალკე ფასიანია.'], {
    name: named('Black Sea|შავი ზღვა'), cover: '🌊', settings: { currency: 'GEL', row: 10 },
    countries: [
      set('ro', 'Mangalia|მანგალია', 'Mamaia|მამაია', 'Constanța|კონსტანცა'),
      set('ua', 'Chornomorsk|ჩორნომორსკი', 'Yalta|იალტა', 'Odesa'),
      set('tr', 'Sinop|სინოპი', 'Rize|რიზე', 'Samsun|სამსუნი', 'Trabzon|ტრაპიზონი'),
      set('bg', 'Burgas', 'Sozopol|სოზოპოლი', 'Varna'),
      set('ge', 'Poti|ფოთი', 'Kobuleti|ქობულეთი', 'Sokhumi|სოხუმი', 'Batumi'),
    ],
    airports: [stop('⚓', 'Port of Poti|ფოთის პორტი'), stop('⚓', 'Port of Burgas|ბურგასის პორტი'), stop('⚓', 'Port of Samsun|სამსუნის პორტი'), stop('⚓', 'Port of Constanța|კონსტანცის პორტი')],
    companies: [firm('⛱️', 'Sunbed rental|შეზლონგების გაქირავება'), firm('⛴️', 'Ferries|ბორნები'), firm('parking', 'Beach parking|პარკინგი პლაჟთან')],
  }),
  starter('lunch-break', '2026-12-19', ['Twenty rounds, thirty seconds a turn. You will be back at your desk on time.', 'ოცი წრე, სვლაზე ოცდაათი წამი. სამსახურში დაბრუნებას მოასწრებ.'], {
    name: named('Lunch break|შესვენება'), cover: '⏱️', settings: { row: 8, maxRounds: 20, turnSeconds: 30, maxPlayers: 6, notices: false },
    countries: ['ge', 'tr', 'it', 'fr', 'jp', 'us'],
    airports: ['tr', 'fr', 'us'],
  }),
  starter('marathon', '2026-12-18', ['The longest board there is. Do not plan anything else for tonight.', 'ყველაზე გრძელი დაფა. ამ საღამოსთვის სხვა არაფერი დაგეგმო.'], {
    name: named('Marathon|მარათონი'), cover: '🏃', settings: { row: 17, startingCash: 3000, turnSeconds: 120 },
    countries: ['ma', 'vn', 'eg', 'pe', 'mx', 'ge', 'gr', 'tr', 'es', 'it', 'kr', 'jp', 'gb', 'us'],
    airports: ['pl', 'th', 'tr', 'ae', 'gb', 'us'],
    companies: [firm('gas', 'Gas company|გაზი'), firm('power', 'Power company'), firm('internet', 'Internet provider'), firm('parcel', 'Parcel delivery|ამანათები')],
  }),
];
