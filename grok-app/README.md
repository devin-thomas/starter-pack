# Starter Pack on Grok

This folder is the Grok app at <https://starterpack.apps.grok.bot>. It holds no pages of its own. One function, `api/site.mjs`, forwards every request to the live site at <https://starter.uppercut-labs.com> and returns its response.

Changes to the live site appear in the app right away, with nothing to publish. Publish the app again only when a file in this folder changes.

To preview it, run `npm start` in this folder with Node.js 22 or later and open <http://127.0.0.1:4173>. Set `PORT` to use another port. The tests are in [`scripts/grok-app.test.ts`](../scripts/grok-app.test.ts).
