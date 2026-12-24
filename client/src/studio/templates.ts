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
    const list = loadTemplates();
    let name = data.name.slice(0, 40);
    for (let n = 2; list.some((t) => t.name === name); n++) name = `${data.name.slice(0, 36)} ${n}`;
    const template = make(name, settings, recipe);
    return { template, stored: store([template, ...list]) };
  } catch {
    return null;
  }
}
