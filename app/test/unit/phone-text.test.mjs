// The phone's text size. On iPhone every page in the app follows it, and "Larger text" is never smaller than it.
// Read from the styles here, because only an iPhone or iPad has a text size to follow; it was looked at in the
// iPhone Simulator on December 22, 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { phoneTextWins } from '../../src/ui/big-text.js';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const follows = (css) => (css.match(/@supports \(font: -apple-system-body\) \{\s*([^{}]*)\{ font: -apple-system-body; \}/) || [])[1] || '';

test('the app\'s own screens and the website\'s pages inside the app both follow the phone\'s text size', () => {
  for (const path of ['src/redesign.css', 'src/app-tabbar.css']) {
    const rule = follows(read(path));
    assert.match(rule, /:not\(\.app-large-text\)/, path);
    assert.match(rule, /\.app-large-text\.tl-phone-text/, path + ': Larger text gives way to a larger phone setting');
  }
});

test('Larger text is the same size in both, and gives way only to a phone set larger', () => {
  const size = /html\.app-large-text \{ font-size: 118\.75%; \}/;
  assert.match(read('src/app.css'), size);
  assert.match(read('src/app-tabbar.css'), size);
  assert.equal(16 * 1.1875, 19);
  for (const points of [14, 17, 19]) assert.equal(phoneTextWins(points), false, String(points));
  for (const points of [21, 28, 53]) assert.equal(phoneTextWins(points), true, String(points));
  assert.equal(phoneTextWins(NaN), false);
});
