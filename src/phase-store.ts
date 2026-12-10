import { useCallback, useEffect, useState } from "react";
import type { StorageLike } from "./flow-store";
import {
  applyPhaseEvent,
  initialPhasesState,
  parsePhasesState,
  phaseStorageKey,
} from "./phase-flow";
import type { PhaseEvent, PhasesState } from "./phase-flow";
import { phaseSteps } from "./phase-steps";
import { trackPhaseEvent } from "./analytics-progress";

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readPhasesState(
  storage: StorageLike | null = defaultStorage(),
): PhasesState {
  if (!storage) return initialPhasesState();
  try {
    return parsePhasesState(storage.getItem(phaseStorageKey), phaseSteps);
  } catch {
    return initialPhasesState();
  }
}

export function writePhasesState(
  state: PhasesState,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(phaseStorageKey, JSON.stringify(state));
  } catch {
    // Blocked storage still keeps this visit working in memory.
  }
}

export type PhaseStore = {
  readonly loaded: boolean;
  readonly state: PhasesState;
  readonly dispatch: (event: PhaseEvent) => void;
};

/** Phase 2 and 3 answers and checks, saved in this browser. */
export function usePhaseStore(): PhaseStore {
  const [loaded, setLoaded] = useState<boolean>(false);
  const [state, setState] = useState<PhasesState>(initialPhasesState);
  useEffect((): (() => void) => {
    setState(readPhasesState());
    setLoaded(true);
    function sync(event: StorageEvent): void {
      if (event.key === phaseStorageKey)
        setState(parsePhasesState(event.newValue, phaseSteps));
    }
    window.addEventListener("storage", sync);
    return (): void => window.removeEventListener("storage", sync);
  }, []);
  const dispatch = useCallback((event: PhaseEvent): void => {
    setState((current: PhasesState): PhasesState => {
      const next: PhasesState = applyPhaseEvent(current, event, phaseSteps);
      writePhasesState(next);
      return next;
    });
    trackPhaseEvent(event);
  }, []);
  return { loaded, state, dispatch };
}
