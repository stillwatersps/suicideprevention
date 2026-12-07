// The app copies the same website folders the publish step publishes, so a new page is never
// missing from the app (a footer link to it would lead nowhere, and the offline list would ask for it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const listIn = (text) => text.split(/[\s,]+/).map((item) => item.replace(/['";]/g, '')).filter(Boolean);

test('tools/build.mjs copies every folder and file the website publishes', () => {
  const build = read('tools/build.mjs').match(/const SITE_ITEMS = \[([\s\S]*?)\];/);
  const publish = read('../.github/workflows/site.yml').match(/for item in ([^;]+); do/);
  assert.ok(build && publish, 'both lists are where this test looks for them');
  const app = listIn(build[1]).sort();
  // .nojekyll tells GitHub Pages how to serve the site; the app has no use for it.
  const site = listIn(publish[1]).filter((item) => item !== '.nojekyll').sort();
  assert.deepEqual(app, site);
});
