// Writes src/phase-guide-sections.ts: the plain text of each Phase 2 and
// Phase 3 guide section the guided steps link to, for Starter Bot.
// scripts/phase-flow.test.ts fails when the file drifts from the guide.
// Run: npx tsx scripts/write-phase-guide-sections.ts
import { writeFile } from "node:fs/promises";
import { loadContent } from "./content";
import { guideSectionsForSteps } from "../src/step-prompt";
import { phase2Steps, phase3Steps } from "../src/phase-steps";

export async function phaseGuideSectionsFromContent(): Promise<
  Readonly<Record<"2" | "3", Readonly<Record<string, string>>>>
> {
  const data = await loadContent();
  const html = (order: number): string => {
    const phase = data.phases.find((entry) => entry.order === order);
    if (!phase) throw new Error(`No Phase ${order} guide`);
    return phase.html;
  };
  return {
    "2": guideSectionsForSteps(html(2), phase2Steps),
    "3": guideSectionsForSteps(html(3), phase3Steps),
  };
}

if (process.argv[1]?.endsWith("write-phase-guide-sections.ts")) {
  const sections = await phaseGuideSectionsFromContent();
  const body: string = [
    "// Plain text of each Phase 2 and Phase 3 guide section the guided steps link to.",
    "// Written by scripts/write-phase-guide-sections.ts; scripts/phase-flow.test.ts",
    "// fails if this drifts from the rendered guide.",
    "",
    `export const phaseGuideSections: Readonly<Record<"2" | "3", Readonly<Record<string, string>>>> = ${JSON.stringify(sections, null, 2)};`,
    "",
  ].join("\n");
  await writeFile("src/phase-guide-sections.ts", body);
}
