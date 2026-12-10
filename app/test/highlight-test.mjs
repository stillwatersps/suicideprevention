// Home's highlighted phrase: a band from just under the baseline to most of the lowercase height, on every
// line it wraps to, starting and ending with the letters.   node test/highlight-test.mjs   (after a build)
// Desktop Chromium at phone size. Not a phone: the phone's own font has slightly different metrics.
import { serve, SEEDED, pagePath, counter } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
for (const [lang, scheme, size] of [['en', 'light', ''], ['en', 'dark', ''], ['es', 'light', ''], ['en', 'light', '150%'], ['es', 'dark', '200%']]) {
  const label = `${lang === 'es' ? 'Spanish' : 'English'}, ${scheme}${size ? ', text at ' + size : ''}`;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready.app-extras-ready');
  if (size) await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
  await page.waitForTimeout(200);
  const m = await page.evaluate(() => {
    const mark = document.querySelector('#tl-home-line .tl-highlight');
    if (!mark) return null;
    const cs = getComputedStyle(mark);
    const fs = parseFloat(cs.fontSize);
    const height = parseFloat(cs.backgroundSize.split(' ')[1]);
    const lift = parseFloat((cs.backgroundPositionY.match(/-\s*([\d.]+)px/) || [0, 0])[1]);
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    // The probe goes in first and the lines are measured with it there: Home's line wraps "pretty", so a probe can
    // move the line break ("all the answers", December 10, 2026), and both must come from the same layout.
    mark.append(probe);
    const lines = Array.from(mark.getClientRects()).filter((r) => r.width > 0);
    // The baseline: a probe after the last letter sits on the last line's baseline. Every line of the phrase
    // has the same font, so the same distance from its box's bottom to its baseline.
    const descent = lines[lines.length - 1].bottom - probe.getBoundingClientRect().bottom; probe.remove();
    // The paragraph's text edge: inside its padding and border, since Home's line is now a bubble (December 8, 2026).
    const pcs = getComputedStyle(mark.parentElement);
    const box = { left: mark.parentElement.getBoundingClientRect().left + parseFloat(pcs.paddingLeft) + parseFloat(pcs.borderLeftWidth) };
    return { fs, lines: lines.map((r) => ({ below: (descent - lift) / fs, above: (height - (descent - lift)) / fs, left: r.left - box.left })), radius: cs.borderTopLeftRadius, padding: cs.paddingLeft };
  });
  check(m && m.lines.length >= 1, `${label}: the phrase is highlighted`);
  if (!m) { await context.close(); continue; }
  check(m.lines.every((l) => l.below > -0.02 && l.below < 0.12), `${label}: the band's bottom sits just under the baseline on every line (${m.lines.map((l) => l.below.toFixed(2)).join(', ')} em)`);
  check(m.lines.every((l) => l.above > 0.25 && l.above < 0.45), `${label}: its top sits in the lowercase letters, not above them (${m.lines.map((l) => l.above.toFixed(2)).join(', ')} em)`);
  check(m.radius === '0px' && m.padding === '0px', `${label}: no rounded box and no overhang, so its ends match on every line`);
  check(m.lines.slice(1).every((l) => Math.abs(l.left) < 1), `${label}: a wrapped line keeps the paragraph's left edge`);
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium; not a phone.`);
process.exit(tally.failures ? 1 : 0);
