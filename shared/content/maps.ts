// The built-in boards. The first one is the default for a new room.
import { GROUP_COLORS } from '../board.ts';
import type { BoardRecipe, GroupDef, ImageRef, PlaceDef } from '../types.ts';
import { COUNTRIES, countryAirport, countryGroup } from './countries.ts';
import {
  GEORGIA_AIRPORTS, GEORGIA_COMPANIES, GEORGIA_DECKS, GEORGIA_LEVELS, GEORGIA_REGIONS, GEORGIA_TAXES,
  TBILISI_DISTRICTS, TBILISI_STATIONS,
} from './georgia.ts';
import { CORNERS, WORLD_COMPANIES, WORLD_DECKS, WORLD_LEVELS, WORLD_TAXES } from './world.ts';

const cover = (id: string): ImageRef => ({ type: 'art', id });
const country = (code: string) => COUNTRIES.find((c) => c.code === code)!;

/** Country codes, cheapest first. A board holds more cities than a short row has room for: see `fitRecipe`. */
const sets = (codes: string, cities: number): GroupDef[] =>
  codes.split(' ').map((c, i) => countryGroup(country(c), GROUP_COLORS[i], cities));
const airports = (codes: string): PlaceDef[] => codes.split(' ').map((c) => countryAirport(country(c)));

const WORLD = {
  v: 1, region: 'world', companies: WORLD_COMPANIES.slice(0, 3), taxes: WORLD_TAXES,
  corners: CORNERS, decks: WORLD_DECKS, levels: WORLD_LEVELS,
} as const;
const GEORGIA = {
  v: 1, region: 'georgia', taxes: GEORGIA_TAXES, corners: CORNERS, decks: GEORGIA_DECKS, levels: GEORGIA_LEVELS,
} as const;

export const MAPS: BoardRecipe[] = [
  {
    ...WORLD, id: 'world', name: { en: 'World', ka: 'მსოფლიო' }, image: cover('m-world'),
    groups: sets('vn eg mx ge tr es kr jp ch', 4), airports: airports('pl tr ae gb'),
  },
  {
    ...GEORGIA, id: 'georgia', name: { en: 'Georgia', ka: 'საქართველო' }, image: cover('m-georgia'),
    groups: GEORGIA_REGIONS, airports: GEORGIA_AIRPORTS.slice(0, 4), companies: GEORGIA_COMPANIES.slice(0, 3),
  },
  {
    ...GEORGIA, id: 'tbilisi', name: { en: 'Tbilisi', ka: 'თბილისი' }, image: cover('m-tbilisi'),
    groups: TBILISI_DISTRICTS, airports: TBILISI_STATIONS.slice(0, 4), companies: [GEORGIA_COMPANIES[1], GEORGIA_COMPANIES[3], GEORGIA_COMPANIES[4]],
  },
  {
    ...WORLD, id: 'grand', name: { en: 'Grand tour', ka: 'დიდი ტური' }, image: cover('m-grand'),
    groups: sets('ma vn pe eg gr mx ge tr it au kr us', 3), airports: airports('nl tr ae jp us'),
    companies: WORLD_COMPANIES.slice(0, 4),
  },
  {
    ...WORLD, id: 'blitz', name: { en: 'Blitz', ka: 'ბლიცი' }, image: cover('m-blitz'),
    // Pairs only: everything is sold after a few rounds.
    groups: sets('ge in pt br th no ca nz nl is ae', 2), airports: airports('ge fr th ca ae'),
    companies: WORLD_COMPANIES.slice(0, 4),
  },
];
