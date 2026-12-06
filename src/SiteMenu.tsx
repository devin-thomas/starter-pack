import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { DownloadIcon, MenuIcon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type Theme = "dark" | "light";
export const themeStorageKey = "starter-pack.theme";

function currentTheme(): Theme {
  return document.documentElement.dataset["theme"] === "light"
    ? "light"
    : "dark";
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  // Switch every colour at once: no per-control colour fades during the swap.
  root.dataset["themeSwitching"] = "";
  root.dataset["theme"] = theme;
  requestAnimationFrame((): void => {
    requestAnimationFrame((): void => {
      delete root.dataset["themeSwitching"];
    });
  });
  document
    .querySelector('meta[name="color-scheme"]')
    ?.setAttribute("content", theme);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "light" ? "#fbfcfd" : "#111419");
}

/** The desktop app's bridge (desktop/src/bridge.ts), present only in the app. */
type DesktopShell = {
  readonly setTheme?: (theme: Theme, chosen: boolean) => void;
};

/**
 * Tells the desktop app about a pick, so it saves it as the person's own and
 * repaints the window frame. The app names its saved theme in the address on
 * every start, which public/theme-boot.js defers to, so a pick kept only in
 * this page's storage would be lost on the next start. A browser has no bridge.
 */
function tellDesktop(theme: Theme): void {
  const shell = (window as { desktop?: DesktopShell }).desktop;
  shell?.setTheme?.(theme, true);
}

/**
 * Dark is the default. Light is only ever a person's own pick, kept in this
 * browser. public/theme-boot.js applies a saved pick before the first paint.
 */
export function ThemeToggle(): ReactElement {
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect((): void => setTheme(currentTheme()), []);
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="theme-toggle"
      aria-label={
        next === "light" ? "Use the light theme" : "Use the dark theme"
      }
      onClick={(): void => {
        applyTheme(next);
        try {
          if (next === "light") localStorage.setItem(themeStorageKey, "light");
          else localStorage.removeItem(themeStorageKey);
        } catch {
          // Storage can be blocked; the pick still applies to this page.
        }
        tellDesktop(next);
        setTheme(next);
      }}
    >
      {theme === "dark" ? (
        <SunIcon aria-hidden="true" />
      ) : (
        <MoonIcon aria-hidden="true" />
      )}
    </Button>
  );
}

type SiteMenuProps = {
  links: readonly (readonly [href: string, label: string])[];
  current: string;
};

/** Every site destination in one menu: the header's only navigation on a phone. */
export function SiteMenu({ links, current }: SiteMenuProps): ReactElement {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" className="site-menu-trigger">
          <MenuIcon aria-hidden="true" />
          Menu
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="site-menu w-56 data-open:duration-150 data-closed:duration-100"
      >
        {links.map(
          ([href, label]): ReactElement => (
            <DropdownMenuItem key={href} asChild>
              <a
                href={href}
                aria-current={current === href ? "page" : undefined}
              >
                {label}
              </a>
            </DropdownMenuItem>
          ),
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/prompts/get-started.txt" download>
            <DownloadIcon aria-hidden="true" />
            Download prompt (.txt)
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
