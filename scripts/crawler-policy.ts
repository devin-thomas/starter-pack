import { createHash } from "node:crypto";

// Google-Extended covers both training and grounding. Limit permission to public curriculum.
export const googleResourcePaths = ["/agent/", "/skills/", "/style/", "/phases/", "/artifacts/", "/setup/", "/prompts/", "/schemas/", "/help/", "/examples/", "/recommendations.json", "/guide.md", "/about.md", "/llms.txt"];
export const googleResourcePolicy = `User-agent: Google-Extended\n${googleResourcePaths.map(path => `Allow: ${path}`).join("\n")}\n`;
// The downloadable Progress Workbench inlines its progress-file validator, whose field paths
// (/phase/status, /method) Google Search read as links and reported as 404s. Search crawling skips
// that download only. The same goes for the npm manifests inside the skill starters and the agent-native
// example: their dependency names (@base-ui/react, node_modules/@scope/pkg) are read as relative links
// and reported as 404s. Search crawling skips those files; Googlebot obeys just this group, so it
// restates Allow: / for everything else.
export const googlebotPolicy = "User-agent: Googlebot\nDisallow: /artifacts/progress-workbench/\nDisallow: /*/package.json$\nDisallow: /*/package-lock.json$\nAllow: /\n";

export function assertSameRobots(actual: string, expected: string) {
  const source = expected.trimEnd();
  const served = actual.trimEnd();
  if (!source || !served.endsWith(source)) throw new Error("Live robots.txt differs from the built source policy.");
  const prefix = served.slice(0, -source.length).trim();
  if (prefix) {
    // Pin the observed provider preamble; even another crawler rule needs review.
    if (createHash("sha256").update(prefix).digest("hex") !== "74cfd1bcd1dede6d233fe5b6005c0f13a339ec087363379a35f5f9d57ed5e42b")
      throw new Error("Unrecognized robots.txt preamble; review the live policy.");
  }
  assertGoogleResourceAccess(actual);
}

export function assertGoogleResourceAccess(robots: string) {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let group: typeof groups[number] | undefined;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const match = line.match(/^(user-agent|allow|disallow)\s*:\s*(.*)$/i);
    if (!match) continue;
    const [, key, value] = match;
    if (key.toLowerCase() === "user-agent") {
      if (!group || group.rules.length) { group = { agents: [], rules: [] }; groups.push(group); }
      group.agents.push(value.toLowerCase());
    } else if (group && value) group.rules.push({ allow: key.toLowerCase() === "allow", path: value });
  }
  const exact = groups.filter(group => group.agents.includes("google-extended"));
  const rules = (exact.length ? exact : groups.filter(group => group.agents.includes("*"))).flatMap(group => group.rules);
  for (const path of [...googleResourcePaths, "/agent/start.md", "/agent/catalog.json", "/agent/phase-1-packet.txt", "/prompts/get-started.txt", "/skills/starter-pack/current/SKILL.md", "/phases/1.md", "/artifacts/progress/README.md", "/artifacts/progress/starter-progress.json", "/schemas/starter-progress.schema.json", "/style/TypeScript.md", "/style/Godot.md", "/style/catalog.json"]) {
    // Our policy is literal. Reject unknown pattern rules for manual review instead of guessing.
    if (rules.some(rule => /[*$]/.test(rule.path))) throw new Error("Review Google-Extended wildcard policy before declaring learner resources reachable.");
    const matched = rules.filter(rule => path.startsWith(rule.path)).sort((a,b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
    if (matched[0] && !matched[0].allow) throw new Error(`Google-Extended is blocked from ${path} by live robots.txt`);
  }
}
