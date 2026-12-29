// Runs the game server (restarts on change) and Vite together.
import { spawn } from 'node:child_process';

const run = (args: string[]) => spawn(process.execPath, args, { stdio: 'inherit' });
const children = [
  run(['--env-file-if-exists=.env.admin', '--watch', 'server/index.ts']),
  run(['node_modules/vite/bin/vite.js', '--host']),
];
process.on('SIGINT', () => children.forEach((c) => c.kill()));
