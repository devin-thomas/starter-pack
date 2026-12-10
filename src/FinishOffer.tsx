import type { ReactElement } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "./Icons";
import { cn } from "@/lib/utils";
import { track } from "./analytics";

/**
 * The one Uppercut Labs card, shown only when all of Starter Pack is done (the
 * Phase 3 finish). An invitation, never a gate: no price, no popup, no
 * dismiss, no storage. It links to the uppercut-labs.com front page, which
 * lists every session.
 */
export const finishOffer = {
  heading: "Work on it with Devin",
  body: "In a session on Google Meet, Devin helps you take your project further on screen share.",
  action: "Book a session with Devin",
  href: "https://uppercut-labs.com/?ref=starter-finish",
} as const;

export function FinishOffer(): ReactElement {
  return (
    <section className="finish-offer" aria-labelledby="finish-offer-heading">
      <div className="finish-offer-head">
        <img
          className="brand-icon"
          src="/uppercut-labs-logo.png"
          alt=""
          width={28}
          height={28}
        />
        <h2 id="finish-offer-heading">{finishOffer.heading}</h2>
      </div>
      <p>{finishOffer.body}</p>
      <a
        className={cn(
          buttonVariants({ variant: "outline", size: "lg" }),
          "finish-offer-action",
        )}
        href={finishOffer.href}
        target="_blank"
        rel="noopener"
        onClick={(): void =>
          // No sendBeacon: WebKit reports a queued beacon that it then never sends (iPhone runs
          // showed no starter_upsell_clicked). A new tab keeps this page open, so fetch is fine.
          track("starter_upsell_clicked", { phase: 3, ref: "starter-finish" })
        }
      >
        {finishOffer.action}
        <Icon name="arrow-right" size={16} />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </section>
  );
}
