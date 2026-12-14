// The AI app step: which subscriptions the learner has, then, for the one they
// will use, what to do next. Every fact here comes from the provider's own
// pages, read 2026-12-05, and each follow-up links them.
import type { ReactElement, ReactNode } from "react";
import { BrandIcon, Icon } from "./Icons";
import type { BrandName } from "./Icons";
import {
  otherAppNote,
  primaryProvider,
  providerIds,
  setupQuestions,
} from "./flow";
import type {
  FlowEvent,
  FlowState,
  ProviderId,
  SetupQuestion,
  SubscriptionId,
} from "./flow";

type Provider = {
  readonly company: string;
  readonly products: string;
  /** The company's logo, then the app's; OpenAI markets with one logo for both. */
  readonly marks: readonly BrandName[];
};

const providers: Readonly<Record<ProviderId, Provider>> = {
  anthropic: {
    company: "Anthropic",
    products: "Claude",
    marks: ["anthropic", "claude"],
  },
  xai: { company: "xAI", products: "Grok", marks: ["xai", "grok-bot"] },
  google: {
    company: "Google",
    products: "Gemini and Antigravity",
    marks: ["google", "gemini"],
  },
  openai: {
    company: "OpenAI",
    products: "ChatGPT and Codex",
    marks: ["chatgpt"],
  },
};

/**
 * Devin's short on chatbots versus harnesses, "You might already pay for an
 * AI agent" (@uppercut-labs, published 2026-11-30, 1:42).
 */
const harnessVideo: string | undefined =
  "https://www.youtube.com/shorts/ODUa4NkN6Sc";

type Surface = {
  readonly name: string;
  readonly mark: BrandName;
  readonly kind: "Chatbot" | "Harness" | "Cloud agent";
};

type Source = readonly [label: string, href: string];

type Question = {
  readonly key: SetupQuestion;
  readonly legend: string;
  readonly options: Readonly<Record<string, string>>;
  /** What to do for each answer. */
  readonly then: Readonly<Record<string, ReactNode>>;
  /** Asked only when an earlier answer leads here. */
  readonly when?: (setup: FlowState["choices"]["setup"]) => boolean;
};

type Setup = {
  /** What the plan includes, chatbot first, then what does more. */
  readonly surfaces: readonly Surface[];
  readonly intro: ReactNode;
  readonly questions: readonly Question[];
  readonly sources: readonly Source[];
};

const setups: Readonly<Record<ProviderId, Setup>> = {
  anthropic: {
    surfaces: [
      { name: "Claude", mark: "claude", kind: "Chatbot" },
      { name: "Claude Code", mark: "claude", kind: "Harness" },
    ],
    intro: (
      <>
        Claude Pro includes the Claude app and Claude Code, and you can reach
        both from your computer and your phone. Claude Code is a harness: it
        works in your project’s files, runs commands and keeps going on long
        tasks, so it can do far more than chatting in the Claude app.
      </>
    ),
    questions: [
      {
        key: "anthropic.computer",
        legend: "Is Claude Code on a computer you use?",
        options: { yes: "Yes", "not-yet": "Not yet" },
        then: {
          yes: (
            <>
              Your phone can steer that session: Remote Control opens it in the
              Claude app or at claude.ai/code. Keep the computer on while you
              work.
            </>
          ),
          "not-yet": (
            <>
              Start in the Claude app now. Your agent installs Claude Code
              during Computer Setup in Phase 2, and Claude Code on the web runs
              sessions in the cloud until then.
            </>
          ),
        },
      },
    ],
    sources: [
      ["Remote Control", "https://code.claude.com/docs/en/remote-control"],
      [
        "Claude Code on the web",
        "https://code.claude.com/docs/en/claude-code-on-the-web",
      ],
    ],
  },
  xai: {
    surfaces: [
      { name: "Grok", mark: "xai", kind: "Chatbot" },
      { name: "Grok Bot", mark: "grok-bot", kind: "Cloud agent" },
      { name: "Grok Build", mark: "cursor", kind: "Harness" },
    ],
    intro: (
      <>
        X Premium includes Grok, Grok Bot and Grok Build. Grok Bot is an agent
        with its own cloud computer, and Grok Build is a developer harness. Both
        work in files and run commands, so they do far more than chatting with
        Grok.
      </>
    ),
    questions: [
      {
        key: "xai.app",
        legend: "Which will you start with?",
        options: {
          "grok-bot": "Grok Bot, for most of Starter Pack",
          "grok-build": "Grok Build, if you’re comfortable in a developer tool",
        },
        then: {
          "grok-bot": (
            <>
              Grok Bot works on its own cloud computer, so Phase 1 needs no
              computer of your own. Install the Grok Bot app on your iPhone or
              Android phone and sign in.
            </>
          ),
          "grok-build": (
            <>
              Grok Build is the desktop app and the grok terminal agent, with
              cloud agents you steer from the Grok Build iPhone app. On Android,
              use{" "}
              <a
                href="https://cursor.com/agents"
                target="_blank"
                rel="noopener noreferrer"
              >
                Grok Build in the browser
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              . To reach your own computer from the phone, keep it awake with
              Grok Build running.
            </>
          ),
        },
      },
    ],
    sources: [
      ["Grok Bot", "https://docs.grok.com/grok-bot/overview"],
      [
        "Grok Build on your phone",
        "https://docs.grok.com/build/agents-window/cloud-agent/mobile",
      ],
    ],
  },
  google: {
    surfaces: [
      { name: "Gemini", mark: "gemini", kind: "Chatbot" },
      { name: "Antigravity", mark: "antigravity", kind: "Harness" },
    ],
    intro: (
      <>
        Google AI Pro includes Gemini and Antigravity, and you can reach both
        from your computer and your phone. Antigravity is a harness: it works in
        your project’s files, runs commands and keeps going on long tasks, so it
        can do far more than the Gemini chat app.
      </>
    ),
    questions: [
      {
        key: "google.start",
        legend:
          "Are you ready to go into Antigravity, or do you want to start with Gemini?",
        options: {
          antigravity: "Go into Antigravity",
          gemini: "Start with Gemini, move to Antigravity later",
        },
        then: {
          antigravity: null,
          gemini: (
            <>
              Open the Gemini app, choose Task instead of Chat, and paste the
              Starter Pack prompt. In Phase 2 your agent moves your work into
              Antigravity, where it can do more.
            </>
          ),
        },
      },
      {
        key: "google.remote",
        legend:
          "Can you reach Antigravity on your computer with Remote Control?",
        when: (setup) => setup?.["google.start"] === "antigravity",
        options: {
          ready: "Yes, it’s set up",
          installed: "It’s installed, but Remote Control is off",
          none: "No computer with Antigravity yet",
        },
        then: {
          ready: (
            <>
              Open antigravity.google.com on your phone, sign in with the same
              Google account, and pick your computer. Keep it awake while you
              work.
            </>
          ),
          installed: (
            <>
              Turn on Enable Remote Control in the Antigravity app, or run{" "}
              <code>agy remote-control start</code>. Then open
              antigravity.google.com on your phone and pick your computer.
            </>
          ),
          none: (
            <>
              Use Remote Agents: open antigravity.google.com on your phone and
              start an agent on a Google cloud computer. Google is still rolling
              Remote Agents out to personal AI Pro and Ultra accounts; if you
              don’t see them yet, start in Gemini Task mode.
            </>
          ),
        },
      },
    ],
    sources: [
      ["Remote Control", "https://antigravity.google/docs/remote-control/"],
      ["Remote Agents", "https://antigravity.google/docs/remote-agents/"],
    ],
  },
  openai: {
    surfaces: [
      { name: "ChatGPT", mark: "chatgpt", kind: "Chatbot" },
      { name: "Codex", mark: "codex", kind: "Harness" },
    ],
    intro: (
      <>
        ChatGPT Plus includes ChatGPT and Codex, and you can reach both from
        your computer and your phone. Codex is a harness: it works in your
        project’s files, runs commands and keeps going on long tasks, so it can
        do far more than chatting in ChatGPT.
      </>
    ),
    questions: [
      {
        key: "openai.desktop",
        legend: "Is the ChatGPT desktop app on a computer you use?",
        options: { yes: "Yes", "not-yet": "Not yet" },
        then: {
          yes: (
            <>
              Your phone can steer Codex on that computer: connect it from the
              desktop app with its QR code.
            </>
          ),
          "not-yet": (
            <>
              Start in the ChatGPT app. Codex cloud tasks run without your
              computer, and your agent sets up Codex on your computer in Phase
              2.
            </>
          ),
        },
      },
    ],
    sources: [
      [
        "Remote connections",
        "https://learn.chatgpt.com/docs/remote-connections",
      ],
      ["Codex cloud", "https://learn.chatgpt.com/docs/cloud"],
    ],
  },
};

type SubscriptionStepProps = {
  readonly choices: FlowState["choices"];
  readonly onEvent?: ((event: FlowEvent) => void) | undefined;
};

function RadioGroup({
  name,
  legend,
  options,
  selected,
  onPick,
}: {
  readonly name: string;
  readonly legend: string;
  readonly options: Readonly<Record<string, ReactNode>>;
  readonly selected: string | undefined;
  readonly onPick: (value: string) => void;
}): ReactElement {
  return (
    <fieldset className="subscription-radios">
      <legend>{legend}</legend>
      {Object.entries(options).map(
        ([value, label]): ReactElement => (
          <label key={value}>
            <input
              type="radio"
              name={name}
              value={value}
              checked={selected === value}
              onChange={(): void => onPick(value)}
            />
            <span>{label}</span>
          </label>
        ),
      )}
    </fieldset>
  );
}

export function SubscriptionStep({
  choices,
  onEvent,
}: SubscriptionStepProps): ReactElement {
  const owned: readonly SubscriptionId[] = choices.subscriptions ?? [];
  const companies: readonly ProviderId[] = providerIds.filter((id) =>
    owned.includes(id),
  );
  const primary: ProviderId | undefined = primaryProvider(choices);
  const setup = choices.setup ?? {};
  const toggle = (id: SubscriptionId, on: boolean): void =>
    onEvent?.({
      type: "subscriptions",
      value: on ? [...owned, id] : owned.filter((item) => item !== id),
    });
  return (
    <div className="subscription-step">
      <fieldset className="step-choices subscription-choices">
        <legend className="sr-only">Which AI subscriptions do you have?</legend>
        {providerIds.map((id): ReactElement => {
          const provider: Provider = providers[id];
          const on: boolean = owned.includes(id);
          return (
            <div
              className={`step-choice-tile${on ? " is-selected" : ""}`}
              key={id}
            >
              <label className="step-choice-control">
                <input
                  type="checkbox"
                  name="subscriptions"
                  value={id}
                  checked={on}
                  onChange={(event): void => toggle(id, event.target.checked)}
                />
                <span className="subscription-marks" aria-hidden="true">
                  {provider.marks.map(
                    (mark): ReactElement => (
                      <BrandIcon key={mark} name={mark} size={24} />
                    ),
                  )}
                </span>
                <span className="step-choice-name">
                  {provider.company}
                  <span className="subscription-products">
                    {provider.products}
                  </span>
                </span>
              </label>
            </div>
          );
        })}
        <div
          className={`step-choice-tile${owned.includes("other") ? " is-selected" : ""}`}
        >
          <label className="step-choice-control">
            <input
              type="checkbox"
              name="subscriptions"
              value="other"
              checked={owned.includes("other")}
              onChange={(event): void => toggle("other", event.target.checked)}
            />
            <span className="subscription-marks" aria-hidden="true">
              <BrandIcon name="muse-color" size={24} />
              <BrandIcon name="opencode" size={24} />
            </span>
            <span className="step-choice-name">
              Other
              <span className="subscription-products">
                Muse, OpenCode, and more
              </span>
            </span>
          </label>
        </div>
        <div
          className={`step-choice-tile${owned.includes("none") ? " is-selected" : ""}`}
        >
          <label className="step-choice-control">
            <input
              type="checkbox"
              name="subscriptions"
              value="none"
              checked={owned.includes("none")}
              onChange={(event): void => toggle("none", event.target.checked)}
            />
            <span className="subscription-marks" aria-hidden="true">
              <Icon name="circle-question-mark" size={24} />
            </span>
            <span className="step-choice-name">None yet</span>
          </label>
        </div>
      </fieldset>

      {owned.includes("other") && (
        <p className="subscription-answer" role="status">
          {otherAppNote}
        </p>
      )}

      {owned.includes("none") && (
        <section
          className="subscription-setup"
          aria-label="Getting a subscription"
        >
          <p>
            Starter Pack expects one paid plan. In order of preference: Claude
            Pro ($20 a month), X Premium for Grok ($30), Google AI Pro ($19.99)
            or ChatGPT Plus ($20). Subscribe to one, then pick it here.
          </p>
          <p>
            <a className="text-link" href="/recommendations#choose-your-agent">
              Compare what each plan includes
            </a>
          </p>
        </section>
      )}

      {companies.length > 1 && (
        <RadioGroup
          name="primary-subscription"
          legend="Which one will you use for Starter Pack?"
          options={Object.fromEntries(
            companies.map((id) => [id, providers[id].company]),
          )}
          selected={primary}
          onPick={(value: string): void =>
            onEvent?.({ type: "primary", value })
          }
        />
      )}

      {primary !== undefined && (
        <section
          className="subscription-setup"
          aria-labelledby="subscription-setup-title"
        >
          <h2 id="subscription-setup-title">
            <BrandIcon
              name={providers[primary].marks[0] ?? "chatgpt"}
              size={20}
            />
            {`With your ${providers[primary].company} subscription`}
          </h2>
          <ul
            className="subscription-surfaces"
            aria-label="What your plan includes"
          >
            {setups[primary].surfaces.map(
              (surface: Surface): ReactElement => (
                <li key={surface.name} data-kind={surface.kind}>
                  <BrandIcon name={surface.mark} size={24} />
                  <span>
                    <strong>{surface.name}</strong>
                    <span>{surface.kind}</span>
                  </span>
                </li>
              ),
            )}
          </ul>
          <p>{setups[primary].intro}</p>
          {harnessVideo !== undefined && (
            <p>
              <a
                className="text-link"
                href={harnessVideo}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BrandIcon name="youtube" size={16} />
                Watch on YouTube: You might already pay for an AI agent (1:42)
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
          )}
          {setups[primary].questions
            .filter((question) => question.when?.(setup) ?? true)
            .map((question): ReactElement => {
              const answer: string | undefined = setup[question.key];
              const then: ReactNode =
                answer === undefined ? null : question.then[answer];
              return (
                <div className="subscription-question" key={question.key}>
                  <RadioGroup
                    name={question.key}
                    legend={question.legend}
                    options={question.options}
                    selected={answer}
                    onPick={(value: string): void =>
                      onEvent?.({ type: "answer", key: question.key, value })
                    }
                  />
                  {then !== null && then !== undefined && (
                    <p className="subscription-answer" role="status">
                      {then}
                    </p>
                  )}
                </div>
              );
            })}
          <p className="subscription-sources">
            From the provider:{" "}
            {setups[primary].sources.map(
              ([label, href], index): ReactElement => (
                <span key={href}>
                  {index > 0 && " · "}
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </span>
              ),
            )}
          </p>
        </section>
      )}
    </div>
  );
}

/** Every allowed answer, for tests and the bot's grounding. */
export const subscriptionSetupKeys: readonly SetupQuestion[] = Object.keys(
  setupQuestions,
) as SetupQuestion[];
