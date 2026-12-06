// Turns the folder from `pnpm package:win` into a per-user NSIS installer.
// Run on Windows, after package:win. This script is not run on the Mac build.
//
//   pnpm package:win-installer
//
// oneClick, per-user (perMachine false), no elevation, and uninstall keeps the
// data folder. The artifact is `Starter Pack Setup <version>.exe`.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './lib/root.ts';

const config = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8')) as { exeName: string };
const folder = join(root, 'out', `${config.exeName}-win32-x64`);
const exe = join(folder, `${config.exeName}.exe`);
if (!existsSync(exe)) throw new Error(`${exe} is missing. Run "pnpm package:win" on Windows first.`);
const cli = join(root, 'node_modules', 'electron-builder', 'cli.js');
const result = spawnSync(process.execPath, [cli, '--win', 'nsis', '--x64', '--prepackaged', folder, '--config', join(root, 'electron-builder.config.cjs')], {
  cwd: root,
  stdio: 'inherit',
});
if (result.status !== 0) process.exit(result.status ?? 1);
