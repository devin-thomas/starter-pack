// Turns an agent reply into text runs and links.
// Pure: no React and no HTML. ReplyText renders the parts as elements.
//
// `[label](target)` is a link when the target is a same-site path (`/…`) or
// an https URL. A bare path such as `/phases/1#anchor` is a link too.
// An unclosed `[label](target` at the end of the string stays text, so a
// stream can finish the link on a later chunk.

export type ReplyTextPart = {
  readonly kind: "text";
  readonly text: string;
};

export type ReplyLinkPart = {
  readonly kind: "link";
  readonly text: string;
  readonly href: string;
  readonly external: boolean;
};

export type ReplyPart = ReplyTextPart | ReplyLinkPart;

const pathBody = /^\/[A-Za-z0-9][A-Za-z0-9._~!$&*+,;=:@%/?#-]*$/;
const httpsUrl = /^https:\/\/[A-Za-z0-9._~!$&*+,;=:@%/?#()-]+$/i;
const pathChar = /[A-Za-z0-9._~!$&*+,;=:@%/?#-]/;
const trailChar = /[.,;:!?]/;

type AllowedHref = {
  readonly href: string;
  readonly external: boolean;
};

type MarkdownHit =
  | {
      readonly kind: "link";
      readonly end: number;
      readonly text: string;
      readonly href: string;
      readonly external: boolean;
    }
  | { readonly kind: "plain"; readonly end: number }
  | { readonly kind: "partial" }
  | { readonly kind: "none" };

function allowedHref(target: string): AllowedHref | null {
  if (target === "/" || pathBody.test(target)) {
    return { href: target, external: false };
  }
  if (httpsUrl.test(target)) return { href: target, external: true };
  return null;
}

/** A finished bare path, or null when this `/` is not one. */
function barePath(
  source: string,
  index: number,
): { readonly href: string; readonly end: number } | null {
  if (source.charAt(index) !== "/") return null;
  if (source.charAt(index + 1) === "/") return null;
  const previous: string = index > 0 ? source.charAt(index - 1) : "";
  if (previous !== "" && /[A-Za-z0-9/]/.test(previous)) return null;
  let end: number = index + 1;
  while (end < source.length && pathChar.test(source.charAt(end))) end += 1;
  let href: string = source.slice(index, end);
  while (href.length > 1 && trailChar.test(href.charAt(href.length - 1))) {
    href = href.slice(0, -1);
    end -= 1;
  }
  if (!pathBody.test(href)) return null;
  return { href, end };
}

function scanTarget(
  source: string,
  targetStart: number,
):
  | {
      readonly kind: "link";
      readonly end: number;
      readonly href: string;
      readonly external: boolean;
    }
  | { readonly kind: "plain"; readonly end: number }
  | { readonly kind: "partial" } {
  let index: number = targetStart;
  let depth: number = 0;
  while (index < source.length) {
    const ch: string = source.charAt(index);
    if (ch === "\n" || ch === "\r") return { kind: "plain", end: index + 1 };
    if (ch === "(") {
      depth += 1;
      index += 1;
      continue;
    }
    if (ch === ")") {
      if (depth === 0) {
        const target: string = source.slice(targetStart, index);
        const end: number = index + 1;
        const allowed: AllowedHref | null = allowedHref(target);
        if (allowed === null) return { kind: "plain", end };
        return {
          kind: "link",
          end,
          href: allowed.href,
          external: allowed.external,
        };
      }
      depth -= 1;
      index += 1;
      continue;
    }
    index += 1;
  }
  return { kind: "partial" };
}

function markdownAt(source: string, start: number): MarkdownHit {
  if (source.charAt(start) !== "[") return { kind: "none" };
  let index: number = start + 1;
  while (index < source.length) {
    const ch: string = source.charAt(index);
    if (ch === "\n" || ch === "\r") return { kind: "none" };
    if (ch !== "]") {
      index += 1;
      continue;
    }
    if (index + 1 >= source.length) return { kind: "partial" };
    if (source.charAt(index + 1) !== "(") return { kind: "none" };
    const label: string = source.slice(start + 1, index);
    const target = scanTarget(source, index + 2);
    if (target.kind === "partial") return { kind: "partial" };
    if (label.trim() === "" || target.kind === "plain") {
      return { kind: "plain", end: target.end };
    }
    return {
      kind: "link",
      end: target.end,
      text: label,
      href: target.href,
      external: target.external,
    };
  }
  return { kind: "partial" };
}

function pushText(parts: ReplyPart[], text: string): string {
  if (text !== "") parts.push({ kind: "text", text });
  return "";
}

/** Split a reply into plain text and the links a learner can open. */
export function replyParts(source: string): readonly ReplyPart[] {
  const parts: ReplyPart[] = [];
  let text: string = "";
  let index: number = 0;
  while (index < source.length) {
    if (source.charAt(index) === "[") {
      const found: MarkdownHit = markdownAt(source, index);
      if (found.kind === "partial") {
        text += source.slice(index);
        break;
      }
      if (found.kind === "plain") {
        text += source.slice(index, found.end);
        index = found.end;
        continue;
      }
      if (found.kind === "link") {
        const image: boolean = index > 0 && source.charAt(index - 1) === "!";
        if (image) {
          text += source.slice(index, found.end);
          index = found.end;
          continue;
        }
        text = pushText(parts, text);
        parts.push({
          kind: "link",
          text: found.text,
          href: found.href,
          external: found.external,
        });
        index = found.end;
        continue;
      }
    }
    const path = barePath(source, index);
    if (path !== null) {
      text = pushText(parts, text);
      parts.push({
        kind: "link",
        text: path.href,
        href: path.href,
        external: false,
      });
      index = path.end;
      continue;
    }
    text += source.charAt(index);
    index += 1;
  }
  pushText(parts, text);
  return parts;
}
