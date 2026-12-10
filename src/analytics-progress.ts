import { active, furthestKey, track } from "./analytics";
import type { EventProperties } from "./analytics";
import { phase1Steps } from "./flow";
import type { FlowEvent } from "./flow";
import { stepsOf } from "./phase-flow";
import type { PhaseEvent, PhaseNumber } from "./phase-flow";
import { phaseSteps } from "./phase-steps";
import type { LessonEntry } from "./site-data";

// Learner progress and choices for PostHog. Every event carries ids only: never the learner's
// own words, links or file contents.

/** A place in the course: a step page or a phase's finish page. */
export type Place = {
  readonly phase: 1 | PhaseNumber;
  readonly step: string;
  /** 1-based position in the phase; the finish page is step_count + 1. */
  readonly stepIndex: number;
  readonly stepCount: number;
  /** Position in the whole course, used for the furthest point reached. */
  readonly rank: number;
};

function phaseKeys(phase: 1 | PhaseNumber): readonly string[] {
  return phase === 1
    ? phase1Steps.map((step): string => step.key)
    : stepsOf(phase, phaseSteps).map((step): string => step.key);
}

const course: readonly Place[] = ([1, 2, 3] as const)
  .flatMap((phase: 1 | PhaseNumber): readonly Omit<Place, "rank">[] => {
    const keys: readonly string[] = phaseKeys(phase);
    return [...keys, "finish"].map(
      (step: string, index: number): Omit<Place, "rank"> => ({
        phase,
        step,
        stepIndex: index + 1,
        stepCount: keys.length,
      }),
    );
  })
  .map((place, rank: number): Place => ({ ...place, rank: rank + 1 }));

export const courseLength: number = course.length;

export function placeForPath(path: string): Place | undefined {
  const match: RegExpExecArray | null =
    /^\/(?:start|phase-([23]))\/([a-z0-9-]+)\/?$/.exec(path);
  if (!match?.[2]) return undefined;
  const phase: 1 | PhaseNumber = match[1]
    ? (Number(match[1]) as PhaseNumber)
    : 1;
  return course.find(
    (place: Place): boolean => place.phase === phase && place.step === match[2],
  );
}

function placeProperties(place: Place): EventProperties {
  return {
    phase: place.phase,
    step: place.step,
    step_index: place.stepIndex,
    step_count: place.stepCount,
  };
}

function readFurthest(): number {
  try {
    const saved: number = Number(window.localStorage.getItem(furthestKey));
    return Number.isInteger(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

function reach(place: Place): void {
  if (!active() || place.rank <= readFurthest()) return;
  try {
    window.localStorage.setItem(furthestKey, String(place.rank));
  } catch {
    // This page still reports the point once.
  }
  track(
    "progress_reached",
    {
      ...placeProperties(place),
      progress_rank: place.rank,
      course_length: courseLength,
    },
    {
      set: {
        furthest_phase: place.phase,
        furthest_step: place.step,
        furthest_rank: place.rank,
      },
    },
  );
}

let lessonDone: (() => void) | null = null;

function watchLessonEnd(lesson: LessonEntry): void {
  let sent: boolean = false;
  function check(): void {
    if (sent) return;
    const bottom: number = window.scrollY + window.innerHeight;
    if (bottom < document.documentElement.scrollHeight - 160) return;
    sent = true;
    track("lesson_completed", lessonProperties(lesson));
    stop();
  }
  function stop(): void {
    window.removeEventListener("scroll", check);
    lessonDone = null;
  }
  window.addEventListener("scroll", check, { passive: true });
  lessonDone = stop;
}

function lessonProperties(lesson: LessonEntry): EventProperties {
  return {
    phase: Number(lesson.phase.replace(/\D/g, "")) || lesson.phase,
    lesson: lesson.id,
    level: lesson.level,
  };
}

/** Step, phase, lesson and finish events for the page now showing. */
export function trackPlace(
  path: string,
  lessons: readonly LessonEntry[],
): void {
  lessonDone?.();
  const place: Place | undefined = placeForPath(path);
  if (place) {
    if (place.step !== "finish") {
      if (place.stepIndex === 1) track("phase_started", { phase: place.phase });
      track("step_viewed", placeProperties(place));
    }
    reach(place);
    return;
  }
  const normalized: string = path.replace(/\/$/, "") || "/";
  const lesson: LessonEntry | undefined = lessons.find(
    (entry: LessonEntry): boolean => entry.route === normalized,
  );
  if (lesson) {
    track("lesson_viewed", lessonProperties(lesson));
    watchLessonEnd(lesson);
  }
}

/** A finish page showing its "You finished" screen. Pages with work left send nothing. */
export function trackPhaseFinish(phase: 1 | 2 | 3): void {
  track("phase_completed", { phase });
  if (phase === 3) track("finish_screen_viewed", { phase: 3 });
}

/** A forward move off a step page completes that step. */
export function trackAdvance(fromPath: string, toPath: string): void {
  const from: Place | undefined = placeForPath(fromPath);
  const to: Place | undefined = placeForPath(toPath);
  if (!from || from.step === "finish" || (to && to.rank <= from.rank)) return;
  track("step_completed", placeProperties(from));
}

function here(): EventProperties {
  const place: Place | undefined = placeForPath(window.location.pathname);
  return place ? { phase: place.phase, step: place.step } : {};
}

function snake(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, "_").toLowerCase();
}

/** One pick at a choice point. `option` is always an id from the page, never free text. */
export function trackOption(
  choicePoint: string,
  option: string,
  extra: EventProperties = {},
  beacon: boolean = false,
): void {
  track(
    "option_selected",
    { ...here(), ...extra, choice_point: snake(choicePoint), option },
    beacon ? { beacon } : {},
  );
}

function checkStep(check: string, phase: 1 | PhaseNumber): string | undefined {
  const steps = phase === 1 ? phase1Steps : stepsOf(phase, phaseSteps);
  return steps.find((step): boolean =>
    step.checks.some((item): boolean => item.id === check),
  )?.key;
}

export function trackFlowEvent(event: FlowEvent): void {
  switch (event.type) {
    case "choose":
      trackOption(event.field === "aiApp" ? "ai_app" : "builder", event.value);
      return;
    case "subscriptions":
      trackOption("subscriptions", [...event.value].sort().join(",") || "none");
      return;
    case "primary":
      trackOption("primary_subscription", event.value);
      return;
    case "answer":
      trackOption(`setup_${event.key}`, event.value);
      return;
    case "works":
      trackOption("app_works", event.value);
      return;
    case "online":
      trackOption("app_online", event.value);
      return;
    case "harness":
      trackOption("phase_2_agent", event.value);
      return;
    case "app-link":
      // The link itself stays in the browser.
      trackOption("share_app", event.share ? "yes" : "no");
      return;
    case "check":
      track("check_completed", {
        phase: 1,
        step: checkStep(event.check, 1) ?? "",
        check: event.check,
        by: event.by,
      });
      return;
    default:
      return;
  }
}

export function trackPhaseEvent(event: PhaseEvent): void {
  if (event.type === "answer") {
    trackOption(event.question, event.value);
    return;
  }
  if (event.type === "check") {
    const phase: PhaseNumber =
      phaseSteps.find((step) =>
        step.checks.some((item) => item.id === event.check),
      )?.phase ?? 2;
    track("check_completed", {
      phase,
      step: checkStep(event.check, phase) ?? "",
      check: event.check,
      by: event.by,
    });
  }
}
