// Georgia and Tbilisi: sets, transport, companies and the two card decks.
// Tone: a property listing that is a little too honest. No folklore.
import type { BoardRecipe, CardDef, CardEffect, CityDef, GroupDef, LocalText, PlaceDef, TaxDef } from '../types.ts';

type Row = [en: string, ka: string, noteEn?: string, noteKa?: string];

const city = (group: string) => ([en, ka, noteEn, noteKa]: Row, i: number): CityDef => ({
  id: `${group}-${i}`, name: { en, ka }, ...(noteEn && { note: { en: noteEn, ka: noteKa } }),
});
const set = (id: string, art: string, color: string, en: string, ka: string, rows: Row[]): GroupDef => ({
  id, name: { en, ka }, color, image: { type: 'art', id: art }, cities: rows.map(city(id)),
});
const place = (id: string, art: string, en: string, ka: string, noteEn: string, noteKa: string): PlaceDef => ({
  id, name: { en, ka }, note: { en: noteEn, ka: noteKa }, image: { type: 'art', id: art },
});

/** Cheapest first. The first city of three only lies on the longer boards. */
export const GEORGIA_REGIONS: GroupDef[] = [
  set('racha', 'r-racha', '#6d8f3a', 'Racha', 'რაჭა', [
    ['Oni', 'ონი', 'Views on every side. Neighbours on none.', 'ხედი ყველა მხარეს. მეზობელი არცერთ მხარეს.'],
    ['Ambrolauri', 'ამბროლაური', 'Has an airport. Has a plane, sometimes.', 'აეროპორტი აქვს. თვითმფრინავი ხანდახან.'],
  ]),
  set('guria', 'r-guria', '#5b6675', 'Guria', 'გურია', [
    ['Ozurgeti', 'ოზურგეთი', 'Large plot. The fence is theoretical.', 'ნაკვეთი დიდია. ღობე თეორიულია.'],
    ['Ureki', 'ურეკი', 'Magnetic sand. Hold on to your keys.', 'ქვიშა მაგნიტურია. გასაღები ხელში დაიჭირე.'],
  ]),
  set('shida-kartli', 'r-shida-kartli', '#c98a3f', 'Shida Kartli', 'შიდა ქართლი', [
    ['Khashuri', 'ხაშური', 'Everyone passes through. Some even stop.', 'ყველა გაივლის. ზოგი ჩერდება კიდეც.'],
    ['Gori', 'გორი', 'The fortress is central. The parking is not.', 'ციხე ცენტრშია. პარკინგი არა.'],
  ]),
  set('kvemo-kartli', 'r-kvemo-kartli', '#8a5a44', 'Kvemo Kartli', 'ქვემო ქართლი', [
    ['Bolnisi', 'ბოლნისი', 'One street is German. The rest are normal.', 'ერთი ქუჩა გერმანულია. დანარჩენი ჩვეულებრივი.'],
    ['Rustavi', 'რუსთავი', 'You will find a car here. A flat too, if you insist.', 'აქ მანქანას იპოვი. ბინასაც, თუ ძალიან გინდა.'],
  ]),
  set('samegrelo', 'r-samegrelo', '#1fa79a', 'Samegrelo', 'სამეგრელო', [
    ['Senaki', 'სენაკი', 'The train stops here. Depends which one.', 'მატარებელი ჩერდება. გააჩნია, რომელი.'],
    ['Poti', 'ფოთი', 'The sea is close. The rain is closer.', 'ზღვა ახლოსაა. წვიმა უფრო ახლოს.'],
    ['Zugdidi', 'ზუგდიდი', 'Boulevard under the window, pigeons included.', 'ფანჯრის ქვეშ ბულვარია. მტრედები ფასში შედის.'],
  ]),
  set('imereti', 'r-imereti', '#e0762f', 'Imereti', 'იმერეთი', [
    ['Zestaponi', 'ზესტაფონი', 'Factory view from every window.', 'ქარხანა ყველა ფანჯრიდან ჩანს.'],
    ['Tskaltubo', 'წყალტუბო', 'Twenty sanatoriums. Some of them open.', 'ოცი სანატორიუმი. ზოგი ღიაა.'],
    ['Kutaisi', 'ქუთაისი', 'Airport in 20 minutes, Berlin in 4 hours.', 'აეროპორტამდე 20 წუთი, ბერლინამდე 4 საათი.'],
  ]),
  set('samtskhe', 'r-samtskhe', '#4c8fd6', 'Samtskhe-Javakheti', 'სამცხე-ჯავახეთი', [
    ['Akhaltsikhe', 'ახალციხე', 'The castle was renovated in 2012. The flat was not.', 'ციხე 2012-ში გარემონტდა. ბინა არა.'],
    ['Borjomi', 'ბორჯომი', 'The water is free. In a bottle, less so.', 'წყალი უფასოა. ბოთლში უკვე აღარ.'],
    ['Bakuriani', 'ბაკურიანი', 'Priced for winter. All year round.', 'ფასი ზამთრისაა. მთელი წელი.'],
  ]),
  set('kakheti', 'r-kakheti', '#d9b02c', 'Kakheti', 'კახეთი', [
    ['Kvareli', 'ყვარელი', 'Quiet street. Roosters are not covered by the contract.', 'წყნარი ქუჩა. მამლებზე პასუხს არ ვაგებთ.'],
    ['Telavi', 'თელავი', 'A 900-year-old plane tree in the yard. No, you cannot cut it.', 'ეზოში 900 წლის ჭადარი დგას. არა, ვერ მოჭრი.'],
    ['Sighnaghi', 'სიღნაღი', 'You can get married at any hour. Flat paperwork: weekdays only.', 'დაქორწინება ღამითაც შეიძლება. ბინის გაფორმება მხოლოდ სამუშაო დღეს.'],
  ]),
  set('svaneti', 'r-svaneti', '#7c6fc9', 'Svaneti', 'სვანეთი', [
    ['Ushguli', 'უშგული', '2,100 metres above sea level. Couriers do not deliver.', 'ზღვის დონიდან 2100 მეტრი. კურიერი არ ამოდის.'],
    ['Mestia', 'მესტია', 'Tower included. Heating separate.', 'კოშკი ფასში შედის. გათბობა ცალკეა.'],
  ]),
  set('mtskheta', 'r-mtskheta', '#3f63d2', 'Mtskheta-Mtianeti', 'მცხეთა-მთიანეთი', [
    ['Gudauri', 'გუდაური', '30 m², 2 beds, 9 skiers.', '30 კვმ, 2 საწოლი, 9 მოთხილამურე.'],
    ['Mtskheta', 'მცხეთა', 'Even the colour of the bricks needs approval.', 'აგურის ფერიც კი შესათანხმებელია.'],
    ['Kazbegi', 'ყაზბეგი', 'The road is open. As of this minute.', 'გზა ღიაა. ამ წუთას.'],
  ]),
  set('abkhazia', 'r-abkhazia', '#2e9e62', 'Abkhazia', 'აფხაზეთი', [
    ['Bichvinta', 'ბიჭვინთა'],
    ['Gagra', 'გაგრა'],
    ['Sokhumi', 'სოხუმი'],
  ]),
  set('adjara', 'r-adjara', '#e0518f', 'Adjara', 'აჭარა', [
    ['Gonio', 'გონიო', 'The walls are first century. The wiring, almost.', 'კედლები პირველი საუკუნისაა. გაყვანილობაც თითქმის.'],
    ['Kobuleti', 'ქობულეთი', 'In August there is no room. In February there is no one.', 'აგვისტოში ადგილი არ არის. თებერვალში არავინ არის.'],
    ['Batumi', 'ბათუმი', 'Sea view. For now.', 'ზღვის ხედით. ჯერჯერობით.'],
  ]),
  set('tbilisi', 'r-tbilisi', '#d8402f', 'Tbilisi', 'თბილისი', [
    ['Saburtalo', 'საბურთალო', 'Near the metro: 25 minutes, briskly.', 'მეტროსთან ახლოს: 25 წუთი, სწრაფი ნაბიჯით.'],
    ['Mtatsminda', 'მთაწმინდა', 'View over the whole city. Your car is further down.', 'მთელი ქალაქი ხელისგულზეა. მანქანა ქვემოთ დგას.'],
    ['Vake', 'ვაკე', 'One room. But in Vake.', 'ერთი ოთახია. მაგრამ ვაკეში.'],
  ]),
];

/** Cheapest first; the pictures are the building types from the listings. */
export const TBILISI_DISTRICTS: GroupDef[] = [
  set('t-lilo', 'f-market', '#8a6f4d', 'Lilo', 'ლილო', [
    ['Lilo Market', 'ლილოს ბაზრობა', 'Warehouse, shop and flat. In one room.', 'საწყობი, მაღაზია და ბინა. ერთ ოთახში.'],
    ['Airport Settlement', 'აეროპორტის დასახლება', 'Close to the airport. Very close.', 'აეროპორტთან ახლოს. ძალიან ახლოს.'],
  ]),
  set('t-gldani', 'f-moscow', '#5f7fa8', 'Gldani', 'გლდანი', [
    ['Mukhiani', 'მუხიანი', 'Last stop. There is always a seat.', 'ბოლო გაჩერება. დასაჯდომი ადგილი ყოველთვის არის.'],
    ['8th Micro', 'მე-8 მიკრო', 'A city within a city. Outside the city.', 'ქალაქი ქალაქში. ქალაქგარეთ.'],
    ['Akhmeteli', 'ახმეტელი', 'Bridge, metro, market. Noise included.', 'ხიდი, მეტრო, ბაზარი. ხმაური ფასში შედის.'],
  ]),
  set('t-varketili', 'f-lvov', '#3aa6a0', 'Varketili', 'ვარკეთილი', [
    ['Varketili-3', 'ვარკეთილი-3', 'South-facing. In July, extremely.', 'მზის მხარეს. ივლისში განსაკუთრებით.'],
    ['Upper Plateau', 'ზემო პლატო', 'The lift works. Nana on the 4th floor has the card.', 'ლიფტი მუშაობს. ბარათი ნანასთანაა, მეოთხეზე.'],
  ]),
  set('t-samgori', 'f-czech', '#b9873a', 'Samgori', 'სამგორი', [
    ['Vazisubani', 'ვაზისუბანი', 'Green yard. The bench is taken.', 'მწვანე ეზო. სკამი დაკავებულია.'],
    ['Third Massif', 'მესამე მასივი', 'Nobody remembers what happened to the first two.', 'პირველი ორი სად არის, ტაქსისტმაც არ იცის.'],
    ['Samgori', 'სამგორი', 'The market is downstairs. So is everyone else.', 'ბაზარი ქვემოთაა. დანარჩენი ხალხიც.'],
  ]),
  set('t-didube', 'f-khrush', '#d06a3b', 'Didube', 'დიდუბე', [
    ['Nadzaladevi', 'ნაძალადევი', 'Own entrance. Through the neighbour.', 'ცალკე შესასვლელი. მეზობლის გავლით.'],
    ['Eliava', 'ელიავა', 'You can find anything, once you know what it is called.', 'ყველაფერი იშოვება. ოღონდ სახელი უნდა იცოდე.'],
    ['Didube', 'დიდუბე', 'Buses to everywhere. You can hear each one.', 'ავტობუსი ყველგან მიდის. ყველა ისმის.'],
  ]),
  set('t-dighomi', 'f-tukhareli', '#4a9d57', 'Dighomi', 'დიღომი', [
    ['Didi Dighomi', 'დიდი დიღომი', 'A new building. In front of it, another new building.', 'ახალი კორპუსი. წინ კიდევ ერთი ახალი კორპუსი.'],
    ['Dighomi Massif', 'დიღმის მასივი', 'There are trees in the yard. Still.', 'ეზოში ხეებია. ჯერ კიდევ.'],
  ]),
  set('t-isani', 'f-brick', '#b5483f', 'Isani', 'ისანი', [
    ['Isani', 'ისანი', 'Five rooms on paper, three in person.', 'საბუთებში ხუთი ოთახია. ადგილზე სამი.'],
    ['Avlabari', 'ავლაბარი', 'You can see the palace from the balcony. It can see you too.', 'აივნიდან სასახლე ჩანს. იქიდან შენც ჩანხარ.'],
  ]),
  set('t-saburtalo', 'f-kavlashvili', '#7d68c4', 'Saburtalo', 'საბურთალო', [
    ['Delisi', 'დელისი', 'The metro came. So did the prices.', 'მეტრო მოვიდა. ფასებიც მოჰყვა.'],
    ['Vazha-Pshavela', 'ვაჟა-ფშაველა', 'Near the metro: 25 minutes, briskly.', 'მეტროსთან ახლოს: 25 წუთი, სწრაფი ნაბიჯით.'],
    ['Nutsubidze', 'ნუცუბიძე', 'The listing says Vake.', 'განცხადებაში ვაკე წერია.'],
  ]),
  set('t-chugureti', 'f-yard', '#d9a92f', 'Chugureti', 'ჩუღურეთი', [
    ['Station Square', 'ვაგზლის მოედანი', 'Trains, gold, phone covers. All on one floor.', 'მატარებელი, ოქრო, ტელეფონის ქეისი. ერთ სართულზე.'],
    ['Marjanishvili', 'მარჯანიშვილი', 'The facade has been renovated. The facade.', 'ფასადი გარემონტებულია. ფასადი.'],
  ]),
  set('t-vera', 'f-tower', '#3c6fd1', 'Vera', 'ვერა', [
    ['Heroes Square', 'გმირთა მოედანი', 'You will meet your neighbours at the traffic light.', 'მეზობლებს შუქნიშანთან გაიცნობ.'],
    ['Vera', 'ვერა', 'Parking: forget it.', 'პარკინგი: დაივიწყე.'],
  ]),
  set('t-old', 'f-villa', '#e0588f', 'Old Town', 'ძველი ქალაქი', [
    ['Abanotubani', 'აბანოთუბანი', 'Hot water around the clock. From the ground.', 'ცხელი წყალი მთელი დღე-ღამე. მიწიდან.'],
    ['Sololaki', 'სოლოლაკი', 'Ceiling: 4 metres. Tilt: 4 degrees.', 'ჭერი 4 მეტრი. დახრა 4 გრადუსი.'],
    ['Rustaveli', 'რუსთაველი', 'Windows onto the avenue. We are leaving you the earplugs.', 'ფანჯრები გამზირზე გადის. ყურსაცობებს გიტოვებთ.'],
  ]),
  set('t-vake', 'f-glass', '#2f9e6b', 'Vake', 'ვაკე', [
    ['Bagebi', 'ბაგები', 'Outside the city, at city prices.', 'ქალაქგარეთ, ქალაქის ფასად.'],
    ['Vake Park', 'ვაკის პარკი', 'One room. But in Vake.', 'ერთი ოთახია. მაგრამ ვაკეში.'],
    ['Chavchavadze', 'ჭავჭავაძე', 'Price negotiable. They will not negotiate.', 'ფასი შეთანხმებით. არ შეგითანხმდებიან.'],
  ]),
];

export const GEORGIA_AIRPORTS: PlaceDef[] = [
  place('air-mestia', 'airport', 'Mestia Airport', 'მესტიის აეროპორტი', 'The flight depends on the weather. The weather depends on no one.', 'რეისი ამინდზეა დამოკიდებული. ამინდი არავისზე.'),
  place('air-kutaisi', 'airport', 'Kutaisi Airport', 'ქუთაისის აეროპორტი', 'Ticket: 19 euros. Getting here: more.', 'ბილეთი 19 ევროა. აქამდე ჩამოსვლა მეტი.'),
  place('air-batumi', 'airport', 'Batumi Airport', 'ბათუმის აეროპორტი', 'When landing, the sea looks closer than it should.', 'დაშვებისას ზღვა საჭიროზე ახლოს ჩანს.'),
  place('air-tbilisi', 'airport', 'Tbilisi Airport', 'თბილისის აეროპორტი', 'Arrive three hours early. Then sit.', 'სამი საათით ადრე მოდი. მერე იჯექი.'),
  place('air-ambrolauri', 'airport', 'Ambrolauri Airport', 'ამბროლაურის აეროპორტი', 'There is a runway. There is no queue.', 'ასაფრენი ბილიკი არის. რიგი არ არის.'),
];

export const TBILISI_STATIONS: PlaceDef[] = [
  place('st-akhmeteli', 'metro', 'Akhmeteli Metro', 'მეტრო ახმეტელი', 'End of the line. Everybody out.', 'ბოლო სადგური. ყველა ჩადის.'),
  place('st-didube', 'bus', 'Didube Bus Station', 'დიდუბის ავტოსადგური', 'The board shows departures. From yesterday.', 'ტაბლოზე რეისები წერია. გუშინდელი.'),
  place('st-station', 'metro', 'Station Square Metro', 'მეტრო სადგურის მოედანი', 'Everyone changes lines here. Some by accident.', 'აქ ყველა გადაჯდება. ზოგი შემთხვევით.'),
  place('st-rustaveli', 'metro', 'Rustaveli Metro', 'მეტრო რუსთაველი', 'The escalator is long. Bring something to read.', 'ესკალატორი გრძელია. საკითხავი წამოიღე.'),
  place('st-ortachala', 'bus', 'Ortachala Bus Station', 'ორთაჭალის ავტოსადგური', 'Istanbul, Yerevan, Baku. Snacks not included.', 'სტამბოლი, ერევანი, ბაქო. საჭმელი თან წაიღე.'),
];

export const GEORGIA_COMPANIES: PlaceDef[] = [
  place('ge-power', 'power', 'Electricity', 'დენი', 'You will be notified of outages. Afterwards.', 'გათიშვას შეგატყობინებთ. მერე.'),
  place('ge-parking', 'parking', 'Parking', 'პარკინგი', 'The spot is free. The bollard is locked.', 'ადგილი თავისუფალია. ბოძი დაკეტილია.'),
  place('ge-water', 'water', 'Water', 'წყალი', 'Above the 5th floor: by arrangement.', 'მეხუთე სართულს ზემოთ შეთანხმებით.'),
  place('ge-lift', 'elevator', 'Lift Service', 'ლიფტის სამსახური', 'Always takes the coins. Sometimes goes up.', 'ხურდას ყოველთვის იღებს. ზემოთ ხანდახან ადის.'),
  place('ge-internet', 'internet', 'Internet', 'ინტერნეტი', 'The fastest in town, when nobody is using it.', 'ქალაქში ყველაზე სწრაფი, როცა არავინ იყენებს.'),
  place('ge-courier', 'parcel', 'Courier Service', 'საკურიერო', 'He is here. Which entrance?', 'მოსულია. რომელი სადარბაზოა?'),
];

export const GEORGIA_TAXES: TaxDef[] = [
  { id: 'tax-bills', name: { en: 'Utility bills', ka: 'კომუნალური' }, note: { en: 'Gas, water, cleaning and something else.', ka: 'გაზი, წყალი, დასუფთავება და კიდევ რაღაც.' }, mode: 'flat', amount: 100 },
  { id: 'tax-property', name: { en: 'Property tax', ka: 'ქონების გადასახადი' }, note: { en: 'Declare it by November. You will do it on the last day.', ka: 'დეკლარაცია ნოემბრამდე ივსება. ბოლო დღეს შეავსებ.' }, mode: 'percent', amount: 10 },
];

/** Flats are sold in these stages here: bare walls first, promises last. */
export const GEORGIA_LEVELS: LocalText[] = [
  { en: 'Black frame', ka: 'შავი კარკასი' },
  { en: 'White frame', ka: 'თეთრი კარკასი' },
  { en: 'Green frame', ka: 'მწვანე კარკასი' },
  { en: 'Freshly renovated', ka: 'ახალი რემონტი' },
  { en: 'Premium-class tower', ka: 'პრემიუმ კორპუსი' },
];

type CardRow = [fromEn: string, fromKa: string, en: string, ka: string, effect: CardEffect];
const cards = (prefix: string, rows: CardRow[]): CardDef[] =>
  rows.map(([fromEn, fromKa, en, ka, effect], i) => ({
    id: `${prefix}-${i}`, from: { en: fromEn, ka: fromKa }, text: { en, ka }, effect,
  }));

export const GEORGIA_DECKS: BoardRecipe['decks'] = {
  phone: {
    name: { en: 'Message', ka: 'მესიჯი' },
    cards: cards('ge-phone', [
      ['Bank', 'ბანკი', 'Your loan has been pre-approved. You did not apply. We approved it anyway.', 'სესხი წინასწარ დაგიმტკიცდათ. არ მოგითხოვიათ, მაგრამ მაინც.', { kind: 'cash', amount: 150 }],
      ['Tax office', 'საგადასახადო', 'We found a mistake in your return. In your favour. We were surprised too.', 'დეკლარაციაში შეცდომა ვიპოვეთ. თქვენს სასარგებლოდ. ჩვენც გაგვიკვირდა.', { kind: 'cash', amount: 200 }],
      ['Unknown number', 'უცნობი ნომერი', 'Hello, writing about the flat. Still available? I can leave a deposit today.', 'გამარჯობა, ბინაზე გწერთ. აქტუალურია? ბეს დღესვე დავტოვებ.', { kind: 'cash', amount: 100 }],
      ['Pharmacy', 'აფთიაქი', 'You have collected points on your card. Please stop getting ill so often.', 'ბარათზე ქულები დაგიგროვდათ. ასე ხშირად ნუღარ გახდებით ავად.', { kind: 'cash', amount: 50 }],
      ['Airline', 'ავიაკომპანია', 'Your flight was 5 hours late. Compensation has been paid. Please stop writing about the sandwich.', 'რეისი 5 საათით დაგვიანდა. კომპენსაცია ჩაგერიცხათ. სენდვიჩზე ნუღარ მოგვწერთ.', { kind: 'cash', amount: 120 }],
      ['Bank', 'ბანკი', 'You have received a transfer. Reference: "debt". Finally.', 'თანხა ჩაგერიცხათ. დანიშნულება: „ვალი“. როგორც იქნა.', { kind: 'cash', amount: 80 }],
      ['Parking', 'პარკინგი', 'Your car is parked in zone C. Correction: was.', 'თქვენი მანქანა C ზონაში დგას. შესწორება: იდგა.', { kind: 'cash', amount: -100 }],
      ['Fines', 'ჯარიმები', 'You spent 4 seconds in the bus lane. Photo attached. You look good in it.', 'ავტობუსის ზოლში 4 წამი იყავით. ფოტო თან ერთვის. კარგად გამოხვედით.', { kind: 'cash', amount: -50 }],
      ['Mobile operator', 'მობილური ოპერატორი', 'We have switched you to a better plan. The better plan costs more.', 'თქვენი პაკეტი უკეთესით შევცვალეთ. უკეთესი უფრო ძვირია.', { kind: 'cash', amount: -50 }],
      ['Post office', 'ფოსტა', 'Your parcel is worth 301. Customs duty starts at 300.', 'თქვენი ამანათი 301 ლარი ღირს. ბაჟი 300-ს ზემოთ იწყება.', { kind: 'cash', amount: -60 }],
      ['Developer', 'დეველოპერი', 'Your building will be finished in spring. Which spring is being clarified. Until then, you rent.', 'კორპუსი გაზაფხულზე ბარდება. რომელ გაზაფხულზე, დაზუსტდება. მანამდე ქირით ხართ.', { kind: 'cash', amount: -110 }],
      ['Colleague', 'თანამშრომელი', 'We are collecting for a present and I sent everyone your account number. You do not mind, right?', 'საჩუქრისთვის ვაგროვებთ და ყველას შენი ანგარიშის ნომერი გავუგზავნე. ხომ არ გეწყინება?', { kind: 'cashEach', amount: 20 }],
      ['Old classmate', 'კლასელი', 'Could you lend me something for a week? Exactly one week.', 'ერთი კვირით ხომ ვერ მასესხებ? ზუსტად ერთი კვირით.', { kind: 'poorest', amount: 50 }],
      ['Airline', 'ავიაკომპანია', 'Your flight leaves from Kutaisi. You are not in Kutaisi.', 'თქვენი რეისი ქუთაისიდან გადის. თქვენ ქუთაისში არ ხართ.', { kind: 'goto', target: 'airport' }],
      ['Courier', 'კურიერი', 'I am at your building with the parcel. Where are you? Turn round, I will wait five minutes.', 'შენს კორპუსთან ვარ, ამანათი მომაქვს. შენ სად ხარ? მობრუნდი, ხუთ წუთს დაგელოდები.', { kind: 'steps', steps: -3 }],
      ['Accounting', 'ბუღალტერია', 'Salaries are going out today. For those who make it in time.', 'ხელფასები დღეს ირიცხება. ვინც მოასწრებს.', { kind: 'goto', target: 'start' }],
      ['HR', 'HR', 'You have unused holiday. Please do not come in tomorrow.', 'გამოუყენებელი შვებულება დაგიგროვდა. ხვალ არ მოხვიდე.', { kind: 'goto', target: 'holiday' }],
      ['Lift service', 'ლიფტის სამსახური', 'The lift has been repaired. You may test it.', 'ლიფტი შეკეთებულია. შეგიძლიათ, გამოსცადოთ.', { kind: 'stuck' }],
      ['Lift technician', 'ლიფტის ხელოსანი', 'This is my private number. Do not pass it around.', 'ეს ჩემი პირადი ნომერია. სხვას ნუ მისცემ.', { kind: 'freeCard' }],
      ['Bank', 'ბანკი', 'We blocked a suspicious payment and returned the money. It was your gym membership.', 'საეჭვო გადახდა დავბლოკეთ და თანხა დაგიბრუნეთ. ფიტნესკლუბის აბონემენტი იყო.', { kind: 'cash', amount: 70 }],
    ]),
  },
  chat: {
    name: { en: 'Building chat', ka: 'კორპუსის ჩატი' },
    cards: cards('ge-chat', [
      ['Maia, 5th floor', 'მაია, მე-5', 'My carpet fell out of the window. Thank you for carrying it up. I left the money at your door.', 'ფანჯრიდან ხალიჩა გადამივარდა. მადლობა, რომ ამომიტანე. ფული კართან დაგიტოვე.', { kind: 'cash', amount: 50 }],
      ['Admin', 'ადმინი', 'We fixed the roof and there is money left. We are giving it back. No, I am not joking.', 'სახურავი შევაკეთეთ და ფული დაგვრჩა. ვაბრუნებთ. არა, არ ვხუმრობ.', { kind: 'cash', amount: 100 }],
      ['Gio, 2nd floor', 'გიო, მე-2', 'I sold the old sofa from the yard. Turns out it was yours. Half the money is yours too.', 'ეზოში ძველი დივანი იდგა და გავყიდე. თურმე შენი ყოფილა. ნახევარი შენია.', { kind: 'cash', amount: 80 }],
      ['Lela, 8th floor', 'ლელა, მე-8', 'They delivered your parcel to me. I opened it and I like it. I have sent you the money.', 'შენი ამანათი ჩემთან მოიტანეს. გავხსენი და მომეწონა. ფული გადმოგირიცხე.', { kind: 'cash', amount: 60 }],
      ['Zura, 9th floor', 'ზურა, მე-9', 'I put my bike in your half of the basement. A year of rent is on your account, do not look for the key.', 'სარდაფში შენს ადგილზე ველოსიპედი დავდგი. წლის ქირა წინასწარ გადმოგირიცხე, გასაღებს ნუ ეძებ.', { kind: 'cash', amount: 150 }],
      ['Unknown member', 'უცნობი წევრი', 'I sent you money by mistake. You have not spent it, have you?', 'ფული შეცდომით შენთან გადმოვრიცხე. ხომ არ დაგიხარჯავს?', { kind: 'cash', amount: 100 }],
      ['Nana, 7th floor', 'ნანა, მე-7', 'Was it you drilling at eight on Saturday? The group has a fine for that now. You are the first.', 'შაბათს, დილის რვაზე, შენ ბურღავდი? ჯგუფში ამაზე ჯარიმა შემოვიღეთ. პირველი შენ ხარ.', { kind: 'cash', amount: -50 }],
      ['New neighbour', 'ახალი მეზობელი', 'Hello! I was taking down a wall and came out in your kitchen. Shall we split the repair?', 'გამარჯობა! კედელს ვანგრევდი და შენს სამზარეულოში აღმოვჩნდი. შეკეთების ფული შუაზე გავიყოთ?', { kind: 'cash', amount: -80 }],
      ['Admin', 'ადმინი', 'Who has not paid for the lift? The list is short: you.', 'ლიფტის ფული ვის არ გადაუხდია? სია მოკლეა: შენ.', { kind: 'cash', amount: -60 }],
      ['Gio, 2nd floor', 'გიო, მე-2', 'A ball came through my window. It has your surname on it.', 'ფანჯარაში ბურთი შემომივარდა. ბურთს შენი გვარი აწერია.', { kind: 'cash', amount: -100 }],
      ['Downstairs', 'ქვედა მეზობელი', 'Water is coming through my ceiling. It is not raining outside.', 'ჭერიდან წყალი ჩამომდის. გარეთ არ წვიმს.', { kind: 'cash', amount: -120 }],
      ['Nato, 3rd floor', 'ნატო, მე-3', 'Happy birthday! We all chipped in. What do you mean, October?', 'დაბადების დღეს გილოცავთ! ფული ყველამ გადმოგირიცხა. რას ჰქვია, ოქტომბერშია?', { kind: 'cashEach', amount: 20 }],
      ['Sandro, 4th floor', 'სანდრო, მე-4', 'Why did you change the Wi-Fi password? All right, everyone will pay. What is the new one?', 'Wi-Fi-ს პაროლი რატომ შეცვალე? კარგი, ყველანი გადაგიხდით. ახალი რა არის?', { kind: 'cashEach', amount: 15 }],
      ['Admin', 'ადმინი', 'You wrote "this one is on me". Everyone has taken a screenshot.', 'შენ დაწერე: „ამჯერად ჩემზე იყოს“. ყველამ სკრინი გადაიღო.', { kind: 'cashEach', amount: -15 }],
      ['Admin', 'ადმინი', 'We are repainting the facades. There was a vote. You did not answer.', 'ფასადებს ვღებავთ. კენჭისყრა იყო, შენ არ გიპასუხია.', { kind: 'repairs', perFloor: 25, perTower: 100 }],
      ['Levan, 6th floor', 'ლევანი, მე-6', 'Whose car is in my spot? Yours? Move it two spaces forward.', 'ჩემს ადგილზე ვისი მანქანა დგას? შენი? ორი ადგილით წინ გადააყენე.', { kind: 'steps', steps: 2 }],
      ['Keti, 3rd floor', 'ქეთი, მე-3', 'Your cat is at my place, looking at me. We have moved, here is the address.', 'შენი კატა ჩემთან ზის და მიყურებს. ოღონდ გადავედით, მისამართს გიგზავნი.', { kind: 'goto', target: 'random' }],
      ['Admin', 'ადმინი', 'They have cut us off again. Someone should go and ask in person. The vote is over, it is you.', 'ისევ გაგვითიშეს. ვიღაც უნდა მივიდეს და პირადად ჰკითხოს. კენჭისყრა უკვე იყო, შენ მიდიხარ.', { kind: 'goto', target: 'company' }],
      ['Admin', 'ადმინი', 'Who took a sofa into the lift? Now the sofa cannot get out, and neither can you.', 'დივანი ლიფტში ვინ შეიტანა? ახლა არც დივანი გამოდის, არც შენ.', { kind: 'stuck' }],
      ['Temo, 11th floor', 'თემო, მე-11', 'Kick the lift door, bottom left, and it opens. You did not hear it from me.', 'ლიფტის კარს მარცხნივ, ქვემოთ თუ დაარტყამ, იღება. ჩემგან არ გაგიგია.', { kind: 'freeCard' }],
    ]),
  },
};
