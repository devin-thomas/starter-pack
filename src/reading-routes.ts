import { phase1Steps, stepPath } from "./flow.ts";
import { phaseFinishPath, phasePath } from "./phase-flow.ts";
import { phaseSteps } from "./phase-steps.ts";

export const staticRoutes: readonly string[] = [
  "/",
  ...phase1Steps.map((step) => stepPath(step.key)),
  "/start/finish",
  ...phaseSteps.map((step) => phasePath(step.phase, step.key)),
  phaseFinishPath(2),
  phaseFinishPath(3),
  "/guide",
  "/style",
  "/style/TypeScript",
  "/style/Godot",
  "/style/Kotlin",
  "/style/React-TypeScript",
  "/style/Python",
  "/style/Swift-SwiftUI",
  "/style/JavaScript",
  "/style/Dart-Flutter",
  "/style/Rust",
  "/style/C",
  "/style/Cpp",
  "/phases/1",
  "/phases/2",
  "/phases/2/planning",
  "/phases/3",
  "/phases/3/agent-ready-website",
  "/phases/3/agent-cli",
  "/phases/3/agent-api",
  "/recommendations",
  "/resources",
  "/artifacts",
  "/about",
  "/contact",
  "/help/cloudflare-iphone",
];

export function readingRoutes(slugs: readonly string[]): readonly string[] {
  return [
    ...staticRoutes,
    "/skills",
    "/skills/recommendations",
    ...slugs.map((slug: string): string => `/skills/${slug}`),
  ];
}
