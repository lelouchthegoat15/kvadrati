// Airports, companies and taxes: three times the same list, the same cards and the same sheet.
import { COUNTRIES, countryAirport } from '../../../shared/content/countries.ts';
import { GEORGIA_AIRPORTS, GEORGIA_COMPANIES, GEORGIA_TAXES, TBILISI_STATIONS } from '../../../shared/content/georgia.ts';
import { WORLD_COMPANIES, WORLD_TAXES } from '../../../shared/content/world.ts';
import type { ImageRef, LocalText, PlaceDef, TaxDef } from '../../../shared/types.ts';

export type PlaceKind = 'airport' | 'company' | 'tax';
type Place = PlaceDef | TaxDef;

interface Kind {
  key: 'airports' | 'companies' | 'taxes';
  ready: Place[];
  /** What the board shows when it has no picture of its own. */
  image: (place: Partial<TaxDef>) => ImageRef;
  /** A new one, complete but for its id. */
  fresh: Omit<PlaceDef, 'id'> | Omit<TaxDef, 'id'>;
  words: Record<'title' | 'many' | 'add' | 'make' | 'under' | 'name', LocalText>;
}

const art = (id: string): ImageRef => ({ type: 'art', id });

const KINDS: Record<PlaceKind, Kind> = {
  airport: {
    key: 'airports', image: () => art('airport'), ready: [...GEORGIA_AIRPORTS, ...TBILISI_STATIONS, ...COUNTRIES.map(countryAirport)],
    fresh: { name: { en: 'New airport', ka: 'ახალი აეროპორტი' }, image: art('airport') },
    words: {
      title: { en: 'Airports and stations', ka: 'აეროპორტები და სადგურები' }, many: { en: 'airports', ka: 'აეროპორტი დაფაზე' }, add: { en: 'Add an airport', ka: 'აეროპორტის დამატება' },
      make: { en: 'Make your own airport', ka: 'შექმენი შენი აეროპორტი' }, under: { en: 'Or a station, a port, a bus stop', ka: 'ან სადგური, პორტი, გაჩერება' }, name: { en: 'Name of the airport', ka: 'აეროპორტის სახელი' },
    },
  },
  company: {
    key: 'companies', image: () => art('power'), ready: [...GEORGIA_COMPANIES, ...WORLD_COMPANIES],
    fresh: { name: { en: 'New company', ka: 'ახალი კომპანია' }, image: art('security') },
    words: {
      title: { en: 'Companies', ka: 'კომპანიები' }, many: { en: 'companies', ka: 'კომპანია დაფაზე' }, add: { en: 'Add a company', ka: 'კომპანიის დამატება' },
      make: { en: 'Make your own company', ka: 'შექმენი შენი კომპანია' }, under: { en: 'With your name and picture', ka: 'შენი სახელით და სურათით' }, name: { en: 'Name of the company', ka: 'კომპანიის სახელი' },
    },
  },
  tax: {
    key: 'taxes', image: (t) => art(t.mode === 'percent' ? 'tax' : 'fee'), ready: [...GEORGIA_TAXES, ...WORLD_TAXES],
    fresh: { name: { en: 'New tax', ka: 'ახალი გადასახადი' }, mode: 'flat', amount: 100 },
    words: {
      title: { en: 'Taxes', ka: 'გადასახადები' }, many: { en: 'taxes', ka: 'გადასახადი დაფაზე' }, add: { en: 'Add a tax', ka: 'გადასახადის დამატება' },
      make: { en: 'Make your own tax', ka: 'შექმენი შენი გადასახადი' }, under: { en: 'For anything you like', ka: 'რაზეც გინდა' }, name: { en: 'Name of the tax', ka: 'გადასახადის სახელი' },
    },
  },
};
export const kindOf = (kind: PlaceKind) => KINDS[kind];
export const PRICE = { airport: 200, company: 150 };
