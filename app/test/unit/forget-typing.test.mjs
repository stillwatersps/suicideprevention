// The phone's own Undo and Redo must not bring back what the app took away. src/ui/forget-typing.js is the one place that
// has the phone forget it. A new Remove, Delete or Clear has to be in its list, or here with the reason it takes no typed words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const REMOVES = /export const REMOVES = '([^']+)'/.exec(read('src/ui/repeat-tap.js'))[1];
const LIST = /export const TAKES_AWAY = REMOVES \+ '([^']+)'/.exec(read('src/ui/forget-typing.js'))[1];
const TAKES_AWAY = (REMOVES + LIST).split(',').map((one) => one.trim());
const NO_TYPED_WORDS = {
  'tl-letter-remove': 'asks first', 'tl-supporting-stop': 'asks first', 'data-preset="delete"': 'asks first', 'ci-erase-start': 'asks first', 'tl-settings-erase': 'only opens the page that asks',
  'tl-yours-forget': 'choices, nothing typed', 'tl-course-again': 'ticks', 'tl-set-home-clear': 'one spot, nothing typed',
  'tl-set-health-remove': 'minutes, nothing typed', 'ci-prompt-clear': "the page's own words", 'tl-dev': 'for developers',
};

test('every button that says Remove, Delete or Clear has the phone forget what was typed, or says why not', () => {
  const pages = ['src/text/en.html', 'src/text/extras.en.html', 'src/text/redesign.en.html', '../check-in/index.html'].map(read).join('\n');
  const buttons = [...pages.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attributes, inside]) => ({ attributes, words: inside.replace(/<[^>]+>/g, '').trim() }))
    .filter(({ words }) => /\b(remove|delete|clear|forget)\b/i.test(words) && !/^keep/i.test(words));
  assert.ok(buttons.length > 20, 'the buttons are where this test looks: ' + buttons.length);
  const covers = (selector, attributes) => {
    const [kind, name] = [selector[0], selector.slice(1)];
    if (kind === '.') return new RegExp(`class="[^"]*(?<![\\w-])${name}(?![\\w-])`).test(attributes);
    if (kind === '#') return attributes.includes(`id="${name}"`);
    return new RegExp(`(?<![\\w-])${name.replace(/\]$/, '')}(?![\\w-])`).test(attributes);
  };
  const missing = buttons.filter(({ attributes }) => !TAKES_AWAY.some((one) => covers(one, attributes))
    && !Object.keys(NO_TYPED_WORDS).some((one) => (one.includes('=') ? attributes.includes(one) : new RegExp(`(?<![\\w-])${one}(?![\\w])`).test(attributes))));
  assert.deepEqual(missing, []);
});

test('the lock, Exit and the screens that keep nothing ask too, and nothing else reaches the phone\'s method', () => {
  assert.match(read('src/ui/forget-typing.js'), /'tidelight-back-from-exit', wordsGone/);
  for (const file of ['src/ui/lock.js', 'src/older-lock.js', 'src/ui/reframe.js', 'src/ui/letter.js']) assert.match(read(file), /wordsGone\(\)/, file);
  const scripts = readdirSync(new URL('../../src/', import.meta.url), { recursive: true }).filter((file) => file.endsWith('.js'));
  const users = scripts.filter((file) => /\bforgetTyping\b/.test(read('src/' + file))).sort();
  assert.deepEqual(users, ['native.js', 'ui/forget-typing.js']);
  for (const file of scripts.filter((one) => one !== 'ui/forget-typing.js' && /\bwordsGone\(\);/.test(read('src/' + one)))) assert.match(read('src/' + file), /import \{ wordsGone \} from '[^']*forget-typing\.js'/, file);
});

test('the iPhone has the method, and it empties the web view\'s own list', () => {
  const swift = read('ios/App/App/TidelightPlugin.swift');
  assert.match(swift, /CAPPluginMethod\(name: "forgetTyping"/);
  assert.match(swift, /@objc func forgetTyping\([^)]*\) \{\s*DispatchQueue\.main\.async \{ \[weak self\] in\s*self\?\.bridge\?\.webView\?\.undoManager\?\.removeAllActions\(\)\s*call\.resolve\(\)/);
});
