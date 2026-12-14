import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactElement, RefObject } from "react";
import {
  appAboutLimit,
  appLink,
  builderLabels,
  builderUrls,
  harnesses,
  harnessOptions,
  namedHarness,
  otherAppNote,
  phase2Harness,
  stepPath,
} from "./flow";
import type {
  BuilderId,
  FlowEvent,
  FlowState,
  HarnessId,
  OnlineAnswer,
} from "./flow";
import { BrandIcon, Icon, isBrandName } from "./Icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AppStepProps = {
  readonly checked: readonly string[];
  readonly choices: FlowState["choices"];
  readonly onEvent?: ((event: FlowEvent) => void) | undefined;
};

function BuilderLink({
  builder,
}: {
  readonly builder: BuilderId | undefined;
}): ReactElement {
  if (builder === undefined)
    return (
      <a className="text-link" href={stepPath("builder")}>
        Pick your builder first
      </a>
    );
  return (
    <a
      className="text-link app-builder-link"
      href={builderUrls[builder]}
      target="_blank"
      rel="noopener noreferrer"
    >
      <BrandIcon name={builder} size={16} />
      Open {builderLabels[builder]}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Make your first app: how, then "What does it do?" and "Does it work?". */
export function MakeStepPanel({
  checked,
  choices,
  onEvent,
}: AppStepProps): ReactElement {
  const id: string = useId();
  const builder: BuilderId | undefined = choices.builder;
  const builderName: string = builder ? builderLabels[builder] : "your builder";
  const works: "yes" | "not-yet" | undefined = checked.includes(
    "instant-build-ready",
  )
    ? "yes"
    : choices.appWorks === "not-yet"
      ? "not-yet"
      : undefined;
  return (
    <div className="app-step">
      <ol className="app-how">
        <li>
          Tell your AI app what you want to make. Ask it to write a short
          description for {builderName}.
        </li>
        <li>
          Paste the description into {builderName}.{" "}
          <BuilderLink builder={builder} />
        </li>
        <li>Wait for your app to appear, then try the one thing it does.</li>
      </ol>
      <div className="app-field">
        <label htmlFor={`${id}-about`}>What does your app do?</label>
        <input
          id={`${id}-about`}
          name="app-about"
          type="text"
          maxLength={appAboutLimit}
          autoComplete="off"
          placeholder="Picks a dinner for tonight"
          value={choices.appAbout ?? ""}
          onChange={(event): void =>
            onEvent?.({ type: "app-about", value: event.target.value })
          }
        />
      </div>
      <fieldset className="app-question">
        <legend>Does it work?</legend>
        <div className="app-answers">
          {(
            [
              ["yes", "Yes, it works"],
              ["not-yet", "Not yet"],
            ] as const
          ).map(
            ([value, label]): ReactElement => (
              <label className="app-answer" key={value}>
                <input
                  type="radio"
                  name="app-works"
                  value={value}
                  checked={works === value}
                  onChange={(): void => onEvent?.({ type: "works", value })}
                />
                <span>{label}</span>
              </label>
            ),
          )}
        </div>
      </fieldset>
      {works === "not-yet" && (
        <div className="app-note" role="status">
          <p>That is normal. Fix it in small steps:</p>
          <ol>
            <li>Tell {builderName} what you tried and what happened.</li>
            <li>Ask for one small fix.</li>
            <li>Try the app again.</li>
          </ol>
          <p>Stuck? Ask Starter Bot below.</p>
        </div>
      )}
      {works === "yes" && (
        <p className="app-done" role="status">
          <Icon name="check" size={16} />
          Your app works. That is the main goal of Phase 1.
        </p>
      )}
    </div>
  );
}

/**
 * How each builder publishes, from its own docs (read 2026-12-05). Update the
 * date, the steps and the sources together.
 */
const publishGuides: Readonly<
  Record<
    BuilderId,
    {
      readonly steps: readonly string[];
      readonly note: string;
      readonly link: string;
      readonly source: string;
    }
  >
> = {
  "google-ai-studio": {
    steps: [
      "Open your app in Build mode.",
      "Click Publish, at the top right.",
      "If you see Get started, click it. Confirm your project, then click Continue.",
      "Click Continue with free URL, then click Publish your app.",
    ],
    note: "The free option publishes up to 2 apps, with no billing. Workspace accounts cannot use it.",
    link: "https://your-app-name.ai.studio",
    source: "https://aistudio.google.com/docs/aistudio-deploying",
  },
  lovable: {
    steps: [
      "Click Publish, at the top right.",
      "Check the Website URL. You can change it now.",
      "Set who can open it to Public.",
      "Click Publish. When it finishes, click Visit site.",
    ],
    note: "Publishing works on every Lovable plan, the free one too.",
    link: "https://your-app.lovable.app",
    source: "https://docs.lovable.dev/features/deploy",
  },
  v0: {
    steps: [
      "Click Publish, in the chat header.",
      "Create or confirm the Vercel project.",
      "Choose who can open it, and keep the vercel.app address.",
      "Finish, then open the deployment card to see your site.",
    ],
    note: "v0 publishes to Vercel. Vercel’s Hobby plan is free.",
    link: "https://your-app.vercel.app",
    source: "https://v0.app/docs/deployments",
  },
  replit: {
    steps: [
      "Click Publish, at the upper right.",
      "Check the .replit.app address.",
      "Under Sharing, choose Public.",
      "Click Publish, and keep the project open until it finishes.",
    ],
    note: "A free Replit account gets one published app, and its link stops after 30 days unless you publish it again. New accounts start with a 3-day trial.",
    link: "https://your-app.replit.app",
    source: "https://docs.replit.com/category/replit-deployments",
  },
};

function PublishGuide({
  builder,
}: {
  readonly builder: BuilderId | undefined;
}): ReactElement {
  if (builder === undefined)
    return (
      <div className="app-note">
        <p>
          Each builder publishes a little differently.{" "}
          <a className="text-link" href={stepPath("builder")}>
            Pick your builder
          </a>{" "}
          to see its steps, or ask Starter Bot below.
        </p>
      </div>
    );
  const guide = publishGuides[builder];
  return (
    <section className="app-publish" aria-labelledby="publish-heading">
      <h2 id="publish-heading">
        <BrandIcon name={builder} size={20} />
        Publish from {builderLabels[builder]}
      </h2>
      <ol>
        {guide.steps.map(
          (step: string): ReactElement => (
            <li key={step}>{step}</li>
          ),
        )}
      </ol>
      <p className="app-small">
        {guide.note}{" "}
        <a
          className="text-link"
          href={guide.source}
          target="_blank"
          rel="noopener noreferrer"
        >
          {builderLabels[builder]} docs
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </section>
  );
}

type SendState =
  | { readonly kind: "idle" }
  | { readonly kind: "sending" }
  | { readonly kind: "saved"; readonly shared: boolean }
  | { readonly kind: "error"; readonly message: string };

/** The live link, and permission to share it. */
function AppLinkForm({ choices, onEvent }: AppStepProps): ReactElement {
  const id: string = useId();
  const builder: BuilderId | undefined = choices.builder;
  const [url, setUrl] = useState<string>(choices.appUrl ?? "");
  const [share, setShare] = useState<boolean>(choices.share ?? false);
  const [state, setState] = useState<SendState>({ kind: "idle" });
  const attempt = useRef<{ text: string; key: string } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (state.kind === "sending") return;
    const link: string | undefined = appLink(url);
    if (link === undefined) {
      setState({
        kind: "error",
        message: `Enter the whole link, like ${builder ? publishGuides[builder].link : "https://my-app.lovable.app"}.`,
      });
      return;
    }
    onEvent?.({ type: "app-link", url: link, share });
    setUrl(link);
    if (!share) {
      setState({ kind: "saved", shared: false });
      return;
    }
    const about: string = choices.appAbout?.trim() || "My first app";
    const payload = {
      kind: "story",
      phase: "1",
      name: "",
      email: "",
      message: about,
      projectTitle: about.slice(0, 160),
      projectUrl: link,
      lessons: builder ? `Built with ${builderLabels[builder]}.` : "",
      allowFeature: true,
      website: "",
    };
    const text: string = JSON.stringify(payload);
    if (attempt.current?.text !== text)
      attempt.current = { text, key: crypto.randomUUID() };
    setState({ kind: "sending" });
    try {
      const response: Response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": attempt.current.key,
        },
        body: text,
        signal: AbortSignal.timeout(30_000),
      });
      const result: unknown = response.ok ? await response.json() : null;
      const ok: boolean =
        typeof result === "object" &&
        result !== null &&
        "ok" in result &&
        result.ok === true;
      if (!ok)
        throw new Error(response.status === 429 ? "rate-limit" : "delivery");
      setState({ kind: "saved", shared: true });
    } catch (cause: unknown) {
      setState({
        kind: "error",
        message:
          cause instanceof Error && cause.message === "rate-limit"
            ? "Your link is saved. Sharing is busy right now: wait a few minutes, then press Save again."
            : "Your link is saved, but it did not reach Devin. Press Save again, or email starter@uppercut-labs.com.",
      });
    }
  }

  return (
    <form className="app-link-form" noValidate onSubmit={onSubmit}>
      <div className="app-field">
        <label htmlFor={`${id}-url`}>What is your app’s link?</label>
        <input
          id={`${id}-url`}
          name="app-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          maxLength={2000}
          placeholder={
            builder ? publishGuides[builder].link : "https://my-app.lovable.app"
          }
          value={url}
          aria-describedby={`${id}-status`}
          onChange={(event): void => setUrl(event.target.value)}
        />
      </div>
      <label className="app-share" htmlFor={`${id}-share`}>
        <input
          id={`${id}-share`}
          name="app-share"
          type="checkbox"
          checked={share}
          onChange={(event): void => setShare(event.target.checked)}
        />
        <span>
          Starter Pack may share my app
          <small>
            Your link and what your app does go to Devin, who may feature it.
          </small>
        </span>
      </label>
      <button
        type="submit"
        className={cn(buttonVariants({ size: "lg" }), "app-link-save")}
        aria-busy={state.kind === "sending"}
      >
        {state.kind === "sending" ? "Saving…" : "Save link"}
      </button>
      <p id={`${id}-status`} className="app-status" role="status">
        {state.kind === "saved" &&
          (state.shared
            ? "Saved, and sent to Devin. Thank you for sharing!"
            : "Saved. Your link is in your progress file.")}
        {state.kind === "error" && state.message}
      </p>
    </form>
  );
}

/** Put it online: Yes / Not now / It's already live, then the link. */
export function OnlineStepPanel(props: AppStepProps): ReactElement {
  const { choices, onEvent } = props;
  const online: OnlineAnswer | undefined =
    choices.online ?? (choices.appUrl ? "live" : undefined);
  return (
    <div className="app-step">
      <fieldset className="app-question">
        <legend>Do you want to put it online?</legend>
        <div className="app-answers">
          {(
            [
              ["yes", "Yes, show me how"],
              ["no", "Not now"],
              ["live", "It’s already live"],
            ] as const
          ).map(
            ([value, label]): ReactElement => (
              <label className="app-answer" key={value}>
                <input
                  type="radio"
                  name="app-online"
                  value={value}
                  checked={online === value}
                  onChange={(): void => onEvent?.({ type: "online", value })}
                />
                <span>{label}</span>
              </label>
            ),
          )}
        </div>
      </fieldset>
      {online === "yes" && <PublishGuide builder={choices.builder} />}
      {(online === "yes" || online === "live") && <AppLinkForm {...props} />}
      {online === "no" && (
        <p className="app-done" role="status">
          That is fine. You can put it online later. Phase 1 is done without it.
        </p>
      )}
    </div>
  );
}

/** Graduation: which agent the learner takes into Phase 2, from the subscriptions they picked. */
export function HarnessPicker({
  choices,
  onEvent,
}: Omit<AppStepProps, "checked">): ReactElement {
  const id: string = useId();
  const options: readonly HarnessId[] = harnessOptions(choices);
  const selected: HarnessId | undefined = phase2Harness(choices);
  return (
    <div className="grad-agents">
      <p id={`${id}-question`} className="grad-agents-question">
        Which agent will you use on your computer?
      </p>
      <div
        className="grad-agent-tiles"
        role="radiogroup"
        aria-labelledby={`${id}-question`}
      >
        {options.map((id: HarnessId): ReactElement => {
          const harness = harnesses[id];
          const named = namedHarness(id);
          return (
            <label className="grad-agent" key={id}>
              <input
                type="radio"
                name="phase-2-agent"
                value={id}
                checked={selected === id}
                onChange={(): void => onEvent?.({ type: "harness", value: id })}
              />
              {named && isBrandName(named.mark) ? (
                <BrandIcon name={named.mark} size={28} />
              ) : (
                <span className="subscription-marks">
                  <BrandIcon name="muse-color" size={28} />
                  <BrandIcon name="opencode" size={28} />
                </span>
              )}
              <span>
                <strong>{harness.label}</strong>
                <small>{harness.kind}</small>
              </span>
            </label>
          );
        })}
      </div>
      {selected === "other" ? (
        <p className="subscription-answer" role="status">
          {otherAppNote}
        </p>
      ) : null}
    </div>
  );
}

/** Colors of the confetti: the site's blue with bright, celebratory accents. */
const confettiColors: readonly string[] = [
  "#4c8dff",
  "#8ab4ff",
  "#5fd09a",
  "#f5c84c",
  "#ff9f43",
  "#ff7a90",
  "#b48cff",
  "#ffffff",
];

/**
 * Graduation confetti, from canvas-confetti (ISC, catdad/canvas-confetti):
 * one burst from the graduation mark, then side cannons for just over a
 * second. It draws on the page's own canvas without a worker, because the
 * desktop app's content security policy allows no blob workers, and draws
 * nothing for a person who asks for reduced motion.
 */
export function GraduationConfetti({
  from,
}: {
  readonly from: RefObject<HTMLElement | null>;
}): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect((): (() => void) => {
    let canceled = false;
    let stop: (() => void) | undefined;
    const canvas: HTMLCanvasElement | null = canvasRef.current;
    const reduced: boolean = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (canvas && !reduced)
      void import("canvas-confetti").then(({ default: confetti }): void => {
        if (canceled) return;
        const fire = confetti.create(canvas, {
          resize: true,
          useWorker: false,
        });
        stop = (): void => fire.reset();
        const mark: DOMRect | undefined = from.current?.getBoundingClientRect();
        const origin = mark
          ? {
              x: (mark.left + mark.width / 2) / window.innerWidth,
              y: (mark.top + mark.height / 2) / window.innerHeight,
            }
          : { x: 0.5, y: 0.25 };
        const colors: string[] = [...confettiColors];
        const burst = (
          share: number,
          options: Parameters<typeof fire>[0],
        ): void => {
          void fire({
            ...options,
            origin: { ...origin },
            colors,
            particleCount: Math.floor(240 * share),
            disableForReducedMotion: true,
          });
        };
        burst(0.25, { spread: 26, startVelocity: 55 });
        burst(0.2, { spread: 60 });
        burst(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
        burst(0.1, {
          spread: 120,
          startVelocity: 25,
          decay: 0.92,
          scalar: 1.2,
        });
        burst(0.1, { spread: 120, startVelocity: 45 });
        const end: number = performance.now() + 1200;
        const cannons = (): void => {
          if (canceled) return;
          void fire({
            particleCount: 3,
            angle: 60,
            spread: 55,
            origin: { x: 0, y: 0.7 },
            colors,
            disableForReducedMotion: true,
          });
          void fire({
            particleCount: 3,
            angle: 120,
            spread: 55,
            origin: { x: 1, y: 0.7 },
            colors,
            disableForReducedMotion: true,
          });
          if (performance.now() < end) requestAnimationFrame(cannons);
        };
        requestAnimationFrame(cannons);
      });
    return (): void => {
      canceled = true;
      stop?.();
    };
  }, [from]);
  return (
    <canvas ref={canvasRef} className="grad-confetti" aria-hidden="true" />
  );
}
