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
 * The analytics choice: one short line, a Privacy link and two equal-size buttons in a slim bar
 * docked to the bottom of the window. It is a fixed overlay, so showing or hiding it never moves the page.
 * What is collected is written on the Privacy page the link opens, not on the bar.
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
    <section className="analytics-choice" aria-label="Cookie preferences">
      <p>
        We use cookies to improve this site.{" "}
        <a href="/about#privacy-and-your-progress">Privacy</a>
      </p>
      <div className="analytics-actions">
        <button
          type="button"
          data-analytics-decline
          onClick={(): void => chooseAnalytics("denied")}
        >
          Decline
        </button>
        <button
          ref={allowRef}
          type="button"
          data-analytics-allow
          onClick={(): void => chooseAnalytics("granted")}
        >
          Accept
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
