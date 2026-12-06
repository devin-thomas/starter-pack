// What the page may ask of the shell. The guided site's pages are the same ones
// the preview serves; the one call it makes is setTheme(theme, true) from its
// theme toggle, when the bridge is there (D-033). The macOS menu commands are
// carried on `app:menu-command`.

export interface Bootstrap {
  platform: 'windows' | 'macos' | 'linux';
  about: { appVersion: string; dataDir: string };
}

export interface DesktopBridge {
  bootstrap(): Promise<Bootstrap>;
  setTheme(theme: 'light' | 'dark', chosen: boolean): void;
  saveState(key: string, json: string): void;
  onMenuCommand(listener: (command: string) => void): () => void;
  setMenuState(enabled: Record<string, boolean>): void;
}
