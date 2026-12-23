// While the phone's keyboard is up, the iPhone app gives the page only the room above it (MainViewController.swift), so the crisis
// strip stays on screen. The tab bar steps aside until the keyboard goes, and what is being typed into is brought between the two.
export function watchTyping() {
  const root = document.documentElement;
  const strip = document.querySelector('.crisis-bar');
  const bring = () => requestAnimationFrame(() => {
    const field = document.activeElement;
    if (!root.classList.contains('tl-typing') || !field || !/^(input|textarea|select)$/.test(field.localName)) return;
    // A long text already in sight stays where it is, so the place the person tapped doesn't move away.
    field.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const from = strip ? strip.getBoundingClientRect().bottom : 0;
    const box = field.getBoundingClientRect();
    const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, from);
    if (shown < Math.min(box.height, window.innerHeight - from) / 2) field.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  window.addEventListener('tidelight-keyboard', (event) => { root.classList.toggle('tl-typing', event.detail === true); bring(); });
  window.addEventListener('resize', bring);
  document.addEventListener('focusin', bring);
  // The strip's words can become smaller for the smaller room, a moment later (strip-fit.js).
  if (strip && window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(bring)).observe(strip);
}
