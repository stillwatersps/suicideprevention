// Lets a model use the app the way a person would: it sees only what is on the phone screen, and acts by
// tapping, typing, scrolling or going back. Call, text, chat and outside links are caught and written down, never followed.
//
// node tools/live-walk.mjs                     start it (after npm run build); pictures go to the system's temp folder
// curl -s --json '{"id":"ruth","start":{"w":820,"h":1180,"text":150}}' localhost:4790      open the app as someone
// curl -s --json '{"id":"ruth","acts":["tap:11","down","type:12|1948-02-02","back","wait:500"]}' localhost:4790
// start takes w, h, text (percent), dark, lang ("es") and path. Every answer lists what is on the screen now, with a
// number on each control. A tap on something off the screen fails, as it would for a thumb. Made-up people only.
// Any web page open on this computer can send something here, so only what this tool's own user sends is obeyed (refusal).
// PORT=0 takes a free port, for the test (test/live-walk-test.mjs).
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '../test/helpers.mjs';
import { openBrowser } from '../test/quiet.mjs';
const DIR = join(tmpdir(), 'tidelight-live') + '/'; mkdirSync(DIR, { recursive: true });
const { base, close } = await serve(); const b = await openBrowser(); const S = Object.create(null);
// A web page can't send application/json, or leave out where it comes from, without the browser asking here first. The id
// becomes part of a picture's name, so it is letters, numbers and dashes. Answers with what is wrong, or ''.
const MAX_BODY = 100000;
function refusal(q) {
  if (q.method !== 'POST') return 'send a POST';
  if (q.headers.origin !== undefined || (q.headers['sec-fetch-site'] || 'none') !== 'none') return 'not from a web page';
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(q.headers.host || '')) return 'only this computer';
  return /^application\/json\s*(;|$)/i.test(q.headers['content-type'] || '') ? '' : 'send it as application/json (curl --json)';
}
function understood(d) {
  const m = JSON.parse(d);
  if (!m || typeof m !== 'object' || !/^[a-z0-9-]{1,40}$/.test(typeof m.id === 'string' ? m.id : '')) throw new Error('id must be 1 to 40 small letters, numbers or dashes');
  if (m.acts !== undefined && !(Array.isArray(m.acts) && m.acts.every((a) => typeof a === 'string'))) throw new Error('acts must be a list of texts');
  if (m.start !== undefined && (!m.start || typeof m.start !== 'object')) throw new Error('start must be an object');
  if (m.start && m.start.path !== undefined && !(typeof m.start.path === 'string' && new URL(m.start.path, base).href.startsWith(base))) throw new Error("path must be one of the app's own pages");
  if (!m.start && !S[m.id]) throw new Error('nobody has started as ' + m.id);
  return m;
}
async function start(id, o = {}) {
  if (S[id]) await S[id].c.close();
  const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, colorScheme: o.dark ? 'dark' : 'light', locale: o.lang === 'es' ? 'es-US' : 'en-US', hasTouch: true, isMobile: true });
  const s = S[id] = { c, caught: [], errors: [], taps: 0, shots: 0 };
  await c.route((u) => !u.href.startsWith(base), (r) => { s.caught.push('BLOCKED ' + r.request().url()); return r.abort(); });
  await c.exposeFunction('__caught', (h) => { s.caught.push(h); });
  await c.addInitScript((big) => {
    document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (a && (/^(tel|sms|mailto):/.test(a.getAttribute('href')) || (a.origin !== location.origin))) { e.preventDefault(); window.__caught(a.getAttribute('href')); } }, true);
    window.__tidelight = { onSms: (x) => window.__caught('SMS ' + JSON.stringify(x)), scheduled: [], onSchedule(l) { this.scheduled = l; } };
    if (big) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = big + '%'; });
  }, o.text || 0);
  s.p = await c.newPage(); s.p.on('pageerror', (e) => s.errors.push(e.message)); s.p.setDefaultTimeout(5000);
  await s.p.goto(new URL(o.path || (o.lang === 'es' ? 'es/registro-diario/index.html' : 'check-in/index.html'), base).href); await s.p.waitForTimeout(900);
  return see(id);
}
async function see(id) {
  const s = S[id]; const r = await s.p.evaluate(() => {
    document.querySelectorAll('[data-n]').forEach((e) => e.removeAttribute('data-n'));
    const H = innerHeight, W = innerWidth, out = []; let n = 0;
    const on = (r) => { if (r.width < 2 || r.height < 2) return false; const y = Math.min(Math.max((r.top + r.bottom) / 2, r.top + 1), r.bottom - 1); return y > 0 && y < H && r.right > 0 && r.left < W; };
    const hit = (el, r) => { const t = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + Math.min(r.width / 2, 40))), Math.min(H - 1, Math.max(0, (r.top + r.bottom) / 2))); return t && (el.contains(t) || t.contains(el)); };
    const CT = 'a[href],button,input,textarea,select,summary,label,[role=button],[role=radio]'; const done = new Set();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const x = w.currentNode; const el = x.nodeType === 3 ? x.parentElement : x; if (!el || el.closest('script,style,template,[hidden]')) continue;
      const ctl = el.closest(CT);
      if (ctl) { if (done.has(ctl)) continue; const r = ctl.getBoundingClientRect(); done.add(ctl); if (!on(r) || !hit(ctl, r) || getComputedStyle(ctl).visibility === 'hidden') continue;
        ctl.setAttribute('data-n', ++n); const st = [ctl.disabled && 'disabled', ctl.checked && 'checked', ctl.getAttribute('aria-pressed') === 'true' && 'chosen', ctl.getAttribute('aria-checked') === 'true' && 'chosen', ctl.getAttribute('aria-current') && 'current'].filter(Boolean).join(',');
        const name = (ctl.innerText || ctl.getAttribute('aria-label') || (ctl.labels && ctl.labels[0] && ctl.labels[0].innerText) || ctl.placeholder || ctl.type || '').replace(/\s+/g, ' ').trim();
        out.push(`[${n}] ${/INPUT|TEXTAREA|SELECT/.test(ctl.tagName) ? '<' + (ctl.type || ctl.tagName) + '> ' : ''}${name}${ctl.value && /text|area|date|tel/.test(ctl.type) ? ' = ' + ctl.value : ''}${st ? ' (' + st + ')' : ''}`); }
      else if (x.nodeType === 3 && x.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(x); const r = g.getBoundingClientRect(); if (on(r) && hit(el, r) && getComputedStyle(el).visibility !== 'hidden') out.push(x.textContent.replace(/\s+/g, ' ').trim()); }
    }
    const sc = document.scrollingElement; return { out, more: Math.round(sc.scrollHeight - sc.scrollTop - H), top: Math.round(sc.scrollTop) };
  });
  const f = `${DIR}${id}-${String(++s.shots).padStart(2, '0')}.png`; await s.p.screenshot({ path: f });
  return `--- ${id} #${s.shots} taps=${s.taps}${s.caught.length ? ' CAUGHT:' + s.caught.splice(0).join(' ') : ''}${s.errors.length ? ' ERR:' + s.errors.splice(0).join(' ') : ''}\n${r.out.join('\n')}\n(${r.top}px above, ${Math.max(0, r.more)}px below)`;
}
async function act(id, a) {
  const s = S[id]; const [k, ...rest] = a.split(':'); const v = rest.join(':');
  if (k === 'tap') { const l = /^\d+$/.test(v) ? s.p.locator(`[data-n="${v}"]`) : s.p.locator('[data-n]').filter({ hasText: v }).first(); await l.click({ timeout: 4000 }); s.taps++; await s.p.waitForTimeout(500); }
  else if (k === 'type') { const [n, ...t] = v.split('|'); await s.p.locator(`[data-n="${n}"]`).fill(t.join('|')); }
  else if (k === 'pick') { const [n, t] = v.split('|'); await s.p.locator(`[data-n="${n}"]`).selectOption({ label: t }); }
  else if (k === 'down' || k === 'up') { await s.p.evaluate((d) => scrollBy({ top: d * innerHeight * 0.7, behavior: 'instant' }), k === 'down' ? 1 : -1); await s.p.waitForTimeout(150); }
  else if (k === 'back') { await s.p.goBack().catch(() => {}); await s.p.waitForTimeout(500); }
  else if (k === 'wait') await s.p.waitForTimeout(Number(v) || 1000);
  return see(id);
}
const server = createServer(async (q, r) => {
  const say = (code, text) => { if (!r.headersSent) r.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); r.end(text + '\n'); };
  try {
    const no = refusal(q);
    if (no) { q.resume(); say(403, 'REFUSED: ' + no); return; }
    let d = ''; for await (const x of q) { d += x; if (d.length > MAX_BODY) { say(413, 'REFUSED: too long'); q.destroy(); return; } }
    let m; try { m = understood(d); } catch (e) { say(400, 'REFUSED: ' + e.message.split('\n')[0]); return; }
    const { id, acts, start: o, quiet } = m; const out = [];
    try { if (o) out.push(await start(id, o)); for (const a of acts || []) { const t = await act(id, a); if (!quiet || a === acts.at(-1)) out.push('> ' + a + '\n' + t); } } catch (e) { out.push('FAILED: ' + e.message.split('\n')[0]); out.push(await see(id).catch(() => '')); }
    say(200, out.join('\n'));
  } catch (e) { say(500, 'FAILED: ' + String(e.message).split('\n')[0]); }
});
server.listen(Number(process.env.PORT ?? 4790), '127.0.0.1', () => console.log('ready on ' + server.address().port));
let ending = false;
async function end() { if (ending) return; ending = true; server.close(); await b.close().catch(() => {}); close(); process.exit(0); }
process.on('SIGTERM', end); process.on('SIGINT', end);
