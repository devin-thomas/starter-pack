// Checks that the preview Worker serves the build of a given commit.
// Usage: npm run verify:preview -- [commit]   (defaults to the checked-out commit)

import { deployStamp, gitHead } from "./deploy-stamp";

const previewOrigin =
  "https://starter-pack-v2-preview.uppercut-labs.workers.dev";
const expected = deployStamp(
  { WORKERS_CI_COMMIT_SHA: process.argv[2] },
  gitHead,
).commit;
const response = await fetch(`${previewOrigin}/deploy.json`, {
  cache: "no-store",
});
if (!response.ok)
  throw new Error(`${previewOrigin}/deploy.json answered ${response.status}`);
const served: unknown = await response.json();
const commit = (served as { commit?: unknown }).commit;
if (commit !== expected)
  throw new Error(`The preview serves ${String(commit)}, not ${expected}`);
console.log(
  JSON.stringify({
    preview: previewOrigin,
    status: "matches",
    ...(served as object),
  }),
);
