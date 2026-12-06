/** Rewrites the served copy of each tracked file under public/skills/ whose bytes differ from its git blob. Returns the repository paths it rewrote. */
export function restoreHostedBlobBytes(root: string, outDir: string): string[];
