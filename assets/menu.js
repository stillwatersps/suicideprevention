// Site script: the phone menu, Quick exit from the keyboard, the Spanish link for Spanish browsers,
// folded sections, and offline support. It sends nothing anywhere. The only thing it asks a browser
// to keep is the offline copy of this site's own files. See sw.js.

// Opens and closes the navigation menu, at every screen size.
(function () {
  // The head script waits 3 seconds for this, then shows the page list as plain links instead.
  window.tidelightMenuReady = true;
  var button = document.querySelector('.menu-button');
  var nav = document.getElementById('site-nav');
  if (!button || !nav) return;

  function isOpen() {
    return button.getAttribute('aria-expanded') === 'true';
  }

  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }

  button.addEventListener('click', function () {
    setOpen(!isOpen());
  });

  // Close after choosing a link.
  nav.addEventListener('click', function (event) {
    if (event.target.closest('a')) setOpen(false);
  });

  // Escape closes the menu and returns focus to the button.
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      button.focus();
    }
  });

  // Tapping anywhere else closes the menu.
  document.addEventListener('click', function (event) {
    if (isOpen() && !nav.contains(event.target) && !button.contains(event.target)) {
      setOpen(false);
    }
  });

  // Tabbing out of the menu, in either direction, closes it so it never covers the focused item.
  function closeIfFocusLeft(event) {
    var next = event.relatedTarget;
    if (isOpen() && next && !nav.contains(next) && next !== button) {
      setOpen(false);
    }
  }
  nav.addEventListener('focusout', closeIfFocusLeft);
  button.addEventListener('focusout', closeIfFocusLeft);

  // The layout changes between the phone and desktop menus' sizes: close the menu, so it never opens
  // somewhere the person didn't open it.
  var desktop = window.matchMedia('(min-width: 960px) and (min-width: 60em)');
  function resetOnChange() { setOpen(false); }
  if (desktop.addEventListener) {
    desktop.addEventListener('change', resetOnChange);
  } else if (desktop.addListener) {
    desktop.addListener(resetOnChange);
  }
})();

// Quick exit from the keyboard: Escape pressed twice within about a second leaves exactly as the
// Quick exit button does, because it clicks that button, and the page's head script does the rest.
// It listens on the way down, before the menu's own Escape handler, so an Escape that closes the
// open menu does only that and doesn't count. Nothing happens while a text field has focus, such as
// the Daily check-in's boxes, where Escape has other uses. Any other key starts the count again,
// and a held-down key counts once. Draft; see notes/CONTENT-REVIEW.md.
(function () {
  var exit = document.querySelector('.quick-exit');
  if (!exit) return;
  var WITHIN_MS = 1000;
  var last = 0;
  var NOT_TEXT = /^(button|checkbox|radio|submit|reset|image|range|color|file)$/i;
  function isTextField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
    return el.tagName === 'INPUT' && !NOT_TEXT.test(el.getAttribute('type') || '');
  }
  window.addEventListener('keydown', function (event) {
    if (event.repeat) return;
    var plain = !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.isComposing;
    var menuOpen = document.querySelector('.menu-button[aria-expanded="true"]');
    if ((event.key !== 'Escape' && event.key !== 'Esc') || !plain || menuOpen || isTextField(event.target)) {
      last = 0;
      return;
    }
    var now = Date.now();
    if (last && now - last <= WITHIN_MS) {
      last = 0;
      // In a browser, Escape also means "stop loading", which could stop the trip to weather.gov this
      // press starts. Cancel that for this press only; the page still goes blank at once.
      event.preventDefault();
      exit.click();
    } else {
      last = now;
    }
  }, true);
})();

// Quick exit on screens too small to pin the crisis strip. There it used to float at the bottom right from
// the start, over whatever lay beneath on the first screen, such as the big "Call 988" button on a
// 250-point-wide screen with small text. Now, while the crisis strip is on screen, Quick exit sits inside it,
// in a place of its own, and once the strip has scrolled away it floats at the bottom right as before. It is
// always on screen and one tap away. Without this script it floats from the start, as before. December 7,
// 2026, at a founder's request.
(function () {
  var strip = document.querySelector('.crisis-bar');
  var exit = strip && strip.querySelector('.quick-exit');
  if (!exit || !window.getComputedStyle) return;
  var root = document.documentElement;
  var floats = false;
  var spare = strip.querySelector('.call-float');
  var own = strip.querySelector('.strip-988 a[href^="tel:"]');
  var GAP = 8;
  // Whether this screen and text size leave Quick exit floating. Read without the class, on load and resize.
  // While it can float, the strip keeps its height with Quick exit inside, so nothing on the page moves when
  // Quick exit leaves the strip to float.
  function measure() {
    root.classList.remove('qe-in-strip');
    strip.style.minHeight = '';
    floats = getComputedStyle(exit).position === 'fixed' && window.innerWidth < 960;
    if (floats) {
      root.classList.add('qe-in-strip');
      strip.style.minHeight = strip.getBoundingClientRect().height + 'px';
    }
    place();
  }
  function place() {
    var inStrip = floats && strip.getBoundingClientRect().bottom > 0;
    root.classList.toggle('qe-in-strip', inStrip);
    if (spare && own) placeCall(inStrip);
  }
  // Corner button, start. The app's pages have no corner button, so its build leaves this part out.
  // The corner's Call 988 button takes over as soon as the strip's own Call 988 is not whole on screen, which can
  // be well before the last of the strip has gone. Until the strip has gone, the button moves up if it would lie on
  // Quick exit or on another call or text link, so it never covers one. Found in a recheck, December 24, 2026.
  function placeCall(inStrip) {
    var link = own.getBoundingClientRect();
    var whole = floats && link.top >= 0 && link.bottom <= window.innerHeight;
    root.classList.toggle('call-in-strip', whole);
    spare.style.bottom = spare.style.maxWidth = '';
    if (whole || !inStrip) return;
    if (!moveClear()) {
      // Too tall to fit anywhere: Quick exit is still in the strip, so the words can use the whole width on fewer lines.
      spare.style.maxWidth = 'calc(100vw - 16px)';
      if (!moveClear()) coverLeast();
    }
  }
  // Moves the button to its own corner, or else to the lowest clear place on the left side. False if there is none.
  function moveClear() {
    var box = spare.getBoundingClientRect();
    if (!box.width) return true;
    var inWay = [];
    Array.prototype.forEach.call(document.querySelectorAll('a[href^="tel:"], a[href^="sms:"], .quick-exit'), function (item) {
      if (item === spare) return;
      Array.prototype.forEach.call(item.getClientRects(), function (r) {
        if (r.right + GAP > box.left && r.left - GAP < box.right && r.bottom > 0 && r.top < window.innerHeight) inWay.push(r);
      });
    });
    // With a gap if there is room for one, or else without.
    return [GAP, 0].some(function (gap) {
      var lowest = window.innerHeight - gap - box.height;
      return [box.top, lowest].concat(inWay.map(function (r) { return r.top - gap - box.height; }).sort(function (a, b) { return b - a; })).some(function (top) {
        if (top < 0 || top > lowest || !inWay.every(function (r) { return top + box.height + gap <= r.top + 0.5 || top + 0.5 >= r.bottom + gap; })) return false;
        if (top !== box.top) spare.style.bottom = (window.innerHeight - top - box.height) + 'px';
        return true;
      });
    });
  }
  // With very large text the strip's links can leave no clear place for a few pixels of scrolling. Then the button
  // takes the place that covers the least of them. It never lies on Quick exit, and keeps a gap from it if it can.
  function coverLeast() {
    var box = spare.getBoundingClientRect(), best = Infinity, place = 0;
    var links = document.querySelectorAll('.crisis-bar p a, .quick-exit');
    for (var top = 0; top <= window.innerHeight - box.height; top += 2) {
      var cost = 0;
      Array.prototype.forEach.call(links, function (item) {
        var r = item.getBoundingClientRect();
        var over = Math.min(r.bottom, top + box.height) - Math.max(r.top, top);
        if (item.className === 'quick-exit') {
          if (over > -GAP && r.right + GAP > box.left && r.left - GAP < box.right) cost += over > 0 ? 9999 : 0.05;
        } else if (over > 0 && r.right > box.left && r.left < box.right) cost += over / r.height;
      });
      if (cost <= best) { best = cost; place = top; }
    }
    spare.style.bottom = (window.innerHeight - place - box.height) + 'px';
  }
  // Corner button, end.
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', place, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
})();

// The Spanish link for Spanish browsers: when the browser's first preferred language is Spanish, an
// English page's "Leer en español" link stands out more. It only reads the browser's language setting.
// The words don't change, nothing is stored or sent, and without this script the link looks as it
// always does. Draft; see notes/CONTENT-REVIEW.md.
(function () {
  if (!/^en(-|$)/i.test(document.documentElement.lang || '')) return;
  var first = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  if (!/^es(-|$)/i.test(first)) return;
  var link = document.querySelector('.lang-switch a[hreflang="es"]');
  if (link) link.classList.add('lang-offer');
})();

// Quick exit's click handler is the small script in each page's head, so it works from the
// first moment. It blanks the page while the neutral site loads. Show the page again only when
// a person really comes back to it: with Back, or in a Home Screen app, where weather.gov can
// open on top and a blank app with no address bar would leave no way out. In a browser tab,
// switching apps and returning before weather.gov appears keeps the page blank, so Quick exit
// isn't undone in front of someone else.
function showPageAgain() {
  document.documentElement.hidden = false;
}
function isHomeScreenApp() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
}
window.addEventListener('pageshow', showPageAgain);
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && isHomeScreenApp()) showPageAgain();
});

// Feelings opened on the Not sure page close when leaving it, so Back doesn't show them.
window.addEventListener('pagehide', function () {
  Array.prototype.forEach.call(document.querySelectorAll('details.feeling[open]'), function (fold) {
    fold.open = false;
  });
});

// Folded sections: open the one a link points to, so "On this page" links always land on visible text.
(function () {
  function openTarget() {
    var id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch (error) {
      return; // A garbled address. Nothing to open, and the rest of this script must still run.
    }
    var target = id && document.getElementById(id);
    if (!target) return;
    // Open any fold around the target, and a section's own "Show more" fold.
    var fold = target.closest('details');
    while (fold) {
      fold.open = true;
      fold = fold.parentElement && fold.parentElement.closest('details');
    }
    var own = target.querySelector(':scope > details.more');
    if (own) own.open = true;
  }
  window.addEventListener('hashchange', openTarget);
  openTarget();
})();

// Offline support: lets pages that were visited before open with no signal.
// The worker only keeps this site's own files. See sw.js.
(function () {
  var local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && !local)) return;
  // Respect a person's data-saving setting, since this downloads the whole site in the background.
  if (navigator.connection && navigator.connection.saveData) return;
  var script = document.currentScript || document.querySelector('script[src$="menu.js"]');
  if (!script) return;
  var root = new URL('../', script.src);
  function register() {
    navigator.serviceWorker.register(new URL('sw.js', root).href, { scope: root.pathname }).catch(function () {});
  }
  // Wait until the page has loaded, so saving files never slows down the crisis numbers.
  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register);
  }
})();

// With no connection, say that this may be a saved copy, and what still needs service.
(function () {
  var main = document.getElementById('main');
  if (!main) return;
  var spanish = document.documentElement.lang === 'es';
  var text = spanish
    ? 'Estás sin conexión. Esta puede ser una copia guardada, así que podría estar desactualizada. Llamar y enviar textos requieren servicio telefónico.'
    : "You're offline. This may be a saved copy, so it could be out of date. Calling and texting need phone service.";
  var note = null;
  // A screen reader announces a change only in a live region that was already on the page, so an
  // empty one waits from the start and gets the words when the connection drops.
  var live = document.createElement('p');
  live.className = 'visually-hidden';
  live.setAttribute('role', 'status');
  document.body.appendChild(live);
  function update() {
    if (navigator.onLine === false && !note) {
      note = document.createElement('p');
      note.className = 'offline-note';
      note.textContent = text;
      main.insertBefore(note, main.firstChild);
      live.textContent = text;
    } else if (navigator.onLine !== false && note) {
      note.parentNode.removeChild(note);
      note = null;
      live.textContent = '';
    }
  }
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
})();

// Printing: folded sections print open, then go back to how they were.
(function () {
  var reopened = [];
  window.addEventListener('beforeprint', function () {
    reopened = Array.prototype.filter.call(document.querySelectorAll('details:not([open])'), function (fold) {
      fold.open = true;
      return true;
    });
  });
  window.addEventListener('afterprint', function () {
    reopened.forEach(function (fold) { fold.open = false; });
    reopened = [];
  });
})();

// Print button on the wallet card page. Hidden until JavaScript can run it.
(function () {
  var button = document.querySelector('.print-button');
  if (!button || !window.print) return;
  button.hidden = false;
  var hint = document.querySelector('.print-hint');
  if (hint) hint.hidden = false;
  button.addEventListener('click', function () { window.print(); });
})();
