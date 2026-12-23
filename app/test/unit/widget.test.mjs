// The widget sits on the Home Screen and the Lock Screen, where anyone can see it. Its words say
// nothing about the person, and it can read nothing they saved. These checks read the widget's
// own files; whether it looks right is a job for a real phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ios = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'ios', 'App');
const widget = join(ios, 'TidelightWidget');
const read = (...parts) => readFileSync(join(...parts), 'utf8');
// "key" = "words"; from a .strings file, comments left out.
const strings = (lang) => Object.fromEntries([...read(widget, `${lang}.lproj`, 'Localizable.strings').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^"([^"]+)"\s*=\s*"([^"]*)";$/gm)].map((m) => [m[1], m[2]]));
const swift = read(widget, 'TidelightWidget.swift');
// The code without its comment lines (a comment is a whole line here, so an address's "//" is safe).
const code = swift.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');

test('the widget has the same words in English and Spanish, and none is empty', () => {
  const en = strings('en');
  const es = strings('es');
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
  assert.ok(Object.keys(en).length >= 4);
  for (const key of Object.keys(en)) {
    assert.ok(en[key].trim() && es[key].trim(), key + ' is empty');
    assert.notEqual(en[key], es[key], key + ' is the same in both languages');
  }
});

test('every word the widget shows is one of those, or the app\'s name', () => {
  const en = strings('en');
  const shown = [...code.matchAll(/(?:Text|Label|choice|configurationDisplayName)\(\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(shown.length >= 6);
  for (const text of shown) assert.ok(text === 'Tidelight' || Object.prototype.hasOwnProperty.call(en, text), `"${text}" is written in the code, not in the word files`);
});

test('nothing on the widget is about the person, a mood, or a crisis', () => {
  const private_ = /suicid|crisis|988|911|mood|feel|sad|low|streak|check-?in|registro|ánimo|triste|racha|emergenc|safety|seguridad|help|ayuda|hotline|línea/i;
  for (const lang of ['en', 'es']) for (const [key, text] of Object.entries(strings(lang))) assert.ok(!private_.test(text), `${lang} ${key}: "${text}" should not be on a screen anyone can see`);
  // The system pictures it uses are plain ones.
  for (const [, symbol] of code.matchAll(/systemImage: "([^"]+)"|systemName: "([^"]+)"/g).map((m) => [m[0], m[1] || m[2]])) assert.ok(['leaf', 'wind', 'list.bullet'].includes(symbol), 'an unexpected picture: ' + symbol);
});

test('the widget can read nothing the person saved, and asks for nothing', () => {
  assert.ok(!/FileManager|appGroup|suiteName|URLSession|CLLocation|Keychain|HealthKit|Contacts/.test(code), 'the widget reaches for shared storage, the network, or the phone\'s data');
  // It keeps one number, in its own storage, which the app can't read: when a breathing minute
  // started on the widget ends. Nothing else is ever written or read.
  const uses = code.match(/UserDefaults[^\n]*/g) || [];
  assert.equal(uses.length, 2, 'the widget uses its storage somewhere new');
  assert.ok(uses.every((line) => /^UserDefaults\.standard\.(double|set)\(/.test(line) && line.includes('BreathingMinute.key')), uses.join(' | '));
  assert.ok(!existsSync(join(widget, 'TidelightWidget.entitlements')), 'the widget has entitlements (a shared container would let it read the app\'s data)');
  assert.match(code, /policy: \.never/, 'the widget never refreshes by itself: outside a breathing minute there is nothing on it that changes');
  assert.ok(!/policy: \.(atEnd|after)/.test(code));
});

test('a tap on the first widget opens the app at one of three named places, through the app\'s own address', () => {
  const addresses = [...code.matchAll(/URL\(string: "([^"]+)"\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(addresses, ['tidelight://open/breathe', 'tidelight://open/home', 'tidelight://open/plan']);
  const plist = read(ios, 'App', 'Info.plist');
  assert.match(plist, /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>tidelight<\/string>\s*<\/array>/, 'the app answers to tidelight://');
  const plugin = read(ios, 'App', 'TidelightPlugin.swift');
  assert.match(plugin, /\["plan": "#tl-plan", "breathe": "#tl-breathe", "ground": "#tl-ground", "journal": "#ci-journal", "hope": "#app-hope"\]/, 'the app knows these places by name and no others');
  assert.match(plugin, /url\.scheme == "tidelight", url\.host == "open"/, 'and ignores any other address');
});

// The calm scene (December 22, 2026): a picture that follows the clock, and one button the person chooses.
const sceneCode = read(widget, 'TidelightScene.swift').split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
const cases = sceneCode.match(/case (picture[^\n]*)/)[1].split(',').map((c) => c.trim());

test('the calm scene shows only words from the word files, and none when the person chose just the picture', () => {
  const en = strings('en');
  const words = [...sceneCode.matchAll(/"((?:widget|scene)\.[a-z.]+)"/g)].map((m) => m[1]);
  assert.ok(words.length >= 12);
  for (const key of words) assert.ok(Object.prototype.hasOwnProperty.call(en, key), key + ' has no words');
  assert.match(sceneCode, /case \.picture: return nil/);
  assert.ok(!/Text\("(?!widget\.|scene\.)/.test(sceneCode), 'words written in the code');
  assert.ok(!/systemName|systemImage/.test(sceneCode));
});

test('the calm scene stores nothing, reads nothing about the person, and asks for nothing', () => {
  assert.ok(!/UserDefaults|FileManager|appGroup|suiteName|URLSession|CLLocation|Keychain|HealthKit|Contacts/.test(sceneCode));
});

test('each choice for its button opens a place the app knows', () => {
  const plugin = read(ios, 'App', 'TidelightPlugin.swift');
  const page = readFileSync(join(ios, '..', '..', 'src', 'redesign.js'), 'utf8');
  const known = Object.fromEntries([...plugin.match(/openTargets = \[([^\]]*)\]/)[1].matchAll(/"([a-z]+)": "(#[a-z-]+)"/g)].map((m) => [m[1], m[2]]));
  for (const name of cases) {
    const word = name === 'picture' ? 'home' : name;
    assert.ok(sceneCode.includes(`case .${name}: return URL(string: "tidelight://open/${word}")!`), name + ' opens somewhere else');
    if (word !== 'home') { assert.ok(known[word], word + ' is not known to the app'); assert.ok(page.includes(`'${known[word]}'`), known[word] + ' is not known to the page'); }
  }
});

test('its button is readable: white on its green passes 4.5 to 1', () => {
  const hex = sceneCode.match(/\.background\(Color\(hex: 0x([0-9A-F]{6})\), in: Capsule/)[1];
  const part = (i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  assert.ok(1.05 / (0.2126 * part(0) + 0.7152 * part(2) + 0.0722 * part(4) + 0.05) >= 4.5);
});

test('the widget is its own target inside the app, with no team or signing identity chosen for it', () => {
  const project = read(ios, 'App.xcodeproj', 'project.pbxproj');
  assert.match(project, /PRODUCT_BUNDLE_IDENTIFIER = org\.tidelight\.app\.widget;/);
  assert.match(project, /Embed Foundation Extensions/);
  assert.match(project, /TidelightScene\.swift in Sources \*\/ = /);
  assert.ok(!/DEVELOPMENT_TEAM = [A-Z0-9]{6,}/.test(project), 'a development team is set in the project');
  assert.match(read(widget, 'Info.plist'), /com\.apple\.widgetkit-extension/);
});
