import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isBrandName } from "../src/Icons";
import {
  phase1Steps,
  starterPackMark,
  stepMarks,
  type Step,
} from "../src/flow";

type ManifestIconEntry = {
  readonly file: string;
  readonly collection: string;
  readonly license: string;
  readonly source: string;
  readonly revision: string;
  readonly rendering: string;
  readonly modified: boolean;
  readonly bytes: number;
  readonly sha256: string;
  readonly owner?: string;
  readonly excluded_from_project_license?: boolean;
  readonly package?: string;
  readonly package_file?: string;
};

type PayloadFileEntry = {
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
};

type BrandManifest = {
  readonly icon_count: number;
  readonly icon_bytes: number;
  readonly downloaded_payload_bytes: number;
  readonly downloaded_payload_files: readonly PayloadFileEntry[];
  readonly icons: readonly ManifestIconEntry[];
};

const brandsDir = path.resolve("public/icons/brands");

async function loadBrandManifest(): Promise<BrandManifest> {
  return JSON.parse(
    await readFile(path.join(brandsDir, "manifest.json"), "utf8"),
  ) as BrandManifest;
}

async function verifyFileGroup(
  entries: readonly PayloadFileEntry[],
  dir: string,
  totalLabel: string,
  expectedTotalBytes: number,
): Promise<void> {
  let totalBytes = 0;
  for (const entry of entries) {
    const fileBytes = await readFile(path.join(dir, entry.file));
    const actualSha = createHash("sha256").update(fileBytes).digest("hex");
    assert.equal(
      fileBytes.length,
      entry.bytes,
      `${entry.file}: expected ${entry.bytes} bytes, got ${fileBytes.length}`,
    );
    assert.equal(
      actualSha,
      entry.sha256,
      `${entry.file}: sha256 mismatch (expected ${entry.sha256}, got ${actualSha})`,
    );
    totalBytes += fileBytes.length;
  }
  assert.equal(
    totalBytes,
    expectedTotalBytes,
    `${totalLabel} (${expectedTotalBytes}) must match sum (${totalBytes})`,
  );
}

export async function verifyManifestChecksums(
  manifest: BrandManifest,
  dir: string,
): Promise<void> {
  assert.equal(
    manifest.icons.length,
    manifest.icon_count,
    `icon_count (${manifest.icon_count}) must match icons.length (${manifest.icons.length})`,
  );
  await verifyFileGroup(manifest.icons, dir, "icon_bytes", manifest.icon_bytes);
  await verifyFileGroup(
    manifest.downloaded_payload_files,
    dir,
    "downloaded_payload_bytes",
    manifest.downloaded_payload_bytes,
  );
}

test("brand manifest recomputes sha256 and byte totals for all icons and payload files", async () => {
  const manifest = await loadBrandManifest();
  await verifyManifestChecksums(manifest, brandsDir);
});

test("verifyManifestChecksums fails when an entry sha256 is tampered", async () => {
  const manifest = await loadBrandManifest();
  const tampered: BrandManifest = {
    ...manifest,
    icons: manifest.icons.map((entry, index) =>
      index === 0 ? { ...entry, sha256: "0".repeat(64) } : entry,
    ),
  };
  await assert.rejects(
    () => verifyManifestChecksums(tampered, brandsDir),
    /sha256 mismatch/,
  );
});

test("grok-bot.svg and v0.svg appear in the brand manifest with recorded provenance and licenses", async () => {
  const manifest = await loadBrandManifest();
  const grokBot = manifest.icons.find((entry) => entry.file === "grok-bot.svg");
  assert.ok(grokBot, "grok-bot.svg must be present in manifest.icons");
  assert.ok(grokBot.source, "grok-bot.svg must record source");
  assert.match(grokBot.sha256, /^[a-f0-9]{64}$/);
  assert.match(grokBot.license, /no open licen[cs]e/i);
  assert.equal(grokBot.owner, "xAI");
  assert.equal(grokBot.excluded_from_project_license, true);

  const v0 = manifest.icons.find((entry) => entry.file === "v0.svg");
  assert.ok(v0, "v0.svg must be present in manifest.icons");
  assert.ok(v0.source, "v0.svg must record source");
  assert.equal(
    v0.sha256,
    "fc253b71563a3a4db26ebc5a7b5402b30fb52d3f1f600025381e4f734ef1a2c3",
  );
  assert.equal(v0.license, "MIT");
  assert.equal(v0.package, "@lobehub/icons-static-svg@1.107.0");
  assert.equal(v0.package_file, "icons/v0.svg");
});

test("every icon in the brand manifest maps to a BrandName in src/Icons.tsx", async () => {
  const manifest = await loadBrandManifest();
  for (const entry of manifest.icons) {
    const brandId = entry.file.replace(/\.[a-z]+$/, "");
    assert.ok(
      isBrandName(brandId),
      `${entry.file} (${brandId}) must be registered in src/Icons.tsx`,
    );
  }
});

export function verifyStepMarks(
  steps: readonly Step[],
  manifest: Pick<BrandManifest, "icons">,
): void {
  const known = new Set<string>([
    starterPackMark,
    ...manifest.icons.map((icon) => icon.file.replace(/\.[a-z]+$/, "")),
  ]);
  for (const step of steps) {
    for (const mark of stepMarks(step, {})) {
      assert.ok(
        known.has(mark),
        `${step.key}: mark "${mark}" is missing from brand manifest`,
      );
    }
  }
}

test("every mark named by phase1Steps exists in the brand manifest", async () => {
  const manifest = await loadBrandManifest();
  verifyStepMarks(phase1Steps, manifest);
});

test("verifyStepMarks fails when a step names a mark the manifest lacks", async () => {
  const manifest = await loadBrandManifest();
  const baseStep = phase1Steps[0] as Step;
  const unknownStep: Step = {
    ...baseStep,
    key: "ai-app",
    marks: ["unknown-brand-mark"],
  };
  assert.throws(
    () => verifyStepMarks([unknownStep], manifest),
    /missing from brand manifest/,
  );
});
