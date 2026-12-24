// Everything on the world map that is not a country: corners, companies, taxes, cards, building levels.
import type {
  BoardRecipe, CardDef, CardEffect, CornerId, ImageRef, LocalText, PlaceDef, TaxDef,
} from '../types.ts';

const art = (id: string): ImageRef => ({ type: 'art', id });

export const CORNERS: Record<CornerId, { name: LocalText; image: ImageRef }> = {
  start: { name: { en: 'Start', ka: 'სტარტი' }, image: art('start') },
  lift: { name: { en: 'Stuck in the lift', ka: 'ლიფტში გაიჭედე' }, image: art('lift') },
  holiday: { name: { en: 'Day off', ka: 'შვებულება' }, image: art('holiday') },
  goToLift: { name: { en: 'Take the lift', ka: 'ლიფტით ასვლა' }, image: art('goToLift') },
};

const company = (id: string, en: string, ka: string, noteEn: string, noteKa: string): PlaceDef => ({
  id: `co-${id}`, name: { en, ka }, note: { en: noteEn, ka: noteKa }, image: art(id),
});

export const WORLD_COMPANIES: PlaceDef[] = [
  company('power', 'Power company', 'ელექტროკომპანია',
    'The bill arrives even when the power does not.', 'დენი შეიძლება არ მოვიდეს. ქვითარი მოვა.'),
  company('water', 'Water company', 'წყალმომარაგება',
    'Hot water is a separate conversation.', 'ცხელ წყალზე ცალკე ვილაპარაკოთ.'),
  company('internet', 'Internet provider', 'ინტერნეტი',
    'Up to 100 Mbps. Read the "up to" again.', '100 მბიტ/წმ-მდე. „მდე“ კიდევ ერთხელ წაიკითხე.'),
  company('parking', 'City parking', 'ქალაქის პარკინგი',
    'The first 15 minutes are free. Finding a space takes 20.', 'პირველი 15 წუთი უფასოა. ადგილის პოვნას 20 სჭირდება.'),
  company('elevator', 'Lift service', 'ლიფტის სერვისი',
    'Last inspection: date illegible.', 'ბოლო შემოწმება: თარიღი არ იკითხება.'),
  company('gas', 'Gas company', 'გაზის კომპანია',
    'We will come between 9:00 and 18:00. Be at home.', 'მოვალთ 9:00-დან 18:00-მდე. სახლში იყავი.'),
  company('parcel', 'Parcel delivery', 'ამანათების კომპანია',
    'We rang. You were not in. You were in.', 'დავრეკეთ, სახლში არ იყავი. სახლში იყავი.'),
  company('security', 'Security company', 'დაცვის კომპანია',
    'Forty cameras. One of them is connected.', 'ორმოცი კამერა. ჩართულია ერთი.'),
];

export const WORLD_TAXES: TaxDef[] = [
  { id: 'income-tax', name: { en: 'Income tax', ka: 'საშემოსავლო' }, mode: 'percent', amount: 10 },
  {
    id: 'service-fee', name: { en: 'Service fee', ka: 'მომსახურება' },
    note: { en: 'For your convenience.', ka: 'შენივე კომფორტისთვის.' }, mode: 'flat', amount: 75,
  },
];

export const WORLD_LEVELS: LocalText[] = [
  { en: 'First floor', ka: 'პირველი სართული' },
  { en: 'Second floor', ka: 'მეორე სართული' },
  { en: 'Third floor', ka: 'მესამე სართული' },
  { en: 'Fourth floor', ka: 'მეოთხე სართული' },
  { en: 'Tower', ka: 'კოშკი' },
];

const card = (
  id: string, effect: CardEffect, from: [en: string, ka: string], text: [en: string, ka: string],
): CardDef => ({
  id, from: { en: from[0], ka: from[1] }, text: { en: text[0], ka: text[1] }, effect,
});
const cash = (amount: number): CardEffect => ({ kind: 'cash', amount });

const PHONE: CardDef[] = [
  card('w-p-transfer', cash(100), ['Bank', 'ბანკი'], [
    'Transfer received. Purpose: "as agreed". The sender asks you not to call.',
    'ჩაგერიცხა თანხა. დანიშნულება: „როგორც შევთანხმდით“. ვისთან, არ წერია.',
  ]),
  card('w-p-refund', cash(120), ['Tax office', 'საგადასახადო'], [
    'We recalculated your declaration. The mistake was ours. This message cannot be forwarded.',
    'შენი დეკლარაცია გადავამოწმეთ. შეცდომა ჩვენი ყოფილა. ამას მეორედ აღარ დავწერთ.',
  ]),
  card('w-p-bonus', cash(200), ['HR', 'HR'], [
    'Your bonus has been approved. The team pizza has been cancelled.',
    'ბონუსი დაგიმტკიცდა. გუნდური პიცა გაუქმდა.',
  ]),
  card('w-p-kettle', cash(50), ['Online shop', 'ონლაინ მაღაზია'], [
    'Refund issued. Please keep the kettle. Sending it back costs more than the kettle.',
    'თანხა დაგიბრუნეთ. ჩაიდანი დაიტოვე, უკან გამოგზავნა უფრო ძვირი ჯდება.',
  ]),
  card('w-p-delay', cash(150), ['Flight claims', 'რეისის კომპენსაცია'], [
    'Your flight was three hours late. Your compensation was two years late. It is here.',
    'შენმა რეისმა სამი საათით დაიგვიანა, კომპენსაციამ ორი წლით. ჩაირიცხა.',
  ]),
  card('w-p-gym', cash(-70), ['Gym', 'ფიტნესკლუბი'], [
    'Your membership has been renewed automatically. Last visit: February.',
    'აბონემენტი ავტომატურად განახლდა. ბოლო ვიზიტი: თებერვალი.',
  ]),
  card('w-p-suitcase', cash(-60), ['Airline', 'ავიაკომპანია'], [
    'Your seat is confirmed. Your suitcase needs a ticket of its own.',
    'შენი ადგილი დადასტურებულია. ჩემოდანს ცალკე ბილეთი სჭირდება.',
  ]),
  card('w-p-parking', cash(-50), ['Parking', 'პარკინგი'], [
    'Your free time ended one minute ago. The fine was issued two minutes ago.',
    'უფასო დრო ერთი წუთის წინ ამოგეწურა. ჯარიმა ორი წუთის წინ გამოიწერა.',
  ]),
  card('w-p-plan', cash(-50), ['Mobile operator', 'მობილური ოპერატორი'], [
    'Good news about your plan: it has a new name. The new price is already active.',
    'შენი ტარიფი გაუმჯობესდა: ახალი სახელი ჰქვია. ახალი ფასი უკვე მოქმედებს.',
  ]),
  card('w-p-dentist', cash(-150), ['Dentist', 'სტომატოლოგი'], [
    'Reminder: tomorrow at 9:00 we finish what we started. Payment in advance.',
    'შეგახსენებთ: ხვალ 9:00-ზე ვასრულებთ, რაც დავიწყეთ. გადახდა წინასწარ.',
  ]),
  card('w-p-split', { kind: 'cashEach', amount: 25 }, ['Bill splitter', 'ანგარიშის გამყოფი'], [
    'Friday\'s dinner: everyone has finally paid you back. It took nine reminders.',
    'პარასკევის ვახშამი: როგორც იქნა, ყველამ გადმოგირიცხა. ცხრა შეხსენება დასჭირდა.',
  ]),
  card('w-p-inspector', { kind: 'repairs', perFloor: 25, perTower: 100 }, ['Building inspection', 'ტექზედამხედველობა'], [
    'We inspected your buildings. The list of defects did not fit into one message (1/7).',
    'შენი შენობები შევამოწმეთ. ხარვეზების სია ერთ შეტყობინებაში არ ჩაეტია (1/7).',
  ]),
  card('w-p-payroll', { kind: 'goto', target: 'start' }, ['Accounting', 'ბუღალტერია'], [
    'Salaries are ready. The system is down, so please come in person.',
    'ხელფასი მზადაა. სისტემა გათიშულია, პირადად უნდა მოხვიდე.',
  ]),
  card('w-p-gate', { kind: 'goto', target: 'airport' }, ['Airline', 'ავიაკომპანია'], [
    'Your gate has changed. It is now at a different airport.',
    'შენი გასასვლელი შეიცვალა. ახლა სხვა აეროპორტშია.',
  ]),
  card('w-p-navigator', { kind: 'steps', steps: -3 }, ['Navigator', 'ნავიგატორი'], [
    'You have passed your destination. Turn around when possible.',
    'დანიშნულების ადგილს გასცდი. შეძლებისდაგვარად მობრუნდი.',
  ]),
  card('w-p-courier', { kind: 'steps', steps: 2 }, ['Courier', 'კურიერი'], [
    'I am downstairs. Not at your building, two further on. Come out, please.',
    'ქვემოთ ვარ. ოღონდ შენს კორპუსთან კი არა, ორით იქით. გამოდი რა.',
  ]),
  card('w-p-stuck', { kind: 'stuck' }, ['Lift, automatic message', 'ლიფტი, ავტომატური შეტყობინება'], [
    'Weight limit exceeded by one shopping bag. Please remain calm between the floors.',
    'დასაშვებ წონას ერთი პარკით გადააჭარბე. სართულებს შორის სიმშვიდე შეინარჩუნე.',
  ]),
  card('w-p-technician', { kind: 'freeCard' }, ['Lift technician', 'ლიფტის ხელოსანი'], [
    'Saved your number. Call me next time.',
    'შენი ნომერი ჩავიწერე. მეორედ რომ გაიჭედები, პირდაპირ მე დამირეკე.',
  ]),
];

const CHAT: CardDef[] = [
  card('w-c-overpaid', cash(80), ['Treasurer', 'მოლარე'], [
    'I counted the cleaning money again. We owe one flat a refund. The others need not read this.',
    'დასუფთავების ფული თავიდან დავთვალე. ერთ ბინას ზედმეტი გადაუხდია, ვუბრუნებ. დანარჩენებმა ნუ წაიკითხავთ.',
  ]),
  card('w-c-envelope', cash(100), ['Marta, 2nd floor', 'მარიამი, მე-2 სართული'], [
    'Whose envelope was in the lift? You answered before I finished typing, so it is yours.',
    'ლიფტში კონვერტი ვის დარჩა? სანამ დავწერდი, შენ უკვე მიპასუხე. ესე იგი, შენია.',
  ]),
  card('w-c-antenna', cash(150), ['Management', 'ამხანაგობა'], [
    'The antenna on the roof now pays rent. Every flat gets a share. The signal is still bad.',
    'სახურავის ანტენა უკვე ქირას იხდის. ყველა ბინას თავისი წილი ერგება. კავშირი ისევ ცუდია.',
  ]),
  card('w-c-film', cash(200), ['Film crew', 'გადამღები ჯგუფი'], [
    'We would like to rent your kitchen for one day. We need something from 1987.',
    'შენი სამზარეულო ერთი დღით გვინდა ვიქირაოთ. ზუსტად ასეთი გვჭირდება, 1987 წლის.',
  ]),
  card('w-c-alarm', cash(-50), ['Anna, 4th floor', 'ანა, მე-4 სართული'], [
    'Your car alarm screamed all night. I am sending you the bill for my earplugs.',
    'შენი მანქანის სიგნალიზაცია მთელი ღამე კიოდა. ყურის საცობების ჩეკს გიგზავნი.',
  ]),
  card('w-c-ceiling', cash(-150), ['Tom, 3rd floor', 'თორნიკე, მე-3 სართული'], [
    'Water is coming through my ceiling. My ceiling is your floor.',
    'ჭერიდან წყალი ჩამომდის. ჩემი ჭერი შენი იატაკია.',
  ]),
  card('w-c-cleaning', cash(-50), ['Treasurer', 'მოლარე'], [
    'Two flats have not paid for cleaning. One is empty. The other is reading this.',
    'დასუფთავების ფული ორ ბინას არ გადაუხდია. ერთი ცარიელია. მეორე ახლა ამას კითხულობს.',
  ]),
  card('w-c-camera', cash(-100), ['Iris, 1st floor', 'ია, პირველი სართული'], [
    'To whoever scratched the white car and left: the yard has a camera now. Nice jacket.',
    'ვინც თეთრი მანქანა გაკაწრა და წავიდა: ეზოში უკვე კამერა გვაქვს. კარგი ქურთუკია.',
  ]),
  card('w-c-bulb', { kind: 'cashEach', amount: 20 }, ['Admin', 'ადმინი'], [
    'Everyone has paid you for the light bulb on the stairs. Nobody has asked what a bulb costs.',
    'სადარბაზოს ნათურის ფული ყველამ შენ ჩაგაბარა. ნათურა რა ღირს, არავის უკითხავს.',
  ]),
  card('w-c-coffee', { kind: 'cashEach', amount: -15 }, ['Rita, 6th floor', 'რუსა, მე-6 სართული'], [
    'You wrote "coffee is on me" in the wrong chat. We are all downstairs.',
    '„ყავაზე მე გეპატიჟებით“ სხვა ჩატში გინდოდა, მგონი. უკვე ყველა ქვემოთ ვართ.',
  ]),
  card('w-c-poll', { kind: 'poorest', amount: 50 }, ['Admin', 'ადმინი'], [
    'One neighbour is short of money this month. We held a poll. You are helping.',
    'ერთ მეზობელს ამ თვეში უჭირს. გამოკითხვა ჩავატარეთ. შენ ეხმარები.',
  ]),
  card('w-c-meters', { kind: 'goto', target: 'company' }, ['Management', 'ამხანაგობა'], [
    'Your meter reading was not accepted. They want to hear it from you, at the counter.',
    'შენი მრიცხველის ჩვენება არ მიიღეს. ადგილზე მისვლას ითხოვენ, რიგით.',
  ]),
  card('w-c-cat', { kind: 'goto', target: 'random' }, ['Nina, 8th floor', 'ნინი, მე-8 სართული'], [
    'Could you feed the cat today? We have moved, I will send the address.',
    'დღეს კატას ხომ ვერ აჭმევ? ოღონდ გადავედით, მისამართს მოგწერ.',
  ]),
  card('w-c-lake', { kind: 'goto', target: 'holiday' }, ['Oskar, 5th floor', 'ოთო, მე-5 სართული'], [
    'No water until Monday. We are leaving town, there is one seat in the car.',
    'ორშაბათამდე წყალი არ იქნება. ქალაქიდან გავდივართ, მანქანაში ერთი ადგილია.',
  ]),
  card('w-c-door', { kind: 'steps', steps: -3 }, ['Admin', 'ადმინი'], [
    'Whoever just left: the front door is open again. Please go back and close it.',
    'ვინც ახლა გავიდა: სადარბაზოს კარი ისევ ღიაა. დაბრუნდი და მიხურე.',
  ]),
  card('w-c-lift', { kind: 'stuck' }, ['Peter, 10th floor', 'პეტრე, მე-10 სართული'], [
    'Is the lift working? Could someone ride it and check? You are closest.',
    'ლიფტი მუშაობს? იქნებ ვინმე ჩაჯდეს და შეამოწმოს. შენ ყველაზე ახლოს ხარ.',
  ]),
  card('w-c-key', { kind: 'freeCard' }, ['Caretaker', 'კომენდანტი'], [
    'The spare lift key is under the flowerpot. Delete this after reading.',
    'ლიფტის სათადარიგო გასაღები ქოთნის ქვეშ დევს. წაიკითხე და წაშალე.',
  ]),
  card('w-c-yard', cash(120), ['Admin', 'ადმინი'], [
    'I asked who would clear the yard. Seen by 64, done by you. So the money is yours.',
    'ვიკითხე, ეზოს ვინ დაასუფთავებს-მეთქი. ნახა 64-მა, დაასუფთავე მარტო შენ. ფულიც შენია.',
  ]),
];

export const WORLD_DECKS: BoardRecipe['decks'] = {
  phone: { name: { en: 'Message', ka: 'მესიჯი' }, cards: PHONE },
  chat: { name: { en: 'Building chat', ka: 'კორპუსის ჩატი' }, cards: CHAT },
};
