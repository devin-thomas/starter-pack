import { useCallback, useEffect, useState } from "react";
import {
  applyFlowEvent,
  flowStorageKey,
  initialFlowState,
  parseFlowState,
  phase1Steps,
  v1GuideStorageKey,
} from "./flow";
import type { FlowEvent, FlowState, Step } from "./flow";
import { trackFlowEvent } from "./analytics-progress";

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readFlowState(
  storage: StorageLike | null = defaultStorage(),
  steps: readonly Step[] = phase1Steps,
): FlowState {
  if (!storage) return initialFlowState();
  try {
    const raw = storage.getItem(flowStorageKey);
    if (raw !== null) return parseFlowState(raw, null, steps);
    const v1Raw = storage.getItem(v1GuideStorageKey);
    return parseFlowState(null, v1Raw, steps);
  } catch {
    return initialFlowState();
  }
}

export function writeFlowState(
  state: FlowState,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(flowStorageKey, JSON.stringify(state));
  } catch {
    // Blocked or private-window storage still keeps the in-memory visit working.
  }
}

export type FlowStore = {
  readonly loaded: boolean;
  readonly state: FlowState;
  readonly dispatch: (event: FlowEvent) => void;
  readonly replace: (next: FlowState) => void;
};

export function useFlowStore(): FlowStore {
  const [loaded, setLoaded] = useState<boolean>(false);
  const [state, setState] = useState<FlowState>(initialFlowState);

  useEffect((): (() => void) => {
    setState(readFlowState());
    setLoaded(true);
    function sync(event: StorageEvent): void {
      if (event.key === flowStorageKey)
        setState(parseFlowState(event.newValue));
    }
    window.addEventListener("storage", sync);
    return (): void => window.removeEventListener("storage", sync);
  }, []);

  const dispatch = useCallback((event: FlowEvent): void => {
    setState((current: FlowState): FlowState => {
      const next = applyFlowEvent(current, event);
      writeFlowState(next);
      return next;
    });
    trackFlowEvent(event);
  }, []);

  const replace = useCallback((next: FlowState): void => {
    setState(next);
    writeFlowState(next);
  }, []);

  return { loaded, state, dispatch, replace };
}
