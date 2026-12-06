/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.uppercut-labs.starter-pack',
  productName: 'Starter Pack',
  // The packaged exe is StarterPack.exe (app.config.json). Without this, the
  // NSIS shortcut is created for "Starter Pack.exe", which is not installed.
  executableName: 'StarterPack',
  directories: { output: 'out' },
  // No update feed (docs/DECISIONS.md). A GitHub token in the environment would
  // otherwise make electron-builder write latest.yml and then fail, because this
  // package is not the git root.
  publish: null,
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    signAndEditExecutable: false,
  },
  nsis: {
    oneClick: true,
    perMachine: false,
    allowElevation: false,
    // A silent install must not start the app. The default would open a window
    // on the owner's desktop with no --no-activate.
    runAfterFinish: false,
    createDesktopShortcut: false,
    createStartMenuShortcut: true,
    shortcutName: 'Starter Pack',
    uninstallDisplayName: 'Starter Pack',
    deleteAppDataOnUninstall: false,
    artifactName: 'Starter Pack Setup ${version}.exe',
  },
};
