// The Windows setup is per-user, silent, and does not start the app or delete its data.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const root = path.join(import.meta.dirname, '..');
const require = createRequire(import.meta.url);

test('the NSIS config is a per-user installer that stays quiet', () => {
  const config = require(path.join(root, 'electron-builder.config.cjs')) as {
    appId: string;
    productName: string;
    publish: null;
    executableName: string;
    nsis: Record<string, unknown>;
  };
  assert.equal(config.appId, 'com.uppercut-labs.starter-pack');
  assert.equal(config.productName, 'Starter Pack');
  assert.equal(config.executableName, 'StarterPack');
  assert.equal(config.nsis.oneClick, true);
  assert.equal(config.nsis.perMachine, false);
  assert.equal(config.nsis.allowElevation, false);
  assert.equal(config.nsis.runAfterFinish, false);
  assert.equal(config.nsis.createDesktopShortcut, false);
  assert.equal(config.nsis.createStartMenuShortcut, true);
  assert.equal(config.nsis.shortcutName, 'Starter Pack');
  assert.equal(config.nsis.uninstallDisplayName, 'Starter Pack');
  assert.equal(config.nsis.deleteAppDataOnUninstall, false);
  assert.equal(config.nsis.artifactName, 'Starter Pack Setup ${version}.exe');
  assert.equal(config.publish, null);
});

test('run-as-user can hand the setup exe to Explorer', () => {
  const runner = readFileSync(path.join(root, 'scripts', 'run-as-user.ps1'), 'utf8');
  const installer = readFileSync(path.join(root, 'scripts', 'installer.ps1'), 'utf8');
  assert.match(runner, /'installer'/);
  assert.match(installer, /ArgumentList '\/S'/);
  assert.match(installer, /deleteAppDataOnUninstall|data folder/);
  assert.match(installer, /HKEY_CURRENT_USER/);
  // The uninstall entry's version is checked against package.json, not a number written into the script.
  assert.match(installer, /Join-Path \$root 'package\.json'\) -Raw \| ConvertFrom-Json\)\.version/);
  assert.doesNotMatch(installer, /\d+\.\d+\.\d+/);
});
