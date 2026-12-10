// A ref value is a short campaign label such as starter-finish. Anything else, such as an email
// address or token, is dropped with the rest of the query.
const refPattern: RegExp = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

// Keeps the origin and path. The page's own URL may keep a valid ?ref= label; referrers never do.
export function cleanUrl(value: string, keepRef: boolean = false): string {
  try {
    let parsed: URL = new URL(value);
    if (!/^https?:$/.test(parsed.protocol)) return "";
    let clean: string = parsed.origin + parsed.pathname;
    const ref: string | null = keepRef ? parsed.searchParams.get("ref") : null;
    return ref !== null && refPattern.test(ref) ? `${clean}?ref=${ref}` : clean;
  } catch {
    return "";
  }
}

const pageKeys: ReadonlySet<string> = new Set([
  "$current_url",
  "$initial_current_url",
]);
const referrerKeys: ReadonlySet<string> = new Set([
  "$referrer",
  "$initial_referrer",
]);

// Rewrites URL properties in place: page URLs keep only a valid ref, referrers keep no query.
export function cleanUrlProperties(
  properties: Record<string, unknown> | undefined,
): void {
  if (properties === undefined) return;
  for (const [key, value] of Object.entries(properties)) {
    if (typeof value !== "string") continue;
    if (pageKeys.has(key)) properties[key] = cleanUrl(value, true);
    else if (referrerKeys.has(key) && value !== "$direct")
      properties[key] = cleanUrl(value);
  }
}
