// Copies the repository site build into dist/site so the packager can include it.
// Development serves ../dist directly (electron/main.ts). Packaging reads dist/site.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './lib/root.ts';

const from = join(root, '..', 'dist');
const index = join(from, 'index.html');
if (!existsSync(index)) throw new Error(`${index} is missing. Run the repository "npm run build" first.`);
const to = join(root, 'dist', 'site');
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`staged site: ${to}`);
