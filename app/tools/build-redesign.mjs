// Adds the redesigned app (tabs, onboarding, streaks, meditation) to the app's copy of the Daily
// check-in, after tools/build.mjs and tools/build-extras.mjs have made app/www.
// Every word comes from src/text/redesign.<lang>.html. The safety frame of the page (crisis
// strip, Exit, Get Support Now, the Spanish link, the review notices, privacy, Support, the 988
// panel) is left exactly as it is; the new screens are added beside it.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ICONS, TABS } from '../src/ui/icons.js';
import { siteScreen } from './site-screens.mjs';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(appDir, 'www');
const PAGES = [
  { file: 'check-in/index.html', lang: 'en', up: '../', about: 'about/index.html' },
  { file: 'es/registro-diario/index.html', lang: 'es', up: '../../', about: 'es/acerca-de/index.html' },
];

export function blocks(lang) {
  const text = readFileSync(join(appDir, 'src', 'text', `redesign.${lang}.html`), 'utf8');
  const out = {};
  for (const m of text.matchAll(/<!-- BLOCK:([a-z0-9-]+) -->\n?([\s\S]*?)<!-- END -->/g)) out[m[1]] = m[2];
  return out;
}
// Each change must match exactly once, so a change elsewhere can't silently skip one.
function once(html, find, replace, what) {
  const count = typeof find === 'string' ? html.split(find).length - 1 : (html.match(new RegExp(find.source, 'g')) || []).length;
  if (count !== 1) throw new Error(`redesign, ${what}: expected 1 match, found ${count}`);
  return html.replace(find, replace);
}

// The Licenses screen: the notice each open-source package and the font asks to travel with the
// app, read from the installed packages and the font's license file, never retyped. Packages that
// share one notice are listed together above it. The texts stay in English in both languages.
const SHIPPED = ['@capacitor/core', '@capacitor/ios', '@capacitor/android', '@capacitor/preferences', '@capacitor/share', '@capacitor/local-notifications', 'tslib'];
// License files are wrapped by hand at about 80 letters, which reads as ragged lines on a phone.
// A long line is joined to the line after it; every word and every paragraph break is kept.
const unwrap = (text) => text.replace(/\r/g, '').trim().split('\n').reduce((out, line) => {
  const last = out[out.length - 1];
  if (last !== undefined && last.length >= 60 && line.trim() && !/^\s/.test(line)) out[out.length - 1] = last.trimEnd() + ' ' + line.trim();
  else out.push(line);
  return out;
}, []).join('\n');
function licenseNotices() {
  const groups = new Map();
  for (const name of SHIPPED) {
    const dir = join(appDir, 'node_modules', name);
    const file = ['LICENSE', 'LICENSE.txt', 'LICENSE.md'].map((f) => join(dir, f)).find(existsSync);
    if (!file) throw new Error(`redesign, licenses: no license file for ${name}. Run npm ci first.`);
    const text = unwrap(readFileSync(file, 'utf8'));
    const version = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version;
    if (!groups.has(text)) groups.set(text, []);
    groups.get(text).push(`${name} ${version}`);
  }
  const parts = [...groups].map(([text, names]) => ({ names: names.join(', '), text }));
  parts.push({ names: 'Literata (font)', text: unwrap(readFileSync(join(appDir, 'src', 'fonts', 'Literata-OFL.txt'), 'utf8')) });
  return parts;
}
// The notices (about 8 KB, in English for both languages) go in a file of their own, assets/licenses.js, loaded with
// the page and shared by both languages, so each page stays under its 300 KB limit (test/budget-test.mjs). They still
// travel with the app, as their makers ask. src/ui/licenses.js puts them on the screen as the app starts.
const licenseParts = licenseNotices();
const licenses = '          <div id="tl-licenses-text"></div>\n';

// Voice and sound files a founder may add later. The app reads this list instead of guessing,
// so a missing file is never requested.
function audioManifest() {
  const out = { voice: [], ambient: [] };
  for (const kind of Object.keys(out)) {
    const dir = join(appDir, 'assets', kind);
    if (!existsSync(dir)) continue;
    const walk = (folder, prefix) => {
      for (const name of readdirSync(folder, { withFileTypes: true })) {
        if (name.isDirectory()) walk(join(folder, name.name), prefix + name.name + '/');
        else if (/\.(mp3|m4a|wav|ogg)$/.test(name.name)) out[kind].push(prefix + name.name);
      }
    };
    walk(dir, '');
    cpSync(dir, join(www, 'assets', kind), { recursive: true });
  }
  return out;
}

// Two screens of the app show sections of the Get Help page, word for word: "What happens when
// you reach out to 988" and "Other ways to reach someone". Each is copied here from the app's
// copy of that page, in each language, and never retyped, so a screen can't drift from the page
// a reviewer reads. Where the page folds part of a section under "Show more", the screen shows
// all of it.
const HELP_PAGE = { en: 'get-help/index.html', es: 'es/obtener-ayuda/index.html' };
function helpSection(lang, id, titleId, bodyClass) {
  const html = readFileSync(join(www, HELP_PAGE[lang]), 'utf8');
  const found = html.match(new RegExp('<section id="' + id + '"[^>]*>([\\s\\S]*?)<\\/section>'));
  if (!found) throw new Error(`redesign, section ${id}: not found in ${HELP_PAGE[lang]}`);
  const title = (found[1].match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1];
  if (!title) throw new Error(`redesign, section ${id}: no heading in ${HELP_PAGE[lang]}`);
  let body = found[1].replace(/<h2[^>]*>[\s\S]*?<\/h2>/, '');
  body = body.replace(/<details class="more">\s*<summary>[\s\S]*?<\/summary>/, '').replace(/<\/details>/, '');
  if (/<details|<summary|<script|\bstyle=/.test(body)) throw new Error(`redesign, section ${id}: something unexpected is in it`);
  // A link to another part of the Get Help page has to say which page it means from here.
  body = body.replace(/href="#/g, `href="../${HELP_PAGE[lang].split('/').slice(-2, -1)[0]}/#`);
  return `<h2 class="tl-title" id="${titleId}">${title.trim()}</h2>\n          <div class="${bodyClass}">${body.trim()}\n          </div>`;
}
const expectSection = (lang) => helpSection(lang, 'what-to-expect', 'tl-expect-title', 'tl-expect-body');
const waysSection = (lang) => helpSection(lang, 'other-ways', 'tl-ways-title', 'tl-ways-body');

// "Helping someone you're worried about": the Help Someone page's own opening and its six sections
// (signs, five steps, the conversation, a child or teen, a post online, teachers and coaches, looking after yourself),
// word for word, for a screen on the Friends tab. Copied, never retyped, like the two above. The
// page's headings move down one level each, since the screen's title is the page's own.
const HELPING_PAGE = { en: 'help-someone/index.html', es: 'es/ayudar-a-alguien/index.html' };
const HELPING_SECTIONS = ['signs', 'five-steps', 'conversation', 'child-or-teen', 'online', 'school', 'yourself'];
function helpingPage(lang) {
  const html = readFileSync(join(www, HELPING_PAGE[lang]), 'utf8');
  const need = (found, what) => { if (!found) throw new Error(`redesign, helping: no ${what} in ${HELPING_PAGE[lang]}`); return found; };
  const title = need(html.match(/<h1 id="page-title">([\s\S]*?)<\/h1>/), 'title')[1].trim();
  const lead = need(html.match(/<p class="hero-lead">[\s\S]*?<\/p>/), 'opening line')[0];
  const urgent = need(html.match(/<p class="urgent">[\s\S]*?<\/p>/), 'urgent line')[0];
  const parts = HELPING_SECTIONS.map((id) => {
    let body = need(html.match(new RegExp('<section id="' + id + '"[^>]*>([\\s\\S]*?)<\\/section>')), 'section ' + id)[1];
    body = body.replace(/<details class="more">\s*<summary>[\s\S]*?<\/summary>/g, '').replace(/<\/details>/g, '');
    if (/<details|<summary|<script|\bstyle=/.test(body)) throw new Error(`redesign, helping: something unexpected is in section ${id}`);
    body = body.replace(/<(\/?)h3\b/g, '<$1h4').replace(/<(\/?)h2\b/g, '<$1h3').replace(/ id="[^"]*"/g, '');
    return body.trim();
  });
  // The urgent step first, above the opening line, so it is on a small phone's first screen (December 10, 2026).
  let body = [urgent, lead, ...parts].join('\n          ');
  // A link to another part of the Help Someone page has to say which page it means from here.
  body = body.replace(/href="#/g, `href="../${HELPING_PAGE[lang].split('/').slice(-2, -1)[0]}/#`);
  return `<h2 class="tl-title" id="tl-helping-title">${title}</h2>\n          <div class="tl-helping-body">${body}\n          </div>`;
}

const manifest = audioManifest();
// The Developer section shows which build phase this is, read from PROGRESS.md.
const progress = existsSync(join(appDir, 'PROGRESS.md')) ? readFileSync(join(appDir, 'PROGRESS.md'), 'utf8') : '';
const phase = ((progress.match(/^Current phase: (.*)$/m) || [])[1] || 'unknown').replace(/["<>&]/g, '');
for (const page of PAGES) {
  const b = blocks(page.lang);
  const path = join(www, page.file);
  let html = readFileSync(path, 'utf8');
  // The new screens go above the page's own review notice; the notice for the new words goes
  // right under it. Both notices stay on every screen.
  html = once(html, /( {6}<aside class="page-status review-note"[\s\S]*?<\/aside>\n)/,
    (all) => once(once(b.app, '          <!-- LICENSES -->\n', licenses, 'licenses'), '          <!-- EXPECT -->\n', '          ' + expectSection(page.lang) + '\n', '988 section').replace('          <!-- WAYS -->\n', '          ' + waysSection(page.lang) + '\n').replace('          <!-- HELPING -->\n', '          ' + helpingPage(page.lang) + '\n').replace(/ {10}<!-- SITE:([\w-]+) -->\n/g, (marker, name) => '          ' + siteScreen(www, page.lang, name) + '\n') + b.words.replace('<div class="tl-words" hidden>', `<div class="tl-words" hidden data-phase="${phase}" data-audio='${JSON.stringify(manifest)}'>`) + all + b.review, 'screens and review notice');
  // A heavy feeling in the five-question check-in shows support at the top of its results.
  html = once(html, '          <div class="ci-talk-first">', b['result-support'] + '          <div class="ci-talk-first">', 'result support');
  html = once(html, '  <footer class="site-footer"', b.tabbar + (b.overlays || '') + '  <footer class="site-footer"', 'tab bar');
  html = once(html, '</head>', `  <link rel="stylesheet" href="${page.up}assets/tokens.css">\n  <link rel="stylesheet" href="${page.up}assets/redesign.css">\n  <link rel="stylesheet" href="${page.up}assets/redesign-identity.css">\n</head>`, 'stylesheets');
  // Recorded voice, sound loops, and the two bundled fonts are files inside the app; the page may
  // use its own files only.
  html = once(html, "img-src 'self' blob:", "img-src 'self' blob:; media-src 'self'; font-src 'self'", 'media policy');
  writeFileSync(path, html);

  // About: the review list gains a line for the app's new words, marked pending like the rest.
  const aboutPath = join(www, page.about);
  let about = readFileSync(aboutPath, 'utf8');
  about = once(about, /( {12}<li><a href="\.\.\/(check-in|registro-diario)\/">[^\n]*<\/li>\n)/, (all) => all + b['about-app'], 'about review list');
  writeFileSync(aboutPath, about);
}

// iPhone: the app's pages run edge to edge, under the status bar. Every page in the app (the
// website's pages too) keeps its crisis strip clear of the status bar and the Dynamic Island.
function everyPage(dir, depth, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (entry.name !== 'assets') everyPage(join(dir, entry.name), depth + 1, out); } else if (entry.name.endsWith('.html')) out.push({ path: join(dir, entry.name), up: '../'.repeat(depth) });
  }
  return out;
}
// The app's five tabs, as plain links, for the website's pages inside the app (Get help, Not
// sure, For teens, and the rest). Without it those pages had no way back to the app's screens.
// Same order, icons, and names as the app's own bar; the names come from the same word blocks.
function siteTabBar(lang, up) {
  const b = blocks(lang);
  const word = (key) => { const found = b.words.match(new RegExp('data-word="' + key.replace('.', '\\.') + '">([^<]+)<')); if (!found) throw new Error(`redesign, tab bar: no word ${key} in ${lang}`); return found[1]; };
  const label = (b.tabbar.match(/aria-label="([^"]+)"/) || [])[1];
  if (!label) throw new Error(`redesign, tab bar: no spoken name in ${lang}`);
  const home = up + (lang === 'es' ? 'es/registro-diario/' : 'check-in/');
  const items = TABS.map((tab) => `      <li><a class="tl-tab" data-tl-tab-btn="${tab.id}" href="${home}${tab.id === 'home' ? '' : '#tl-' + tab.id}"><svg class="tl-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONS[tab.icon]}"/></svg><span class="tl-tab-label">${word('tab.' + tab.id)}</span></a></li>`).join('\n');
  return `  <nav class="tl-tabbar" id="tl-tabbar" aria-label="${label}">\n    <ul>\n${items}\n    </ul>\n  </nav>\n`;
}
// Spanish: 988 asks people who text in Spanish to send the word AYUDA. Where a Spanish link says
// so (on a Spanish page, or in a Spanish block of an English one), the app fills the word in, so
// nobody has to remember it in a hard moment. The link only
// opens the phone's Messages with 988 and the word ready; the person still taps Send. Links that
// name another word (PRIDE) and every English link are left as they are. App only: the public
// website's links are not changed. "?&body=" is the form that both iPhone and Android read.
export const TEXT_AYUDA = 'sms:988?&amp;body=AYUDA';
export function fillInAyuda(html) {
  return html.replace(/<a\b[^>]*\bhref="sms:988"[^>]*>[\s\S]*?<\/a>/g, (link) => (/\bAYUDA\b/.test(link.replace(/<[^>]+>/g, ' ')) ? link.replace('href="sms:988"', `href="${TEXT_AYUDA}"`) : link));
}
// The app's own page holds every screen, and a tenth of it was the spaces that indent its lines. They are
// left out of the page the phone loads (test/budget-test.mjs has the size limit). Empty lines go too, and so does
// the break just before a closing </section>, </div>, </ul>, </ol> or </li>. Every other line keeps its line
// break, so words never run together; scripts, styles, and typed-in text are left exactly as they are.
export function unindent(html) {
  return html.split(/(<(script|style|textarea|pre)\b[\s\S]*?<\/\2>)/).map((part, i) => (i % 3 === 0 ? part.replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n').replace(/>\n(?=<\/(?:section|div|ul|ol|li)>)/g, '>') : i % 3 === 1 ? part : '')).join('');
}
// The line break after a block's opening tag, before its first child, is never drawn either. It goes last, once the
// steps that find their place by a line break have run. Added on December 24, 2026, when two branches were joined
// and the Spanish page came to 566 bytes over its 300 KB limit.
export function tighten(html) {
  return html.split(/(<(script|style|textarea|pre)\b[\s\S]*?<\/\2>)/).map((part, i) => (i % 3 === 0 ? part.replace(/(<(?:section|div|ul|ol)\b[^<>]*>)\n(?=<)/g, '$1') : i % 3 === 1 ? part : '')).join('');
}
// What a browser's tab, a search engine or a home-screen shortcut would use, and the app never does: the page's
// description, its two icons and its web manifest. Left out of the app's two big pages for the same 300 KB limit
// (December 24, 2026). The website's own pages keep them.
export function leanHead(html) {
  let out = html;
  for (const [tag, what] of [[/\n<meta name="description" content="[^"]*">/, 'description'], [/\n<link rel="manifest" href="[^"]*">/, 'manifest'], [/\n<link rel="apple-touch-icon" href="[^"]*">/, 'touch icon'], [/\n<link rel="icon" href="[^"]*" type="image\/svg\+xml">/, 'icon']]) out = once(out, tag, '', what + ' left out of the app page');
  return out;
}
// Exit, in the app, goes straight to the two doors on Home instead of weather.gov (src/app-return.js
// says why). Its words for screen readers come from src/text/en.html and es.html.
const exitLabel = (lang) => {
  const found = readFileSync(join(appDir, 'src', 'text', lang + '.html'), 'utf8').match(/<!-- BLOCK:exit-label -->([\s\S]*?)<!-- END -->/);
  if (!found) throw new Error('exit-label: missing from src/text/' + lang + '.html');
  return found[1].replace(/<[^>]+>/g, '').trim();
};
const appBlock = (lang, name) => {
  const found = readFileSync(join(appDir, 'src', 'text', lang + '.html'), 'utf8').match(new RegExp('<!-- BLOCK:' + name + ' -->([\\s\\S]*?)<!-- END -->'));
  if (!found) throw new Error(name + ': missing from src/text/' + lang + '.html');
  return found[1].replace(/<[^>]+>/g, '').trim();
};
// The website's pages say Quick exit opens weather.gov. Inside the app that is no longer true, so those
// sentences say what Exit does there instead; the public website keeps its own.
const EXIT_WORDS = {
  en: { short: 'The Quick exit button hides this page at once and opens weather.gov, but it can\'t clear your history.',
    about: /<p>The Quick exit button hides this page at once, then opens the weather\.gov home page in the same tab\.[^<]*<\/p>/,
    noScript: /\n *<p>If JavaScript is turned off, Quick exit is an ordinary link[^\n]*<\/p>/ },
  es: { short: 'El botón de Salida rápida oculta esta página al instante y abre weather.gov, pero no puede borrar tu historial.',
    about: /<p>El botón de Salida rápida oculta esta página al instante y luego abre la página principal de weather\.gov en la misma pestaña\.[^<]*<\/p>/,
    noScript: /\n *<p>Si JavaScript está desactivado, la Salida rápida es un enlace común[^\n]*<\/p>/ },
};
export function exitWordsForApp(html, lang) {
  const words = EXIT_WORDS[lang];
  let out = html.split(words.short).join(appBlock(lang, 'exit-short'));
  out = out.replace(words.about, `<p>${appBlock(lang, 'exit-about')}</p>`).replace(words.noScript, '');
  return out;
}
export function exitToDoors(html, lang, up) {
  const doors = up + (lang === 'es' ? 'es/registro-diario/index.html' : 'check-in/index.html') + '#doors';
  return once(html, /<a class="quick-exit" href="https:\/\/www\.weather\.gov\/" target="_top" rel="noreferrer" aria-label="[^"]*">/,
    `<a class="quick-exit" href="${doors}" data-exit-doors aria-label="${exitLabel(lang)}">`, 'exit to the doors');
}
const appPages = PAGES.map((page) => join(www, page.file));
// The app's own words (the hidden .tl-words table, about 32 KB) move to a file of their own, assets/words-<lang>.js, as
// plain data, so the page stays under its 300 KB limit (test/budget-test.mjs). src/ui/words.js puts them back in the
// page as it starts, element by element, so everything that reads them finds them where it always did.
export function wordsToFile(html, lang, up) {
  const start = html.indexOf('<div class="tl-words" hidden');
  if (start === -1) throw new Error('build-redesign: no word table to move');
  const open = html.indexOf('>', start) + 1;
  const end = html.indexOf('</div>', open);
  const inner = html.slice(open, end);
  const list = [];
  const span = /<span data-word="([^"]+)"(?: data-style="([^"]+)")?>([^<]*)<\/span>/g;
  let m;
  while ((m = span.exec(inner))) list.push(m[2] ? [m[1], m[3], m[2]] : [m[1], m[3]]);
  const rest = inner.replace(span, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  if (rest) throw new Error('build-redesign: the word table holds something other than words: ' + rest.slice(0, 80));
  writeFileSync(join(www, 'assets', 'licenses.js'), '// The open-source notices the app carries, in English. Made by tools/build-redesign.mjs; do not edit.\nwindow.__tlLicenses = ' + JSON.stringify(licenseParts) + ';\n');
  writeFileSync(join(www, 'assets', 'words-' + lang + '.js'), '// The app\'s words in ' + lang + ', from src/text/redesign.' + lang + '.html. Made by tools/build-redesign.mjs; do not edit.\nwindow.__tlWords = ' + JSON.stringify(list) + ';\n');
  let out = html.slice(0, open) + html.slice(end);
  out = once(out, '<script src="' + up + 'assets/check-in.js" defer></script>', '<script src="' + up + 'assets/words-' + lang + '.js" defer></script>\n<script src="' + up + 'assets/licenses.js" defer></script>\n<script src="' + up + 'assets/check-in.js" defer></script>', 'words script in ' + lang);
  return out;
}
// On the app's own page, the link to the other language moves from above the page into the app bar,
// beside the menu, so the page starts with what Tidelight says. Its words and address stay the same.
export function languageInBar(html) {
  const found = html.match(/\n *<p class="lang-switch">(<a [^>]*>)(Leer en español|Read in English)<\/a><\/p>/);
  if (!found) throw new Error('build-redesign: no language link to move into the app bar');
  const words = found[2] === 'Leer en español' ? '<span class="tl-bar-long">Leer en </span>español' : '<span class="tl-bar-long">Read in </span>English';
  const out = html.replace(found[0], '');
  return once(out, '\n<nav class="site-nav"', `\n<p class="lang-switch tl-bar-lang">${found[1]}${words}</a></p>\n<nav class="site-nav"`, 'language in the app bar');
}
// Get Support Now, on the app's own page, also points to the domestic violence card on Get Help: a live walk found no
// quick way to it (December 22, 2026). A link to the page, not to a screen, so it works while the app is locked too.
function hotlineInSupport(html, lang) {
  const found = readFileSync(join(appDir, 'src', 'text', lang + '.html'), 'utf8').match(/<!-- BLOCK:support-dv -->\n([\s\S]*?)<!-- END -->/);
  if (!found) throw new Error('support-dv: missing from src/text/' + lang + '.html');
  const title = found[1].match(/<h4>([\s\S]*?)<\/h4>/)[1];
  const out = once(html, /(<p class="support-jump">[\s\S]*?)<\/p>/, (all, start) => `${start} · <a href="#support-dv">${title}</a></p>`, 'jump to the hotline card');
  return once(out, /( *<div class="support-card" id="support-lgbtq">[\s\S]*?<\/div>\n[\s\S]*?<\/div>\n)/, (all) => all + found[1], 'hotline card in Get Support Now');
}
for (const page of everyPage(www, 0)) {
  let html = readFileSync(page.path, 'utf8');
  html = fillInAyuda(html);
  html = exitToDoors(html, page.path.slice(www.length + 1).startsWith('es/') ? 'es' : 'en', page.up);
  html = exitWordsForApp(html, page.path.slice(www.length + 1).startsWith('es/') ? 'es' : 'en');
  if (!appPages.includes(page.path)) {
    const lang = page.path.slice(www.length + 1).startsWith('es/') ? 'es' : 'en';
    const bar = siteTabBar(lang, page.up);
    // Before the footer, as on the app's own page; a page with no footer gets it at the end.
    const footer = '  <footer class="site-footer"';
    html = html.split(footer).length === 2 ? once(html, footer, bar + footer, 'tab bar in ' + page.path) : once(html, '</body>', bar + '</body>', 'tab bar in ' + page.path);
    html = once(html, '</head>', `  <link rel="stylesheet" href="${page.up}assets/app-tabbar.css">\n  <script src="${page.up}assets/app-tabbar.js" defer></script>\n</head>`, 'tab bar files in ' + page.path);
  }
  html = once(html, 'content="width=device-width, initial-scale=1">', 'content="width=device-width, initial-scale=1, viewport-fit=cover">', 'viewport in ' + page.path);
  html = once(html, '</head>', `  <link rel="stylesheet" href="${page.up}assets/app-safe-area.css">\n</head>`, 'safe-area stylesheet in ' + page.path);
  // After Quick exit, coming back to the app must show the page again (src/app-return.js says why).
  html = once(html, '</head>', `  <script src="${page.up}assets/app-return.js"></script>\n</head>`, 'return-from-exit script in ' + page.path);
  // About Tidelight is its own page in the app (About, from the menu and Settings), not a footer under every
  // page (a founder, December 8, 2026). The About page already says all of it: that Tidelight is not a crisis
  // service, what the web host logs, and the review status. The public website keeps its footer.
  html = html.replace(/\n *<footer class="site-footer"[\s\S]*?<\/footer>\n/, '\n');
  // The notes for whoever edits the source (<!-- ... -->) stay in src/text/ and the website's pages. The app's
  // two big pages leave them out: nobody using the app sees them, and they take about 2.5 KB of a 300 KB limit.
  // Replaced wording kept for the reviewer (<template class="tl-retired">) stays in the source too.
  if (appPages.includes(page.path)) html = hotlineInSupport(html.replace(/ *<template class="tl-retired">[\s\S]*?<\/template>\n/g, ''), page.path.slice(www.length + 1).startsWith('es/') ? 'es' : 'en');
  if (appPages.includes(page.path)) html = tighten(wordsToFile(languageInBar(leanHead(unindent(html.replace(/\n *<!--[\s\S]*?-->(?=\n)/g, '').replace(/<!--[\s\S]*?-->/g, '')))), page.path.slice(www.length + 1).startsWith('es/') ? 'es' : 'en', page.up));
  writeFileSync(page.path, html);
}
mkdirSync(join(www, 'assets'), { recursive: true });
cpSync(join(appDir, 'src', 'tokens.css'), join(www, 'assets', 'tokens.css'));
cpSync(join(appDir, 'src', 'redesign.css'), join(www, 'assets', 'redesign.css'));
for (const name of ['redesign-identity.css', 'grain.svg', 'grain-dark.svg', 'icon-info.svg', 'icon-leaf.svg']) cpSync(join(appDir, 'src', name), join(www, 'assets', name));
cpSync(join(appDir, 'src', 'app-safe-area.css'), join(www, 'assets', 'app-safe-area.css'));
cpSync(join(appDir, 'src', 'app-return.js'), join(www, 'assets', 'app-return.js'));
cpSync(join(appDir, 'src', 'app-tabbar.css'), join(www, 'assets', 'app-tabbar.css'));
// Literata, bundled with its license: no font is ever fetched from anywhere else.
cpSync(join(appDir, 'src', 'fonts'), join(www, 'assets', 'fonts'), { recursive: true });
console.log('Added the redesigned app to app/www.');
