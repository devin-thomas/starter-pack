import type { ReactElement } from "react";
import { replyParts } from "./reply-links";
import type { ReplyPart } from "./reply-links";

/** Agent reply text, with guide paths and https links as anchors. */
export function ReplyText({ text }: { readonly text: string }): ReactElement {
  const parts: readonly ReplyPart[] = replyParts(text);
  return (
    <>
      {parts.map((part: ReplyPart, index: number): ReactElement => {
        if (part.kind === "text") return <span key={index}>{part.text}</span>;
        if (!part.external) {
          return (
            <a key={index} href={part.href}>
              {part.text}
            </a>
          );
        }
        return (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {part.text}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        );
      })}
    </>
  );
}
