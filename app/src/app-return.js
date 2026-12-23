// App only, loaded on every page, before anything else of the app's.
// Quick exit hides the page at once and opens weather.gov in the phone's browser. Inside the app
// the page itself stays where it was, hidden. Coming back to the app, there is no address bar and
// no Back, so a hidden page would leave a blank app with no 988, no 911, and no way out but
// closing it. So whenever the app comes back into view, the page is shown again. The website does
// the same for its Home Screen app (assets/menu.js). This file must not depend on the app's bundle:
// it has to work even if every other script fails.
// A page that was hidden by Quick exit also says so as it comes back, so the app can open on Home
// rather than on the journal entry or check-in the person had been in (redesign.js listens).
(function () {
  // "Darker at night" (src/ui/night.js): the Daily check-in page notes, for this visit only, when
  // tonight ends. Until then every page in the app starts dark, before anything is drawn.
  try {
    var until = Number(window.sessionStorage.getItem('tidelight.night-until'));
    if (until && until > Date.now()) document.documentElement.classList.add('tl-night');
    // "Larger text", chosen in the app: the same here (app.js notes it, for this visit only).
    if (window.sessionStorage.getItem('tidelight.text-large') === '1') document.documentElement.classList.add('app-large-text');
  } catch (e) { /* no session storage: the page follows the phone */ }
  // The app's own page is the website's check-in page until the app's scripts have run. Its heading and its Start button
  // aren't the app's, so they wait out of sight: four seconds at the most, in case the app can't start. Nothing else waits.
  if (/\/(check-in|registro-diario)\/(index\.html)?$/.test(window.location.pathname)) {
    document.documentElement.classList.add('app-starting');
    setTimeout(function () { document.documentElement.classList.remove('app-starting'); }, 4000);
  }
  function show() {
    var afterExit = document.documentElement.hidden === true;
    document.documentElement.hidden = false;
    if (!afterExit) return;
    try { document.dispatchEvent(new Event('tidelight-back-from-exit')); } catch (e) { /* the page is shown; that is what matters */ }
  }
  // With the app lock on, the phone covers the app when it leaves the screen and keeps the cover
  // until a page says it has drawn its lock screen (TidelightPlugin.swift, lockDrawn). Only the
  // Daily check-in page has one. Every other page in the app is a website page with nothing saved
  // on it, so it says "drawn" at once; otherwise the cover sat over the page, and the crisis
  // services listed on it, for three seconds.
  function liftCover() {
    if (document.getElementById('tl-lock')) return;
    try {
      var phone = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Tidelight;
      if (phone && phone.lockDrawn) Promise.resolve(phone.lockDrawn()).catch(function () { /* the cover lifts by itself after three seconds */ });
    } catch (e) { /* the same */ }
  }
  // The map for a hard place opens below the crisis strip, so Exit can be tapped while it is up; and the
  // map is the phone's own screen, in front of the page. Without this, Home opened underneath and the
  // place stayed on screen. (Any other screen of the phone's that the app opened is ended the same way.)
  function closeScreens() {
    try {
      var phone = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Tidelight;
      if (phone && phone.closeScreens) Promise.resolve(phone.closeScreens()).catch(function () { /* a phone that has none */ });
    } catch (e) { /* the page still goes Home */ }
  }
  document.addEventListener('tidelight-back-from-exit', closeScreens);
  function back() { show(); liftCover(); }
  // Exit, in the app: straight back to the two doors on Home, with no weather.gov (a founder's
  // choice, December 8, 2026, made knowing it no longer hides Tidelight from someone watching; see
  // notes/DECISIONS.md). The app build points every page's Exit link at the doors and marks it
  // data-exit-doors. On the app's own page Home is already loaded, so the screen just changes; from a
  // website page inside the app, the doors' page opens in its place. This listens on the way down, so
  // the website's own Exit script, which hides the page, never runs in the app. Pressing Escape twice
  // clicks the same link, so it does the same.
  window.addEventListener('click', function (event) {
    var exit = event.target && event.target.closest && event.target.closest('a.quick-exit[data-exit-doors]');
    if (!exit) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (typeof window.tidelightShowDoors === 'function') {
      try { window.tidelightShowDoors(); return; } catch (e) { /* fall through to the link */ }
    }
    closeScreens(); // the doors' own page says so by the event above; this one is about to go
    // Already on that page, with only its older layout: following the link would change nothing but the address.
    if (exit.href.split('#')[0] === window.location.href.split('#')[0]) {
      try { window.history.replaceState(null, '', exit.href); } catch (e) { /* the page still starts afresh */ }
      window.location.reload();
      return;
    }
    try { window.location.replace(exit.href); } catch (e) { window.location.href = exit.href; }
  }, true);
  // "Save 988 to your contacts" links to a contact card, a kind of file the app's own web view can't show: a tap did nothing at
  // all. In the app the phone is handed the card instead, by language and never by address, and opens its share sheet over this
  // page, which stays as it is. A phone that can't is left with the link.
  window.addEventListener('click', function (event) {
    var card = event.target && event.target.closest && event.target.closest('a[href$=".vcf"]');
    var phone = card && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Tidelight;
    if (!phone || !phone.shareContactCard) return;
    event.preventDefault();
    var follow = function () { window.location.href = card.href; };
    try { Promise.resolve(phone.shareContactCard({ spanish: /-es\.vcf$/.test(card.href) })).catch(follow); } catch (e) { follow(); }
  });
  window.addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') back(); });
}());
