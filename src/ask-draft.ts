// Unsent questions for the step composer. One record in localStorage, keyed
// by step, using the same guarded read and write as the flow store. This
// module does not touch the progress file.

import type { StorageLike } from "./flow-store";
import { suggestionLimit } from "./flow";
import type { StepKey } from "./flow";

export const askDraftStorageKey = "starter-pack-ask-drafts";

type StoredDrafts = {
  readonly version: 1;
  readonly drafts: Readonly<Record<string, string>>;
};

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function emptyDrafts(): StoredDrafts {
  return { version: 1, drafts: {} };
}

function parseAskDrafts(raw: string | null): StoredDrafts {
  if (!raw) return emptyDrafts();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return emptyDrafts();
  }
  if (!isRecord(value) || value["version"] !== 1) return emptyDrafts();
  const draftsValue: unknown = value["drafts"];
  if (!isRecord(draftsValue)) return emptyDrafts();
  const drafts: Record<string, string> = {};
  for (const [key, text] of Object.entries(draftsValue)) {
    if (typeof text === "string" && text.length > 0) drafts[key] = text;
  }
  return { version: 1, drafts };
}

/** The unsent question for one step, or an empty string when none is stored. */
export function readAskDraft(
  step: StepKey,
  storage: StorageLike | null = defaultStorage(),
): string {
  if (!storage) return "";
  try {
    const text: string | undefined = parseAskDrafts(
      storage.getItem(askDraftStorageKey),
    ).drafts[step];
    return typeof text === "string" ? text : "";
  } catch {
    return "";
  }
}

/** Saves one step's unsent question. An empty string removes that step's draft. */
export function writeAskDraft(
  step: StepKey,
  text: string,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    const current: StoredDrafts = parseAskDrafts(
      storage.getItem(askDraftStorageKey),
    );
    const drafts: Record<string, string> = { ...current.drafts };
    if (text.length > 0) drafts[step] = text;
    else delete drafts[step];
    storage.setItem(
      askDraftStorageKey,
      JSON.stringify({ version: 1, drafts } satisfies StoredDrafts),
    );
  } catch {
    // Blocked or private-window storage still keeps the in-memory visit working.
  }
}

/**
 * Questions shown under the composer. Hidden while a question is typed or
 * while an answer is in flight, and never more than three.
 */
export function composerSuggestions(
  draft: string,
  suggestions: readonly string[],
  busy: boolean,
): readonly string[] {
  if (busy || draft.trim() !== "") return [];
  return suggestions.slice(0, suggestionLimit);
}
