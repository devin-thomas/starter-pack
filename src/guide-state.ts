import { useCallback, useEffect, useState } from "react";

// The guided flow remembers the learner's place and checks in this browser
// only. Nothing here is sent anywhere; the agent's progress file stays the
// record of what is complete.

export type StartChoice = "new" | "returning" | "phase-2" | "phase-3";

export type PhaseProgress = {
  readonly step: string | null;
  /** Keys of the steps the learner has opened. */
  readonly visited: readonly string[];
  readonly checked: readonly string[];
};

export type GuideState = {
  readonly version: 1;
  readonly start: StartChoice | null;
  readonly phases: Readonly<Record<string, PhaseProgress>>;
  readonly savedAt: string | null;
};

export type GuideStore = {
  /** False until the saved state has been read after hydration. */
  readonly loaded: boolean;
  readonly state: GuideState;
  readonly update: (change: (state: GuideState) => GuideState) => void;
};

export const guideStorageKey: string = "starter-pack-guide";

export const emptyGuideState: GuideState = {
  version: 1,
  start: null,
  phases: {},
  savedAt: null,
};

export const emptyPhaseProgress: PhaseProgress = {
  step: null,
  visited: [],
  checked: [],
};

const startChoices: readonly StartChoice[] = [
  "new",
  "returning",
  "phase-2",
  "phase-3",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringList(value: unknown): string[] | null {
  return Array.isArray(value) &&
    value.every((item: unknown): boolean => typeof item === "string")
    ? (value as string[])
    : null;
}

function readPhase(value: unknown): PhaseProgress | null {
  if (!isRecord(value)) return null;
  const step: unknown = value["step"];
  const visited: string[] | null = stringList(value["visited"] ?? []);
  const checked: string[] | null = stringList(value["checked"]);
  if (step !== null && typeof step !== "string") return null;
  if (!visited || !checked) return null;
  return { step, visited, checked };
}

/** Parse saved state, dropping anything malformed instead of failing. */
export function parseGuideState(text: string | null): GuideState {
  if (!text) return emptyGuideState;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return emptyGuideState;
  }
  if (!isRecord(value) || value["version"] !== 1) return emptyGuideState;
  const start: StartChoice | null = startChoices.includes(
    value["start"] as StartChoice,
  )
    ? (value["start"] as StartChoice)
    : null;
  const phases: Record<string, PhaseProgress> = {};
  if (isRecord(value["phases"]))
    for (const [key, entry] of Object.entries(value["phases"])) {
      const phase: PhaseProgress | null = readPhase(entry);
      if (phase && /^[123]$/.test(key)) phases[key] = phase;
    }
  const savedAt: string | null =
    typeof value["savedAt"] === "string" &&
    !Number.isNaN(Date.parse(value["savedAt"]))
      ? value["savedAt"]
      : null;
  return { version: 1, start, phases, savedAt };
}

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(guideStorageKey);
  } catch {
    return null;
  }
}

function writeStorage(state: GuideState): void {
  try {
    window.localStorage.setItem(guideStorageKey, JSON.stringify(state));
  } catch {
    // Private windows and blocked storage still get a working page this visit.
  }
}

export function useGuideStore(): GuideStore {
  const [loaded, setLoaded] = useState<boolean>(false);
  const [state, setState] = useState<GuideState>(emptyGuideState);

  useEffect((): (() => void) => {
    setState(parseGuideState(readStorage()));
    setLoaded(true);
    function sync(event: StorageEvent): void {
      if (event.key === guideStorageKey)
        setState(parseGuideState(event.newValue));
    }
    window.addEventListener("storage", sync);
    return (): void => window.removeEventListener("storage", sync);
  }, []);

  const update: (change: (state: GuideState) => GuideState) => void =
    useCallback((change: (state: GuideState) => GuideState): void => {
      setState((current: GuideState): GuideState => {
        const next: GuideState = {
          ...change(current),
          savedAt: new Date().toISOString(),
        };
        writeStorage(next);
        return next;
      });
    }, []);

  return { loaded, state, update };
}

export function phaseProgress(state: GuideState, order: number): PhaseProgress {
  return state.phases[String(order)] ?? emptyPhaseProgress;
}

export function withPhaseProgress(
  state: GuideState,
  order: number,
  change: (progress: PhaseProgress) => PhaseProgress,
): GuideState {
  return {
    ...state,
    phases: {
      ...state.phases,
      [String(order)]: change(phaseProgress(state, order)),
    },
  };
}

/** Local time with AM/PM, the way the learner's own device writes it. */
export function savedTimeLabel(savedAt: string | null): string | null {
  if (!savedAt) return null;
  return new Date(savedAt).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}
