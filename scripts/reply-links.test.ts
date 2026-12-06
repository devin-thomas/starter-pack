import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { ReplyText } from "../src/ReplyText";
import { replyParts } from "../src/reply-links";
import type { ReplyPart } from "../src/reply-links";

const guide = "/phases/1#prepare-your-apps-and-accounts";

function html(text: string): string {
  return renderToString(createElement(ReplyText, { text }));
}

test("a markdown guide link becomes a same-site link and the sentence stays around it", () => {
  const source = `Details are in [the Prepare your apps and accounts section](${guide}).`;
  assert.deepEqual(replyParts(source), [
    { kind: "text", text: "Details are in " },
    {
      kind: "link",
      text: "the Prepare your apps and accounts section",
      href: guide,
      external: false,
    },
    { kind: "text", text: "." },
  ] satisfies readonly ReplyPart[]);
});

test("an https markdown link is external, including parentheses in the path", () => {
  assert.deepEqual(
    replyParts("[docs](https://starter.uppercut-labs.com/phases/1)"),
    [
      {
        kind: "link",
        text: "docs",
        href: "https://starter.uppercut-labs.com/phases/1",
        external: true,
      },
    ],
  );
  assert.deepEqual(
    replyParts("[page](https://en.wikipedia.org/wiki/GitHub_(app))"),
    [
      {
        kind: "link",
        text: "page",
        href: "https://en.wikipedia.org/wiki/GitHub_(app)",
        external: true,
      },
    ],
  );
  assert.deepEqual(replyParts("[home](/)"), [
    { kind: "link", text: "home", href: "/", external: false },
  ]);
});

test("a bare site path becomes a link and the sentence punctuation stays text", () => {
  assert.deepEqual(replyParts(`Guide section: ${guide}`), [
    { kind: "text", text: "Guide section: " },
    { kind: "link", text: guide, href: guide, external: false },
  ]);
  assert.deepEqual(replyParts(`Open ${guide}. Then stop.`), [
    { kind: "text", text: "Open " },
    { kind: "link", text: guide, href: guide, external: false },
    { kind: "text", text: ". Then stop." },
  ]);
  assert.deepEqual(replyParts(`(${guide})`), [
    { kind: "text", text: "(" },
    { kind: "link", text: guide, href: guide, external: false },
    { kind: "text", text: ")" },
  ]);
});

test("rejected targets and other prose stay plain text", () => {
  const sources: readonly string[] = [
    "[click](javascript:alert(1))",
    "[click](JavaScript:alert(1))",
    "[click](data:text/html,hi)",
    "[click](//evil.example/phish)",
    "[click](http://example.com)",
    "[click](HTTP://example.com)",
    "[click](not a url)",
    "[click]()",
    "[](/phases/1)",
    "[click](https://)",
    "See https://example.com/docs",
    "See //evil.example/phish",
    "and/or stays words",
    "phases/1 is not a path",
    "#prepare-your-apps-and-accounts",
    "[guide][1]",
    "![map](/phases/1)",
  ];
  for (const source of sources) {
    assert.deepEqual(replyParts(source), [{ kind: "text", text: source }], source);
  }
});

test("a half-received link stays text until the closing parenthesis arrives", () => {
  const partial = "Details are in [the section](/phases/1";
  assert.deepEqual(replyParts(partial), [{ kind: "text", text: partial }]);
  assert.deepEqual(replyParts("See [the section"), [
    { kind: "text", text: "See [the section" },
  ]);
  assert.deepEqual(
    replyParts("Read [guide](/phases/1#anchor) and [more"),
    [
      { kind: "text", text: "Read " },
      {
        kind: "link",
        text: "guide",
        href: "/phases/1#anchor",
        external: false,
      },
      { kind: "text", text: " and [more" },
    ],
  );
  assert.deepEqual(replyParts(`${partial}#anchor).`), [
    { kind: "text", text: "Details are in " },
    {
      kind: "link",
      text: "the section",
      href: "/phases/1#anchor",
      external: false,
    },
    { kind: "text", text: "." },
  ]);
});

test("reply text renders anchors and escapes the rest", () => {
  const linked = html(
    `Details are in [the Prepare your apps and accounts section](${guide}).`,
  );
  assert.match(
    linked,
    new RegExp(
      `<a href="${guide}">the Prepare your apps and accounts section</a>`,
    ),
  );
  assert.equal(linked.includes("target="), false);
  assert.equal(linked.includes("dangerouslySetInnerHTML"), false);

  const external = html("[docs](https://starter.uppercut-labs.com/phases/1)");
  assert.match(external, /target="_blank"/);
  assert.match(external, /rel="noopener noreferrer"/);
  assert.match(external, /opens in a new tab/);

  const query = html("[next](/phases/1?a=1&b=2)");
  assert.match(query, /href="\/phases\/1\?a=1&amp;b=2"/);

  const hostile =
    "See <img src=x onerror=alert(1)> and [go](javascript:alert(1))";
  const rendered = html(hostile);
  assert.equal(rendered.includes("<img"), false);
  assert.equal(rendered.includes("<a"), false);
  assert.match(rendered, /&lt;img/);
  assert.match(rendered, /javascript:alert\(1\)/);

  const pending = html("Details are in [the section](/phases/1");
  assert.equal(pending.includes("<a"), false);
  assert.match(pending, /\[the section\]\(\/phases\/1/);
});
