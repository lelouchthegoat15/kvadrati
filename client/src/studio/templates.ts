// Saved room templates (rules + board). They live in this browser and can be moved around as files.
import { cleanRecipe, cleanSettings } from '../../../shared/validate.ts';
import { read } from '../store.ts';
import { uid } from './draft.ts';
import { DEFAULT_SETTINGS, type BoardRecipe, type GameSettings, type Template } from '../../../shared/types.ts';

const KEY = 'kv.templates';

export const loadTemplates = (): Template[] => JSON.parse(read('templates') ?? '[]');
/** False when the browser has no room left (many large pictures). */
function store(list: Template[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

const make = (name: string, settings: GameSettings, recipe: BoardRecipe): Template => ({ id: uid(), name, savedAt: Date.now(), settings, recipe });

/** This name, or with a number where there is a template of that name already. */
export function freeName(name: string) {
  const taken = loadTemplates().map((t) => t.name);
  let free = name.slice(0, 40);
  for (let n = 2; taken.includes(free); n++) free = `${name.slice(0, 36)} ${n}`;
  return free;
}

/** Where a board goes that is saved without being asked: to its own older version, and never over another board of the same name. `ids`: those it had. */
export const nameFor = (name: string, ids: string[]) =>
  loadTemplates().find((t) => ids.includes(t.recipe.id) && (t.name === name || t.name.startsWith(`${name.slice(0, 36)} `)))?.name ?? freeName(name);

/** Saving under an existing name replaces that template. */
export const saveTemplate = (name: string, settings: GameSettings, recipe: BoardRecipe) =>
  store([make(name, settings, recipe), ...loadTemplates().filter((t) => t.name !== name)]);

export const deleteTemplate = (id: string) => store(loadTemplates().filter((t) => t.id !== id));

export function exportTemplate(template: Template) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(template)], { type: 'application/json' }));
  link.download = `${template.name}.kvadrati.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Reads an exported file and saves it under a free name. Null when the file is not a valid template. */
export async function importTemplate(file: File): Promise<{ template: Template; stored: boolean } | null> {
  try {
    const data = JSON.parse(await file.text()) as Template;
    const recipe = cleanRecipe(data.recipe);
    if (!recipe || typeof data.name !== 'string') return null;
    const settings = { ...DEFAULT_SETTINGS, ...cleanSettings(data.settings) };
    const template = make(freeName(data.name), settings, recipe);
    return { template, stored: store([template, ...loadTemplates()]) };
  } catch {
    return null;
  }
}
