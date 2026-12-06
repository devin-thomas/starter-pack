import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { deployStamp } from "./deploy-stamp";

const commit = "f3ded8bc63e19ea2e927a37f94077d5b7712974c";
const noGit = () => {
  throw new Error("git should not be asked");
};

test("a Workers Builds build stamps its commit, branch and build ID", () => {
  assert.deepEqual(
    deployStamp(
      {
        WORKERS_CI_COMMIT_SHA: commit,
        WORKERS_CI_BRANCH: "main",
        WORKERS_CI_BUILD_UUID: "db1fa575-46f0-4b6c-9d86-e00ff26929a6",
      },
      noGit,
    ),
    { commit, branch: "main", build: "db1fa575-46f0-4b6c-9d86-e00ff26929a6" },
  );
});

test("a local build stamps the checked-out commit and says it is local", () => {
  assert.deepEqual(
    deployStamp({}, () => `${commit.toUpperCase()}\n`),
    {
      commit,
      branch: null,
      build: "local",
    },
  );
});

test("a stamp without a full commit SHA fails the build", () => {
  assert.throws(
    () => deployStamp({ WORKERS_CI_COMMIT_SHA: "f3ded8b" }, noGit),
    /full commit SHA/,
  );
  assert.throws(() => deployStamp({}, () => "not a sha"), /full commit SHA/);
});

test("the build writes the stamp to dist/deploy.json", async () => {
  const source = await readFile("scripts/build.ts", "utf8");
  assert.match(source, /dist\/deploy\.json/);
});
