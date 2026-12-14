// Restore Phase 1 flow checks from a starter-progress.json document.
// Loading uses the progress schema compiled with Ajv, the same validation the
// workbench and the progress build use. A rejected file leaves the caller's
// saved state untouched.

import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import progressSchema from "../public/schemas/starter-progress.schema.json";
import {
  aiAppIds,
  builderIds,
  harnessIds,
  phase1Steps,
  providerIds,
  setupQuestions,
  subscriptionIds,
} from "./flow";
import type { ProviderId, SetupQuestion, SubscriptionId } from "./flow";
import type {
  AiAppId,
  BuilderId,
  Check,
  FlowState,
  ProgressChange,
  Step,
} from "./flow";

/** Same byte cap the Progress Workbench uses before it reads a file. */
export const progressFileByteLimit = 2 * 1024 * 1024;

const skipStatuses: ReadonlySet<string> = new Set([
  "skipped",
  "not_applicable",
]);

/**
 * Progress step ids that satisfy each Phase 1 flow check. An aggregate
 * requirement record (the one `buildProgressDocument` writes) can also
 * satisfy the check when no child record contradicts it.
 */
const progressStepsByCheck: Readonly<Record<string, readonly string[]>> = {
  "ai-app-ready": ["primary-ai-phone-app"],
  "github-account": ["github"],
  "github-mobile-ready": ["github-mobile"],
  "cloudflare-account": ["cloudflare"],
  "neon-account": ["neon"],
  "builder-ready": [
    "google-ai-studio",
    "lovable",
    "replit",
    "v0",
    "instant-builder",
  ],
  "instant-build-ready": ["instant-build"],
  "extra-credit-live": ["phase-1-deployment-extra-credit"],
};

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const validateStarterProgress = ajv.compile(progressSchema);

export type ResumeOutcome = {
  readonly state: FlowState;
  readonly reason: string | null;
};

type SchemaError = {
  readonly instancePath?: string;
  readonly keyword?: string;
};

export function progressCheckCoverage(steps: readonly Step[]): string[] {
  return steps
    .flatMap((step) => step.checks.map((check) => check.id))
    .filter((id) => !Object.hasOwn(progressStepsByCheck, id));
}

function kept(reason: string): string {
  return `${reason} Your saved checks were left unchanged.`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function schemaReasons(
  errors: readonly SchemaError[] | null | undefined,
): string[] {
  const reasons = (errors ?? []).slice(0, 12).map((error): string => {
    const parts = (error.instancePath ?? "")
      .split("/")
      .filter((part) => part.length > 0);
    const head = parts[0];
    const second = parts[1];
    const third = parts[2];
    if (head === "steps" && parts.length > 1) parts[1] = "<step>";
    if (head === "choices" && second === "service_auth" && parts.length > 2)
      parts[2] = "<service>";
    if (
      head === "choices" &&
      second === "development_email" &&
      third === "service_overrides" &&
      parts.length > 3
    )
      parts[3] = "<service>";
    if (head === "artifacts") {
      if (second === "phase_history" && parts.length > 2) parts[2] = "<entry>";
      else if (
        second === "account_profile" &&
        third === "service_usernames" &&
        parts.length > 3
      )
        parts[3] = "<service>";
      else if (second !== "account_profile")
        parts.splice(1, parts.length, "<artifact>");
    }
    const expected =
      error.keyword === "format"
        ? "the schema's declared format"
        : error.keyword === "required"
          ? "the schema's required fields"
          : "the schema's declared type or supported value";
    return `/${parts.join("/")}: expected ${expected}`;
  });
  return [...new Set(reasons)];
}

function stepStatus(
  steps: Record<string, unknown>,
  id: string,
): string | undefined {
  const entry = steps[id];
  if (!isRecord(entry)) return undefined;
  const status = entry["status"];
  return typeof status === "string" ? status : undefined;
}

function listed<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | undefined {
  if (value === undefined) return undefined;
  return allowed.find((item) => item === value);
}

function choiceValue(
  choices: Record<string, unknown>,
  keys: readonly string[],
): string | undefined {
  for (const key of keys) {
    const value = choices[key];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return undefined;
}

function directIds(check: Check): readonly string[] {
  return progressStepsByCheck[check.id] ?? [];
}

function restored(check: Check, steps: Record<string, unknown>): boolean {
  const ids = directIds(check);
  if (ids.some((id) => stepStatus(steps, id) === "completed")) return true;
  if (stepStatus(steps, check.requirement) !== "completed") return false;
  const contradicted = ids.some((id) => {
    const status = stepStatus(steps, id);
    return status !== undefined && status !== "completed";
  });
  return !contradicted;
}

function blocksStep(check: Check, steps: Record<string, unknown>): boolean {
  if (restored(check, steps)) return false;
  const ids = [...directIds(check), check.requirement];
  const statuses = ids.flatMap((id) => {
    const status = stepStatus(steps, id);
    return status === undefined ? [] : [status];
  });
  if (statuses.length === 0) return true;
  return !statuses.every((status) => skipStatuses.has(status));
}

function firstOpenPlace(
  steps: readonly Step[],
  records: Record<string, unknown>,
): FlowState["at"] {
  for (const step of steps) {
    if (step.checks.some((check) => blocksStep(check, records)))
      return step.key;
  }
  return "finish";
}

function restoredState(
  steps: readonly Step[],
  records: Record<string, unknown>,
  choices: Record<string, unknown>,
): FlowState {
  const checked = steps.flatMap((step) =>
    step.checks
      .filter((check) => restored(check, records))
      .map((check) => check.id),
  );
  const history: ProgressChange[] = checked.map(
    (check, index): ProgressChange => ({
      id: `change-${index + 1}`,
      check,
      done: true,
      by: "learner",
    }),
  );
  const aiApp = listed(choiceValue(choices, ["ai_app", "aiApp"]), aiAppIds);
  const rawSubscriptions: unknown = choices["subscriptions"];
  const subscriptions: SubscriptionId[] = Array.isArray(rawSubscriptions)
    ? subscriptionIds.filter((id) => rawSubscriptions.includes(id))
    : [];
  const primary: ProviderId | undefined = listed(
    choiceValue(choices, ["primary_subscription"]),
    providerIds,
  );
  const rawSetup: unknown = choices["ai_setup"];
  const setup: Partial<Record<SetupQuestion, string>> = {};
  if (
    typeof rawSetup === "object" &&
    rawSetup !== null &&
    !Array.isArray(rawSetup)
  )
    for (const [key, value] of Object.entries(rawSetup)) {
      const allowed: readonly string[] | undefined = (
        setupQuestions as Readonly<Record<string, readonly string[]>>
      )[key];
      if (typeof value === "string" && allowed?.includes(value))
        setup[key as SetupQuestion] = value;
    }
  const recordedBuilder = listed(choiceValue(choices, ["builder"]), builderIds);
  const completedBuilders = builderIds.filter(
    (id) => stepStatus(records, id) === "completed",
  );
  const onlyBuilder =
    completedBuilders.length === 1 ? completedBuilders[0] : undefined;
  const builder = recordedBuilder ?? onlyBuilder;
  const harness = listed(
    choiceValue(choices, ["phase_2_agent", "harness"]),
    harnessIds,
  );
  return {
    version: 2,
    at: firstOpenPlace(steps, records),
    checked,
    choices: {
      ...(aiApp ? { aiApp } : {}),
      ...(builder ? { builder } : {}),
      ...(subscriptions.length > 0 ? { subscriptions } : {}),
      ...(primary ? { primary } : {}),
      ...(Object.keys(setup).length > 0 ? { setup } : {}),
      ...(harness ? { harness } : {}),
    },
    history,
  };
}

/**
 * Validate `raw` and, when it is a Phase 1 progress file, return the restored
 * flow. Otherwise return `current` unchanged with the validation reason.
 */
export function nextFlowAfterResume(
  current: FlowState,
  raw: string,
  steps: readonly Step[] = phase1Steps,
): ResumeOutcome {
  if (raw.length > progressFileByteLimit) {
    return {
      state: current,
      reason: kept(
        "This progress file is too large. Ask your agent to keep screenshots and large artifacts outside the JSON.",
      ),
    };
  }
  const text = raw.replace(/^\uFEFF/, "").trim();
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return {
      state: current,
      reason: kept("This file is not valid JSON."),
    };
  }
  if (!validateStarterProgress(value)) {
    const details = schemaReasons(validateStarterProgress.errors);
    const reason =
      details.length > 0
        ? `This file does not match the progress schema: ${details.join(" ")}`
        : "This file does not match the progress schema.";
    return { state: current, reason: kept(reason) };
  }
  const document = isRecord(value) ? value : null;
  const phase = document ? document["phase"] : null;
  const phaseRecord = isRecord(phase) ? phase : null;
  const phaseName = phaseRecord?.["current"];
  if (phaseName !== "phase-1") {
    const name = typeof phaseName === "string" ? phaseName : "another phase";
    return {
      state: current,
      reason: kept(`This progress file is for ${name}, not Phase 1.`),
    };
  }
  const records = document ? document["steps"] : null;
  if (!isRecord(records)) {
    return {
      state: current,
      reason: kept("This file does not match the progress schema."),
    };
  }
  const choices = document ? document["choices"] : null;
  return {
    state: restoredState(steps, records, isRecord(choices) ? choices : {}),
    reason: null,
  };
}
