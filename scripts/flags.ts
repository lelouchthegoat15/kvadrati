// Copies the country flags (flag-icons, MIT) into the static folder.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';

const from = 'node_modules/flag-icons/flags/4x3';
const to = 'client/public/flags';
mkdirSync(to, { recursive: true });
for (const file of readdirSync(from)) {
  if (/^([a-z]{2}|gb-(eng|nir|sct|wls))\.svg$/.test(file)) cpSync(`${from}/${file}`, `${to}/${file}`);
}
