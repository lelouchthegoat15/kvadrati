// Quick chat phrases (the `deal` ones double as trade notes) and names for bots.
import type { LocalText } from './types.ts';

export const PHRASES: { id: string; text: LocalText; deal?: boolean }[] = [
  { id: 'available', text: { en: 'Is this still available?', ka: 'აქტუალურია?' }, deal: true },
  { id: 'last-price', text: { en: 'Last price?', ka: 'ბოლო ფასი?' }, deal: true },
  { id: 'dm', text: { en: 'Price in DM', ka: 'ფასი პირადში' }, deal: true },
  { id: 'swap', text: { en: 'Swap?', ka: 'გაცვლა გაინტერესებს?' }, deal: true },
  { id: 'agents', text: { en: 'No agents, please', ka: 'მაკლერებმა არ შემაწუხონ' }, deal: true },
  { id: 'deposit', text: { en: 'I can leave a deposit today', ka: 'ბეს დღესვე დავტოვებ' }, deal: true },
  { id: 'expensive', text: { en: 'A bit expensive', ka: 'ცოტა ძვირია' }, deal: true },
  { id: 'think', text: { en: 'I will think about it', ka: 'მოვიფიქრებ' }, deal: true },
  { id: 'bank', text: { en: 'Which bank are you with?', ka: 'თიბისი თუ საქართველო?' }, deal: true },
  { id: 'tomorrow', text: { en: 'Transferring it tomorrow', ka: 'ხვალ ჩაგირიცხავ' }, deal: true },
  { id: 'roll', text: { en: 'Roll already', ka: 'გააგორე, რა' } },
  { id: 'frozen', text: { en: 'Did it freeze?', ka: 'გაიჭედა?' } },
  { id: 'entrance', text: { en: 'Which entrance?', ka: 'რომელი სადარბაზოა?' } },
  { id: 'happens', text: { en: 'It happens', ka: 'ხდება ხოლმე' } },
  { id: 'nice', text: { en: 'Nicely done', ka: 'კარგი იყო' } },
  { id: 'seen', text: { en: 'Seen', ka: 'ვნახე' } },
];

export const BOT_NAMES: LocalText[] = [
  { en: 'Realtor', ka: 'მაკლერი' },
  { en: 'Courier', ka: 'კურიერი' },
  { en: 'Admin', ka: 'ადმინი' },
  { en: 'Developer', ka: 'დეველოპერი' },
  { en: 'Handyman', ka: 'ხელოსანი' },
  { en: 'Landlord', ka: 'მეპატრონე' },
  { en: 'Tenant', ka: 'მდგმური' },
  { en: 'Security', ka: 'დაცვა' },
  { en: 'Flat 47', ka: 'ბინა 47' },
  { en: 'Ninth floor', ka: 'მეცხრე სართული' },
  { en: 'Unknown number', ka: 'უცნობი ნომერი' },
  { en: 'Parking spot 12', ka: 'პარკინგი 12' },
];
