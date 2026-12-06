import skillManifest from "../content/skills/manifest.json" with { type: "json" };
import { readingRoutes } from "./reading-routes.ts";

/** The file Cloudflare's 404-page handling serves, and the file the desktop app serves for a missing path. */
export const notFoundFile: string = "/404.html";

type ManifestSkill = (typeof skillManifest.skills)[number];

/** Every human page route, in the same order the Worker has always built them. */
export function guidedRoutes(): readonly string[] {
  return readingRoutes(
    skillManifest.skills
      .filter(
        (skill: ManifestSkill): boolean =>
          skill.public && !skill.recommendationOnly,
      )
      .map((skill: ManifestSkill): string => skill.slug),
  );
}

/** The HTML file a reading route is stored as. */
export function pageFileForRoute(route: string): string {
  return route === "/" ? "/index.html" : `${route}.html`;
}

/** The addresses that all serve one reading route: the path, its `.html` file, and a trailing slash. */
export function routeAliases(route: string): readonly string[] {
  return [
    ...new Set<string>([
      route,
      pageFileForRoute(route),
      route === "/" ? "/" : `${route}/`,
    ]),
  ];
}

function routeMap(routes: readonly string[]): ReadonlyMap<string, string> {
  return new Map<string, string>(
    routes.flatMap((route: string): readonly (readonly [string, string])[] =>
      routeAliases(route).map((alias: string): readonly [string, string] => [
        alias,
        route,
      ]),
    ),
  );
}

/** The reading route a pathname is an alias of, or undefined when it is not a page. */
export function canonicalRoute(
  pathname: string,
  routes: readonly string[] = guidedRoutes(),
): string | undefined {
  return routeMap(routes).get(pathname);
}

/**
 * The workbench is a directory of files. Its own address, with or without a
 * trailing slash, is the index. The index file itself is a static file.
 */
export function workbenchIndexFile(pathname: string): string | undefined {
  if (
    pathname === "/artifacts/progress-workbench" ||
    pathname === "/artifacts/progress-workbench/"
  ) {
    return "/artifacts/progress-workbench/index.html";
  }
  return undefined;
}

export type SiteFile = {
  readonly file: string;
  readonly status: 200 | 404;
};

/**
 * The file under the built site that a pathname serves.
 * `exists` reports whether that exact file is in the build. A reading route
 * and the workbench index do not consult it. Anything else is served as
 * itself when the file is there, and as the 404 page when it is not.
 */
export function resolveSitePath(
  pathname: string,
  exists: (file: string) => boolean,
  routes: readonly string[] = guidedRoutes(),
): SiteFile {
  const bench: string | undefined = workbenchIndexFile(pathname);
  if (bench !== undefined) return { file: bench, status: 200 };
  const route: string | undefined = canonicalRoute(pathname, routes);
  if (route !== undefined)
    return { file: pageFileForRoute(route), status: 200 };
  if (exists(pathname)) return { file: pathname, status: 200 };
  return { file: notFoundFile, status: 404 };
}

/** What the desktop app does with a path before it looks for a file. */
export type DesktopApi = "forward" | "missing" | "not-api";

/**
 * Chat and feedback are forwarded to the hosted site. Every other `/api`
 * path, `/mcp` and the OAuth endpoints answer 404 in the app.
 */
export function desktopApi(pathname: string): DesktopApi {
  if (pathname === "/api/chat" || pathname === "/api/feedback")
    return "forward";
  if (
    pathname === "/mcp" ||
    pathname.startsWith("/mcp/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/oauth/") ||
    pathname.startsWith("/.well-known/oauth")
  ) {
    return "missing";
  }
  return "not-api";
}
