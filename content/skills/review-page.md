---
skill_id: review-page
updated: 2026-12-01
---

# Review Page

Put finished work on a page the reviewer opens on a phone, approves or sends back item by item, and answers your open questions on, then read the answers back.

## Use this when

Your agent has made something a person needs to watch, hear, open or compare: videos, renders, images, audio, a running app or site, a build or a set of files. A one-line answer, a diff or a status update goes in a message instead.

## How it works

1. The agent writes a small `review.json` manifest: one item per deliverable, a question only for each decision the work waits on, with its recommendation already selected, and a status line saying what happens once an item is approved.
2. It builds the page with the `@uppercut-labs/review-page` kit, serves it on the local machine only, and checks that the page loads, that videos can seek and that the answers endpoint responds.
3. It puts a reverse proxy in front for the audience you choose, such as Tailscale Serve for your own devices. The page has no sign-in, so whoever the proxy lets in can read it and answer. It goes public only when you ask for that.
4. It sends you the link and says what is waiting. After you press Send, it reads every verdict, note and answer. Approved items go ahead. Items marked for changes are fixed and come back as new items for a fresh verdict. Unanswered items are asked about once more, and silence never counts as approval.
5. When the review is over, it archives the page, stops the server it started and removes the proxy path. The media and your answers are kept.

## Inputs and outputs

Provide the finished work and the decisions it waits on. You get a link that works on your phone, and your agent gets a verdict for every item and an answer to every question, saved beside the page. Secrets and private paths stay out of the manifest and the media folder, because anyone who can reach the page can read them.

## Try it

> Use Review Page to send me the three promo cuts for approval, with a question about the caption style.
