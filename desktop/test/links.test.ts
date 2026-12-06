// Links the window is allowed to follow. Same-site paths stay. Absolute links to
// the site's own origins become app:// pages. Anything else https, http or mailto
// opens outside. The window never navigates away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideNavigation, SITE_ORIGINS } from '../electron/links.ts';

const APP = 'app://local';

test('the site origins are the ones the preview publishes', () => {
  assert.ok(SITE_ORIGINS.includes('https://starter.uppercut-labs.com'));
  assert.ok(SITE_ORIGINS.includes('https://starter.devthomas.site'));
  assert.ok(SITE_ORIGINS.includes('https://starter-pack.uppercut-labs.workers.dev'));
});

test('a same-site path stays in the window', () => {
  assert.deepEqual(decideNavigation('app://local/phases/1', APP), { kind: 'stay' });
  assert.deepEqual(decideNavigation('app://local/start/github#checks', APP), { kind: 'stay' });
});

test('an absolute link to a site origin opens inside the app', () => {
  assert.deepEqual(decideNavigation('https://starter.uppercut-labs.com/phases/1', APP), { kind: 'in-app', url: 'app://local/phases/1' });
  assert.deepEqual(decideNavigation('https://starter.devthomas.site/start/github?from=reply#ask', APP), {
    kind: 'in-app',
    url: 'app://local/start/github?from=reply#ask',
  });
  assert.deepEqual(decideNavigation('https://starter-pack.uppercut-labs.workers.dev/guide', APP), { kind: 'in-app', url: 'app://local/guide' });
});

test('any other https link opens in the browser and the window does not follow it', () => {
  assert.deepEqual(decideNavigation('https://github.com/devin-thomas', APP), { kind: 'external', url: 'https://github.com/devin-thomas' });
  assert.deepEqual(decideNavigation('http://example.com/docs', APP), { kind: 'external', url: 'http://example.com/docs' });
  assert.deepEqual(decideNavigation('mailto:starter@uppercut-labs.com', APP), { kind: 'external', url: 'mailto:starter@uppercut-labs.com' });
});

test('a link that is not a page is refused', () => {
  assert.deepEqual(decideNavigation('file:///etc/passwd', APP), { kind: 'deny' });
  assert.deepEqual(decideNavigation('not a url', APP), { kind: 'deny' });
  assert.deepEqual(decideNavigation('javascript:alert(1)', APP), { kind: 'deny' });
});
