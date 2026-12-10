import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  analyticsAvailable,
  chooseAnalytics,
  readConsent,
  startAnalytics,
  subscribeConsent,
} from "./analytics";

// Opens the consent bar from "Analytics preferences" in the footer.
const openEvent: string = "starter:analytics-preferences";

/**
 * The analytics choice, styled like uppercut-labs.com's. It is a fixed overlay at the bottom
 * of the window, so showing or hiding it never moves the page.
 */
export function ConsentBar(): ReactElement | null {
  const [open, setOpen] = useState<boolean>(false);
  const allowRef = useRef<HTMLButtonElement>(null);
  useEffect((): (() => void) => {
    if (analyticsAvailable()) {
      if (readConsent() === null) setOpen(true);
      startAnalytics();
    }
    function show(): void {
      setOpen(true);
      requestAnimationFrame((): void => allowRef.current?.focus());
    }
    const stop: () => void = subscribeConsent((): void => setOpen(false));
    window.addEventListener(openEvent, show);
    return (): void => {
      stop();
      window.removeEventListener(openEvent, show);
    };
  }, []);
  if (!open) return null;
  return (
    <section className="analytics-choice" aria-label="Analytics preferences">
      <p>
        Allow analytics cookies? We use PostHog to see how far people get
        through Starter Pack and which options they pick, including session
        replays with form inputs masked.{" "}
        <a href="/about#privacy-and-your-progress">Privacy</a>
      </p>
      <div className="analytics-actions">
        <button
          ref={allowRef}
          type="button"
          data-analytics-allow
          onClick={(): void => chooseAnalytics("granted")}
        >
          Allow analytics
        </button>
        <button
          type="button"
          data-analytics-decline
          onClick={(): void => chooseAnalytics("denied")}
        >
          No thanks
        </button>
      </div>
    </section>
  );
}

/** The footer control that reopens the choice. */
export function AnalyticsSettings(): ReactElement {
  return (
    <button
      type="button"
      className="analytics-settings"
      onClick={(): void => {
        window.dispatchEvent(new Event(openEvent));
      }}
    >
      Analytics preferences
    </button>
  );
}
