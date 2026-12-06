// The deploy stamp says which commit and which Workers Builds build produced
// the files a Worker serves. The build writes it to dist/deploy.json, so
// anyone can fetch /deploy.json from the preview and compare it with the merge
// commit and the build ID that Workers Builds reports on that commit.

import { execFileSync } from "node:child_process";

export type DeployStamp = {
  readonly commit: string;
  readonly branch: string | null;
  /** The Workers Builds build UUID, or "local" for a build made elsewhere. */
  readonly build: string;
};

const sha = /^[0-9a-f]{40}$/;

export function deployStamp(
  env: Readonly<Record<string, string | undefined>>,
  gitHead: () => string,
): DeployStamp {
  const commit = (env["WORKERS_CI_COMMIT_SHA"] || gitHead())
    .trim()
    .toLowerCase();
  if (!sha.test(commit))
    throw new Error(`Deploy stamp needs a full commit SHA, got "${commit}"`);
  return {
    commit,
    branch: env["WORKERS_CI_BRANCH"] || null,
    build: env["WORKERS_CI_BUILD_UUID"] || "local",
  };
}

export function gitHead(): string {
  return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" });
}
