// The site menu's list opens under the header. At the phone's largest text the header alone fills the screen, so
// the list opened behind the tab bar and a tap on Menu seemed to do nothing. Where less than half the room between
// the crisis strip and the tab bar would show the list, the page moves up at once until the list starts just under
// the strip. The strip and the tab bar stay where they are. At the usual text size nothing changes.
export function watchMenu() {
  const button = document.querySelector('.menu-button');
  const list = document.getElementById('site-nav');
  if (!button || !list) return;
  const show = () => {
    if (button.getAttribute('aria-expanded') !== 'true') return;
    const strip = document.querySelector('.crisis-bar');
    const bar = document.getElementById('tl-tabbar');
    const pinned = strip && /sticky|fixed/.test(getComputedStyle(strip).position);
    const top = pinned ? strip.getBoundingClientRect().bottom : 0;
    const bottom = bar && bar.offsetHeight ? bar.getBoundingClientRect().top : window.innerHeight;
    list.style.maxHeight = '';
    if (bottom - list.getBoundingClientRect().top >= (bottom - top) / 2) return;
    list.style.maxHeight = (bottom - top) + 'px';
    window.scrollBy({ top: list.getBoundingClientRect().top - top, behavior: 'instant' });
  };
  // After the site's own script has opened it.
  button.addEventListener('click', () => requestAnimationFrame(show));
}
