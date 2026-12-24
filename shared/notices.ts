// Paper notices taped to the entrance door. One goes up every 4th round and holds for that round.
import type { LocalText, NoticeEffect } from './types.ts';

export interface NoticeDef { id: string; title: LocalText; text: LocalText; rule: LocalText; effect: NoticeEffect }

export const NOTICE_EVERY = 4;

export const NOTICES: NoticeDef[] = [
  {
    id: 'outage',
    title: { en: 'PLANNED WORKS', ka: 'გეგმიური სამუშაოები' },
    text: { en: 'No water or power from 10:00 to 18:00. Or until we are done.', ka: '10:00-დან 18:00-მდე არც წყალი იქნება და არც დენი. ან სანამ მოვრჩებით.' },
    rule: { en: 'Companies charge nothing this round', ka: 'ამ წრეზე კომპანიები ფულს არ იღებენ' },
    effect: { companies: 0 },
  },
  {
    id: 'flights',
    title: { en: 'EXTRA FLIGHTS', ka: 'დამატებითი რეისები' },
    text: { en: 'Everyone is flying somewhere. The suitcase wheels can be heard on every floor.', ka: 'ყველა სადღაც მიფრინავს. ჩემოდნის ბორბლების ხმა მეცხრეზეც ისმის.' },
    rule: { en: 'Airports charge double this round', ka: 'ამ წრეზე აეროპორტები ორმაგს იღებენ' },
    effect: { airports: 2 },
  },
  {
    id: 'season',
    title: { en: 'HIGH SEASON', ka: 'სეზონი დაიწყო' },
    text: { en: 'Same flat, same sofa, new price.', ka: 'იგივე ბინა, იგივე დივანი, ახალი ფასი.' },
    rule: { en: 'City rent is 50% higher this round', ka: 'ამ წრეზე ქალაქების ქირა 50%-ით მეტია' },
    effect: { rent: 1.5 },
  },
  {
    id: 'cap',
    title: { en: 'RENT CAP', ka: 'ქირა გაიყინა' },
    text: { en: 'Landlords are asked to stay calm.', ka: 'ბინის მეპატრონეებს ვთხოვთ, სიმშვიდე შეინარჩუნონ.' },
    rule: { en: 'City rent is halved this round', ka: 'ამ წრეზე ქალაქების ქირა განახევრებულია' },
    effect: { rent: 0.5 },
  },
  {
    id: 'bonus',
    title: { en: 'THIRTEENTH SALARY', ka: 'მეცამეტე ხელფასი' },
    text: { en: 'Accounting made a mistake and decided not to look into it.', ka: 'ბუღალტერიას შეეშალა და გადაწყვიტა, აღარ ჩაეძიოს.' },
    rule: { en: 'The lap bonus doubles this round', ka: 'ამ წრეზე ბონუსი ორმაგდება' },
    effect: { salary: 2 },
  },
  {
    id: 'cement',
    title: { en: 'CEMENT ON SALE', ka: 'ცემენტი ფასდაკლებით' },
    text: { en: 'Apologies in advance for the drilling.', ka: 'ბურღვისთვის წინასწარ გიხდით ბოდიშს.' },
    rule: { en: 'Building costs half this round', ka: 'ამ წრეზე მშენებლობა ნახევარი ღირს' },
    effect: { build: 0.5 },
  },
  {
    id: 'roof',
    title: { en: 'ROOF FUND', ka: 'სახურავის ფული' },
    text: { en: 'The list of who has not paid is on the ground floor. In large print.', ka: 'ვისაც არ გადაუხდია, სია პირველ სართულზეა გაკრული. დიდი ასოებით.' },
    rule: { en: 'Everyone pays 50', ka: 'ყველა იხდის 50-ს' },
    effect: { cashAll: -50 },
  },
  {
    id: 'refund',
    title: { en: 'HEATING RECALCULATED', ka: 'გათბობა გადაანგარიშდა' },
    text: { en: 'It turns out we all overpaid since 2019.', ka: 'თურმე 2019 წლიდან ყველა ზედმეტს ვიხდიდით.' },
    rule: { en: 'Everyone receives 75', ka: 'ყველა იღებს 75-ს' },
    effect: { cashAll: 75 },
  },
];
