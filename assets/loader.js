// The homepage's arrival (a proposal, December 8, 2026; it replaces the welcome screen of November 10).
// Nothing covers the page and nothing waits: the crisis strip and the words are there at once. On the first page of
// a visit, the headline area plays one short arrival: its lines rise into place and the tide line draws in under the
// headline. It never plays:
// - without JavaScript,
// - to people who ask their device for less motion (the stylesheet holds still for them too),
// - again when moving around the site in the same tab (it remembers in window.name, which the browser clears when
//   the tab leaves the site; nothing is stored).
// It sends and stores nothing.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || window.name === 'tidelight-welcomed') return;
  window.name = 'tidelight-welcomed';
  root.classList.add('tl-arrive');
  setTimeout(function () { root.classList.remove('tl-arrive'); }, 2400);
})();
