#!/usr/bin/env python3
"""Tests the website in a real browser, served the way GitHub Pages will serve it.

    python3 tools/test_browser.py                    # everything, a few minutes
    python3 tools/test_browser.py --only keyboard    # one group; see GROUPS below
    python3 tools/test_browser.py --pages get-help/  # only pages whose path has this text
    python3 tools/test_browser.py --screens DIR      # also save phone screenshots

Needs Python 3 and Google Chrome or Chromium. Chrome runs with a throwaway profile. The axe group
runs axe-core's WCAG 2.2 A and AA rules; the first time, it downloads one pinned, hash-checked copy
of axe-core into tools/cache/ (see tools/axe_core.py). Nothing else is downloaded.

It never calls, texts, chats, or submits anything: clicks on call and text links are
refused here and blocked in the page. Quick exit is tested against a stand-in for
weather.gov, so no outside site is contacted.

Passing shows the pages behave as tested in desktop Chrome, including its phone-size
emulation. It is not a test on a real phone or with a screen reader, and it says
nothing about whether the content is right. See notes/CONTENT-REVIEW.md.
"""
import argparse
import base64
import html
import html.parser
import http.server
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

TOOLS = pathlib.Path(__file__).resolve().parent
ROOT = TOOLS.parent
sys.path.insert(0, str(TOOLS))
import axe_core  # noqa: E402
from browser import Browser, Tab, find_chrome  # noqa: E402
from check_site import PHONE_SCHEMES, OTHER_PHONE_SCHEMES, SHOWN_OPACITY, allowed_numbers, find_pages, phone_digits, scheme_of  # noqa: E402
from preview_server import BASE, PAGES_CACHE, Server, make_server, published_items  # noqa: E402

# name, width, height, phone-style viewport
VIEWPORTS = [
    ("phone 320x568", 320, 568, True),
    ("phone 375x667", 375, 667, True),
    ("phone 390x844", 390, 844, True),
    ("phone 430x932", 430, 932, True),
    ("phone landscape 568x320", 568, 320, True),
    # Shorter phones on their side, where the compact one-row strip pins (see notes/DECISIONS.md).
    ("phone landscape 568x300", 568, 300, True),
    ("phone landscape 640x290", 640, 290, True),
    # Below the compact strip's height limit, 192px at the default text size, where even one row
    # would cover more than a quarter of the screen.
    ("phone landscape 640x180", 640, 180, True),
    # Safari on an iPhone 17 on its side, as measured in the iOS Simulator: its toolbars take
    # the rest, and page layout keeps this height even when they shrink.
    ("phone landscape 750x292", 750, 292, True),
    ("phone landscape 844x390", 844, 390, True),
    ("tablet 768x1024", 768, 1024, True),
    ("tablet landscape 1024x768", 1024, 768, True),
    ("laptop 1280x800", 1280, 800, False),
    ("desktop 1440x900", 1440, 900, False),
    ("400% zoom of 1280x900", 320, 225, False),
    # Typical sizes, not measured on devices: an Android phone in split-screen, upright and on its side,
    # a foldable's cover screen alone and in split-screen, its inner screen both ways, and very small
    # screens. EXPECT below says which strip each must show.
    ("split-screen phone 412x400", 412, 400, True),
    ("split-screen phone 360x330", 360, 330, True),
    ("split-screen phone on its side 456x380", 456, 380, True),
    ("foldable cover screen 280x653", 280, 653, True),
    ("foldable cover screen in split-screen 280x320", 280, 320, True),
    ("foldable inner screen 700x840", 700, 840, True),
    ("foldable inner screen on its side 840x700", 840, 700, True),
    ("very small screen 240x320", 240, 320, True),
    ("very small screen 280x280", 280, 280, True),
]
# Which strip these sizes must show at the default text size, in each language: the full strip pinned,
# the compact strip pinned, or the strip scrolling away with Quick exit floating. Where the full strip
# would take more than a quarter of the height, the compact strip pins if it fits; if it doesn't, the
# full strip stays pinned up to a third of the height and scrolls away above that. See "Narrow screens
# just over 300px tall" in assets/styles.css. tools/test_webkit.py uses this too.
EXPECT = {
    "phone 320x568": {"en": "full", "es": "full"},
    "phone landscape 568x320": {"en": "compact", "es": "compact"},
    "split-screen phone 412x400": {"en": "full", "es": "full"},
    "split-screen phone 360x330": {"en": "compact", "es": "scrolls"},
    "split-screen phone on its side 456x380": {"en": "compact", "es": "full"},
    "foldable cover screen 280x653": {"en": "full", "es": "full"},
    "foldable cover screen in split-screen 280x320": {"en": "scrolls", "es": "scrolls"},
    "foldable inner screen 700x840": {"en": "full", "es": "full"},
    "foldable inner screen on its side 840x700": {"en": "full", "es": "full"},
    "very small screen 240x320": {"en": "scrolls", "es": "scrolls"},
    "very small screen 280x280": {"en": "scrolls", "es": "scrolls"},
}
# At the default text size, a pinned full strip may take more than ONE_ROW_MAX_PERCENT of the height only
# where the compact strip doesn't fit, and never more than this.
FULL_MAX_PERCENT = 100 / 3
# Where the crisis strip must stay pinned, so 988 and 911 are always one tap away.
MUST_PIN = {
    "phone 320x568", "phone 375x667", "phone 390x844", "phone 430x932",
    "phone landscape 568x320", "phone landscape 568x300", "phone landscape 640x290",
    "phone landscape 750x292", "phone landscape 844x390", "tablet 768x1024",
}
# Where the crisis strip must scroll away, because pinned it would cover too much of the screen.
# Quick exit floats in the corner there, as everywhere the strip scrolls away.
MUST_NOT_PIN = {"phone landscape 640x180"}
# Where the compact strip must be in use, in both languages. This also shows the audit can tell
# it is there, which the checks of its limits need.
COMPACT = {"phone landscape 568x300", "phone landscape 640x290"}
# Phones on their side, where the pinned strip must also be a single row taking a quarter of the
# screen's height or less: the compact strip on short screens, the full one on wider screens. The
# compact strip must keep to these limits at every size and text size, wherever it is in use.
ONE_ROW = {"phone landscape 568x300", "phone landscape 640x290", "phone landscape 750x292", "phone landscape 844x390"}
ONE_ROW_MAX_PERCENT = 25
# name, width, height, phone-style viewport, text sizes in percent of the browser's default
TEXT_SIZES = [
    ("phone 320x568", 320, 568, True, (150, 200)),
    ("phone 390x844", 390, 844, True, (150, 200)),
    ("phone landscape 568x300", 568, 300, True, (150, 200)),
    ("phone landscape 640x290", 640, 290, True, (150, 200)),
    ("phone landscape 750x292", 750, 292, True, (150, 200)),
    ("phone landscape 844x390", 844, 390, True, (150, 200)),
    # Smaller text, as with desktop Chrome's "Small" font size, just past where the compact strip's
    # width limits would be without their floors in px. Part of the row doesn't shrink with the text.
    ("short screen 236x200", 236, 200, True, (75,)),
    ("short screen 410x200", 410, 200, True, (75,)),
    # Smaller text where, without the floors in px of the strip's own limits, the full strip would take
    # more than a quarter of the screen's height, where at 100% it takes less or scrolls away: past its
    # width limit (250x350), its height limit (400x290), its height limit on a wide screen (750x185),
    # both (232x240), and with its extra words (750x370, in Spanish) or its wider row gap (320x390).
    # Every size with text below 100% is also measured at 100%, for the comparison in test_textsize.
    ("short screen 232x240", 232, 240, True, (75,)),
    ("short screen 250x350", 250, 350, True, (75,)),
    ("short screen 400x290", 400, 290, True, (75,)),
    ("short screen 750x185", 750, 185, True, (75,)),
    ("short screen 750x370", 750, 370, True, (75,)),
    ("short screen 320x390", 320, 390, True, (75,)),
    # Smaller text on a phone on its side wider than the compact strip's em limits, where only their floors in
    # px keep it pinned there, as at 100%.
    ("short screen 640x290", 640, 290, True, (75,)),
    # A narrow screen with smaller text, where only the full strip's width floor in px keeps it from pinning,
    # as at 100%. Shorter narrow screens also have the rules for narrow screens just over 300px tall. Not
    # taller: from about 600px tall at 75% text, and 844px at 100%, the floating Quick exit covers a crisis
    # button on the first screen of some pages, a known problem in notes/worklogs/2026-11-09-claude-strip-fixes.md.
    ("narrow screen 250x500", 250, 500, True, (75,)),
    # Typical sizes, not measured on devices: split-screen and foldables. With 75% text the strip must pin
    # as at 100%, where the rules for narrow screens just over 300px tall decide; with larger text the page
    # must still fit.
    ("split-screen phone 360x330", 360, 330, True, (75,)),
    ("foldable cover screen in split-screen 280x320", 280, 320, True, (75,)),
    ("split-screen phone 412x400", 412, 400, True, (150, 200)),
    ("foldable cover screen 280x653", 280, 653, True, (150,)),
    ("foldable inner screen 700x840", 700, 840, True, (150, 200)),
    # Larger text on a desktop width must get a header that fits, not one that runs off the screen.
    ("tablet landscape 1024x768", 1024, 768, True, (150, 200)),
    ("laptop 1280x800", 1280, 800, False, (150, 200)),
]
# With larger or smaller text, where the strip must still pin, and in which languages. On a phone on
# its side that is the compact strip. The Spanish row is longer, so it pins in fewer places. Elsewhere
# at these sizes the strip may scroll away, and Quick exit floats.
MUST_PIN_TEXT = {
    ("phone 390x844", 150): {"en", "es"},
    ("phone landscape 568x300", 150): {"en"},
    ("phone landscape 640x290", 150): {"en"},
    ("phone landscape 640x290", 200): {"en"},
    ("phone landscape 750x292", 150): {"en"},
    ("phone landscape 750x292", 200): {"en"},
    ("phone landscape 844x390", 150): {"en", "es"},
    ("phone landscape 844x390", 200): {"en"},
    ("short screen 410x200", 75): {"en"},
}
GROUPS = [
    "links", "matrix", "textsize", "keyboard", "menu", "jumps", "folds", "language",
    "quickexit", "reducedmotion", "welcome", "corner", "nojs", "print", "contact", "a11ytree", "axe", "offline", "speed", "modes", "privacy",
]
# With --parallel, each of these lists runs in a browser of its own at the same time. Then every other group runs with
# the computer to itself, because some of them, such as speed, measure time. None of these three does.
SIDE_BY_SIDE = [["matrix"], ["jumps"], ["textsize", "corner"]]
# Runs in every page and frame before the page's own scripts. A click, tap or Enter on a link that leaves
# the local test site is stopped, unless the test said to expect that address and answers it with a
# stand-in. A call, text, or other app link is always stopped, whatever its letter case. The browser
# itself can't reach other sites either: see Browser in tools/browser.py.
SAFE_CLICKS = """
(function (allowed) {
  function blocked(link) {
    var url;
    try { url = new URL(link.href, location.href); } catch (e) { return true; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
    if (url.origin === location.origin) return false;
    return !allowed.some(function (start) { return url.href.indexOf(start) === 0; });
  }
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href], area[href]');
    if (link && blocked(link)) { event.preventDefault(); event.stopPropagation(); window.__blockedClick = String(link.href); }
  }, true);
})(%s);
"""

# Reads the page and reports layout, contrast, and naming problems. Runs inside the page.
AUDIT_JS = r"""
(function () {
  var out = {hscroll: null, offscreen: [], clipped: [], smallTargets: [], tinyTargets: [], overlaps: [],
             brokenImages: [], contrast: [], unnamed: [], pinned: null, exitCovers: [], colorOnlyLinks: [], stripTargets: [],
             deadCrisis: [], exitCoversTop: [], stripTop: false, stripBottom: false, headerBottom: false, stripHidden: [],
             stripRows: 0, pinnedShare: 0, compact: false, exitFixed: false, exitInStrip: false, exitFloatsAfter: null, extraShown: false, runTogether: []};
  function shown(el) {
    var s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') return false;
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }
  // How opaque an element is, with the opacity and any opacity() filter of every parent multiplied in.
  // A link can be "shown" and tappable at opacity 0, so the crisis links are also checked for this.
  function opacity(el) {
    var value = 1;
    for (var node = el; node && node.nodeType === 1; node = node.parentElement) {
      var s = getComputedStyle(node);
      value *= parseFloat(s.opacity);
      (s.filter.match(/opacity\([^)]*\)/g) || []).forEach(function (f) {
        var m = f.match(/opacity\(\s*([\d.]+)(%?)/);
        if (m) value *= parseFloat(m[1]) / (m[2] ? 100 : 1);
      });
    }
    return value;
  }
  // Things that let taps through can still cover a link. For a moment they are made to catch taps,
  // so a hit test finds them, and then they are put back exactly as they were.
  var passThrough = Array.prototype.filter.call(document.querySelectorAll('*'), function (n) {
    return getComputedStyle(n).pointerEvents === 'none';
  });
  function hitTest(el, seen) {
    var saved = [];
    if (seen) passThrough.forEach(function (n) {
      saved.push([n, n.style.getPropertyValue('pointer-events'), n.style.getPropertyPriority('pointer-events')]);
      n.style.setProperty('pointer-events', 'auto', 'important');
    });
    var r = el.getClientRects()[0] || el.getBoundingClientRect();
    var y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
    var problem = '';
    [r.left + 3, r.left + r.width / 2, r.right - 3].forEach(function (x) {
      var hit = document.elementFromPoint(Math.min(Math.max(x, 0), innerWidth - 1), y);
      if (!problem && !(hit && (hit === el || el.contains(hit)))) problem = hit ? 'is under ' + name(hit) : 'is off the screen';
    });
    saved.forEach(function (s) { s[0].style.setProperty('pointer-events', s[1], s[2]); });
    return problem;
  }
  // Why a person can't see a crisis link where it is, or '' if they can: hidden, too faint (SHOWN_OPACITY
  // in tools/check_site.py), clipped or scaled to nothing, off the screen, or under something else.
  function unseen(el) {
    if (!el) return 'is missing';
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility !== 'visible') return 'is hidden';
    var o = opacity(el);
    if (o < __SHOWN_OPACITY__) return 'is see-through (opacity ' + o.toFixed(2) + ' with its parents)';
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return 'has no size';
    if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return 'is off the screen';
    var covered = hitTest(el, true);
    return covered ? covered.replace('is under', 'is covered by') : '';
  }
  function hiddenOnPurpose(el) {
    return !!el.closest('.visually-hidden, .skip-link');
  }
  function name(el) {
    var cls = el.className && el.className.baseVal === undefined && el.className ? '.' + String(el.className).trim().split(/\s+/).join('.') : '';
    var text = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return el.tagName.toLowerCase() + cls + (text ? ' "' + text + '"' : '');
  }
  var de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.hscroll = [de.scrollWidth, de.clientWidth];

  var all = Array.prototype.slice.call(document.querySelectorAll('body *'));
  all.forEach(function (el) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return;
    if (hiddenOnPurpose(el) || !shown(el)) return;
    var r = el.getBoundingClientRect();
    if (r.right > de.clientWidth + 1 || r.left < -1) {
      // Inside a sideways-scrolling area is fine; nothing here should scroll sideways though.
      out.offscreen.push(name(el) + ' spans ' + Math.round(r.left) + ' to ' + Math.round(r.right));
    }
    var s = getComputedStyle(el);
    if ((s.overflowX === 'hidden' || s.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim()) {
      out.clipped.push(name(el) + ' cuts off sideways: ' + el.scrollWidth + ' > ' + el.clientWidth);
    }
    if ((s.overflowY === 'hidden' || s.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 3 && el.textContent.trim()) {
      out.clipped.push(name(el) + ' cuts off vertically: ' + el.scrollHeight + ' > ' + el.clientHeight);
    }
  });

  // Words run together. A flex or grid box lays its parts out side by side and drops the spaces between
  // them, so "Enviar <span lang="en">PRIDE</span> al 988" in a button reads "EnviarPRIDEal 988" unless
  // the stylesheet gives the gap back. Wherever the page's source has a space between a box's own words
  // and a word in a tag beside them, there must be a gap on screen when they share a line.
  all.forEach(function (el) {
    if (!/flex|grid/.test(getComputedStyle(el).display) || hiddenOnPurpose(el) || !shown(el)) return;
    Array.prototype.forEach.call(el.childNodes, function (node) {
      if (node.nodeType !== 3 || !node.nodeValue.trim()) return;
      var range = document.createRange();
      range.selectNodeContents(node);
      var lines = range.getClientRects();
      if (!lines.length) return;
      [[node.previousSibling, /^\s/, lines[0], true], [node.nextSibling, /\s$/, lines[lines.length - 1], false]].forEach(function (side) {
        var other = side[0], line = side[2];
        if (!other || other.nodeType !== 1 || !side[1].test(node.nodeValue)) return;
        if (other.closest('svg') || !other.textContent.trim() || hiddenOnPurpose(other) || !shown(other)) return;
        var r = other.getBoundingClientRect();
        if (Math.min(r.bottom, line.bottom) - Math.max(r.top, line.top) < 2) return;  // on different lines
        var gap = side[3] ? line.left - r.right : r.left - line.right;
        var words = node.nodeValue.trim().split(/\s+/);
        var pair = side[3] ? other.textContent.trim() + '" and "' + words[0] : words[words.length - 1] + '" and "' + other.textContent.trim();
        if (gap < 0.12 * parseFloat(getComputedStyle(el).fontSize)) {
          out.runTogether.push(name(el) + ' shows no space between "' + pair + '" (' + (Math.round(gap * 10) / 10) + 'px)');
        }
      });
    });
  });

  // Tap targets. Links inside a sentence are exempt, as in WCAG 2.5.8.
  var controls = Array.prototype.slice.call(document.querySelectorAll('a[href], button:not([hidden]), summary')).filter(function (el) {
    return !hiddenOnPurpose(el) && shown(el);
  });
  controls.forEach(function (el) {
    var s = getComputedStyle(el);
    var r = el.getBoundingClientRect();
    var inline = s.display === 'inline';
    if (el.classList.contains('card-link')) return;  // its tap area is the whole card
    // The pinned strip is the one control that is always on screen, so it gets full-size targets.
    if (el.closest('.crisis-bar') && getComputedStyle(el.closest('.crisis-bar')).position === 'sticky' && r.height < 44) {
      out.stripTargets.push(name(el) + ' is ' + Math.round(r.width) + 'x' + Math.round(r.height));
    }
    if (inline) return;  // a link inside a sentence
    var label = name(el) + ' is ' + Math.round(r.width) + 'x' + Math.round(r.height);
    if (r.height < 24 || r.width < 24) out.tinyTargets.push(label);
    else if (r.height < 44) out.smallTargets.push(label);
  });
  // A link inside a sentence must look like a link without relying on color.
  controls.forEach(function (el) {
    if (el.tagName.toLowerCase() !== 'a' || getComputedStyle(el).display !== 'inline' || el.classList.contains('card-link')) return;
    var holder = el.closest('p, li');
    if (!holder || holder.textContent.trim().length <= el.textContent.trim().length) return;
    if (getComputedStyle(el).textDecorationLine.indexOf('underline') < 0) out.colorOnlyLinks.push(name(el));
  });
  // Controls that overlap each other.
  var boxes = controls.filter(function (el) {
    if (el.closest('details:not([open])') && !el.closest('summary')) return false;  // folded away, whatever boxes a browser reports
    return getComputedStyle(el).position !== 'fixed';
  }).map(function (el) { return {el: el, r: el.getClientRects()[0] || el.getBoundingClientRect()}; });
  for (var i = 0; i < boxes.length; i++) {
    for (var j = i + 1; j < boxes.length; j++) {
      var a = boxes[i], b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      var w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      var h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) out.overlaps.push(name(a.el) + ' overlaps ' + name(b.el));
    }
  }

  Array.prototype.slice.call(document.images).forEach(function (img) {
    if (!img.complete || img.naturalWidth === 0) out.brokenImages.push(img.currentSrc || img.src);
  });

  // Contrast, against the color or every gradient stop behind the text.
  function parse(color) {
    var m = color.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(/[ ,\/]+/).map(parseFloat);
    return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1};
  }
  function over(top, under) {
    var a = top.a;
    return {r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1};
  }
  function lum(c) {
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function ratio(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function backgrounds(el) {
    // Layers from the element outward, stopping at the first opaque one.
    var layers = [];
    for (var node = el; node; node = node.parentElement) {
      var s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== 'none') {
        var stops = s.backgroundImage.match(/rgba?\([^)]+\)/g);
        if (stops) { layers.push(stops.map(parse)); if (stops.map(parse).every(function (c) { return c.a === 1; })) return layers; }
      }
      var c = parse(s.backgroundColor);
      if (c && c.a > 0) { layers.push([c]); if (c.a === 1) return layers; }
    }
    layers.push([{r: 255, g: 255, b: 255, a: 1}]);
    return layers;
  }
  function combos(layers) {
    var result = layers[layers.length - 1].slice();
    for (var i = layers.length - 2; i >= 0; i--) {
      var next = [];
      layers[i].forEach(function (t) { result.forEach(function (u) { next.push(over(t, u)); }); });
      result = next.slice(0, 40);
    }
    return result;
  }
  var seen = {};
  var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    var text = walker.currentNode;
    if (!text.nodeValue.trim()) continue;
    var parent = text.parentElement;
    if (!parent || parent.closest('script, style, svg, noscript') || hiddenOnPurpose(parent) || !shown(parent)) continue;
    var s = getComputedStyle(parent);
    var fg = parse(s.color);
    if (!fg) continue;
    var size = parseFloat(s.fontSize);
    var bold = parseInt(s.fontWeight, 10) >= 700;
    var need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
    var worst = 99, bg = null;
    // A parent's opacity fades the text too, though the text's own color doesn't show it.
    var faded = opacity(parent);
    if (faded < 1) fg = {r: fg.r, g: fg.g, b: fg.b, a: fg.a * faded};
    combos(backgrounds(parent)).forEach(function (c) {
      var value = ratio(fg.a < 1 ? over(fg, c) : fg, c);
      if (value < worst) { worst = value; bg = c; }
    });
    if (worst < need) {
      var key = s.color + '|' + Math.round(worst * 100);
      if (!seen[key]) {
        seen[key] = 1;
        out.contrast.push(worst.toFixed(2) + ':1 (needs ' + need + ') on ' + name(parent));
      }
    }
  }

  Array.prototype.slice.call(document.querySelectorAll('a[href], button:not([hidden]), summary')).forEach(function (el) {
    var label = (el.getAttribute('aria-label') || el.textContent || '').trim();
    if (!label && !el.querySelector('img[alt]:not([alt=""])')) out.unnamed.push(el.outerHTML.slice(0, 80));
  });

  // How much of the screen stays covered by pinned things, and what Quick exit covers at the page's end.
  var bar = document.querySelector('.crisis-bar');
  var exit = document.querySelector('.quick-exit');
  var covered = 0;
  if (bar && getComputedStyle(bar).position === 'sticky') covered = bar.getBoundingClientRect().height;
  out.pinned = Math.round(100 * covered / innerHeight);
  // The same share to a hundredth of a percent, for the limit of a quarter of the screen.
  out.pinnedShare = Math.round(10000 * covered / innerHeight) / 100;
  // Whether the compact one-row strip is in use: only it hides the words before Call 911, "In
  // immediate danger," or "Si hay peligro inmediato,".
  var lead = document.querySelector('.crisis-bar .strip-911 .strip-lead');
  out.compact = !!lead && getComputedStyle(lead).display === 'none';
  // Whether the strip shows its extra words, "Need help now?" and "any time", or their Spanish twins.
  out.extraShown = !!bar && Array.prototype.some.call(bar.querySelectorAll('.strip-extra'), function (el) {
    return getComputedStyle(el).display !== 'none';
  });
  // Whether Quick exit floats in the corner, rather than riding inside the strip.
  out.exitFixed = !!exit && getComputedStyle(exit).position === 'fixed';
  // Where the strip scrolls away, Quick exit may ride inside it while it is on screen (html.qe-in-strip,
  // set by menu.js), as long as it floats once the strip has gone. A browser tells the page it scrolled
  // before it draws the next frame; the scroll event below does the same here, at once.
  out.exitInStrip = !!exit && !!bar && !out.exitFixed && bar.contains(exit) && getComputedStyle(bar).position !== 'sticky';
  out.exitFloatsAfter = null;
  if (out.exitInStrip) {
    window.scrollTo({top: window.scrollY + bar.getBoundingClientRect().bottom + 1, behavior: 'instant'});
    window.dispatchEvent(new Event('scroll'));
    out.exitFloatsAfter = getComputedStyle(exit).position === 'fixed';
    window.scrollTo({top: 0, behavior: 'instant'});
  window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('scroll'));
  }
  // How many rows the strip's links and Quick exit take, counting Quick exit only when it is inside the strip.
  var rows = [];
  if (bar) Array.prototype.forEach.call(bar.querySelectorAll('a[href="tel:988"], a[href="sms:988"], a[href="tel:911"], .quick-exit'), function (el) {
    if (!shown(el) || getComputedStyle(el).position === 'fixed') return;
    var r = el.getBoundingClientRect(), middle = r.top + r.height / 2;
    if (!rows.some(function (m) { return Math.abs(m - middle) < 20; })) rows.push(middle);
  });
  out.stripRows = rows.length;
  // The crisis strip's Call 988 is on screen, and can be seen, at the top of the page.
  function inView(el) {
    if (!el || !shown(el) || unseen(el)) return false;
    var r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1;
  }
  var call = document.querySelector('.crisis-bar a[href="tel:988"]');
  out.stripTop = inView(call);
  // Every link in the strip, Quick exit included, can be seen at the top of the page.
  [['Call 988', '.crisis-bar a[href="tel:988"]'], ['Text 988', '.crisis-bar a[href="sms:988"]'],
   ['Call 911', '.crisis-bar a[href="tel:911"]'], ['Quick exit', '.quick-exit']].forEach(function (item) {
    var why = unseen(document.querySelector(item[1]));
    if (why) out.stripHidden.push(item[0] + ' ' + why);
  });
  // Call and text links anywhere, in any letter case, and the crisis buttons. Those in the strip and the
  // crisis buttons must always be there to see. Others may be hidden on purpose at some sizes.
  var crisisLinks = Array.prototype.slice.call(document.querySelectorAll('a[href^="tel:" i], a[href^="sms:" i], .crisis-actions a, .crisis-bar a'))
    .filter(function (el) {
      if (el.closest('details:not([open])') && !el.closest('summary')) return false;  // folded away, whatever boxes a browser reports
      // The strip's spare Call 988 button is hidden while the strip is on screen. The corner group checks it.
      if (el.matches('.call-float')) return shown(el);
      if (el.closest('.crisis-bar, .crisis-actions')) return true;
      return !hiddenOnPurpose(el) && shown(el);
    });
  // A floating Quick exit must not cover a crisis link on the first screen.
  if (exit && shown(exit) && getComputedStyle(exit).position === 'fixed') {
    var pill = exit.getBoundingClientRect();
    crisisLinks.forEach(function (el) {
      if (el === exit) return;
      Array.prototype.forEach.call(el.getClientRects(), function (r) {
        var w = Math.min(pill.right, r.right) - Math.max(pill.left, r.left);
        var h = Math.min(pill.bottom, r.bottom) - Math.max(pill.top, r.top);
        if (w > 1 && h > 1 && out.exitCoversTop.indexOf(name(el)) < 0) out.exitCoversTop.push(name(el));
      });
    });
  }
  // Every crisis link can receive a tap: nothing lies on top of it, at its middle or near either end.
  // It can be seen there too: drawn, opaque enough, and not covered. Nothing is clicked. The page is
  // only asked what is at each point.
  crisisLinks.forEach(function (el) {
    // Twice: WebKit with a desktop scrollbar can leave the first scroll after loading short, near a
    // width where the layout changes, which would leave a crisis button under the pinned strip.
    el.scrollIntoView({block: 'center', behavior: 'instant'});
    el.scrollIntoView({block: 'center', behavior: 'instant'});
    window.dispatchEvent(new Event('scroll'));
    var dead = hitTest(el, false) || unseen(el);
    if (dead) out.deadCrisis.push(name(el) + ' ' + dead);
  });
  window.scrollTo({top: de.scrollHeight, behavior: 'instant'});
  window.dispatchEvent(new Event('scroll'));
  // Scrolled to the end: the pinned strip, or on a wide screen the header's button, is still on screen.
  out.stripBottom = inView(call);
  out.headerBottom = inView(document.querySelector('.site-header .header-cta'));
  // Inside the pinned strip, content scrolls under the strip by design. This is for the floating button.
  if (exit && shown(exit) && getComputedStyle(exit).position === 'fixed') {
    var er = exit.getBoundingClientRect();
    Array.prototype.slice.call(document.querySelectorAll('main *, footer *')).forEach(function (el) {
      if (el.closest('svg') || hiddenOnPurpose(el) || !shown(el)) return;
      // Folded away, whatever boxes a browser reports: macOS WebKit gives a closed fold's text boxes where it
      // would be, though nothing is drawn there. The Chrome tests open every fold before this audit.
      if (el.closest('details:not([open])') && !el.closest('summary')) return;
      var hasOwnText = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
      if (!hasOwnText && !el.matches('a, button, summary')) return;
      var range = document.createRange();
      range.selectNodeContents(el);
      Array.prototype.forEach.call(range.getClientRects(), function (r) {
        var w = Math.min(er.right, r.right) - Math.max(er.left, r.left);
        var h = Math.min(er.bottom, r.bottom) - Math.max(er.top, r.top);
        if (w > 1 && h > 1 && out.exitCovers.indexOf(name(el)) < 0) out.exitCovers.push(name(el));
      });
    });
  }
  window.scrollTo({top: 0, behavior: 'instant'});
  window.dispatchEvent(new Event('scroll'));
  return out;
})()
"""

AUDIT_JS = AUDIT_JS.replace("__SHOWN_OPACITY__", str(SHOWN_OPACITY))

OPEN_ALL = "document.querySelectorAll('details').forEach(function (d) { d.open = true; });"


class Report:
    def __init__(self):
        self.failures = {}
        self.notes = {}
        self.passed = {}

    def fail(self, group, page, message, where=""):
        self.failures.setdefault((group, page, message), []).append(where)

    def note(self, group, page, message, where=""):
        self.notes.setdefault((group, page, message), []).append(where)

    def ok(self, group, count=1):
        self.passed[group] = self.passed.get(group, 0) + count

    def print_summary(self):
        for kind, items in (("NOTE", self.notes), ("FAIL", self.failures)):
            for (group, page, message), wheres in sorted(items.items()):
                places = sorted(set(w for w in wheres if w))
                suffix = ""
                if places:
                    suffix = " [" + ", ".join(places[:4]) + (f", and {len(places) - 4} more" if len(places) > 4 else "") + "]"
                print(f"{kind} {group}: {page}: {message}{suffix}")
        print()
        for group in GROUPS:
            if group in self.passed or any(k[0] == group for k in self.failures):
                bad = sum(1 for k in self.failures if k[0] == group)
                print(f"  {group:14} {self.passed.get(group, 0):6} checks passed, {bad} distinct failures")
        return len(self.failures)

    def to_json(self):
        def rows(items):
            return [{"group": g, "page": p, "message": m, "where": sorted(set(w))} for (g, p, m), w in sorted(items.items())]
        return {"passed": self.passed, "failures": rows(self.failures), "notes": rows(self.notes)}


class Site:
    """A local server for the project, or for a temporary copy of it. It caches like GitHub Pages."""

    def __init__(self, root=ROOT, port=0, cache_control=PAGES_CACHE):
        self.root = pathlib.Path(root)
        self.port = port
        self.cache_control = cache_control
        self.server = None
        self.start()

    def start(self):
        self.server = make_server("127.0.0.1", self.port, self.root, self.cache_control)
        self.port = self.server.server_address[1]
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def stop(self):
        self.server.close_everything()

    @property
    def base(self):
        return f"http://127.0.0.1:{self.port}{BASE}"

    def url(self, page):
        if page == "404.html":
            return self.base + "no-such-page/at-all"
        return self.base + (page[: -len("index.html")] if page.endswith("index.html") else page)


class BadHost:
    """Takes over the site's address when the real server is stopped: it answers every
    request with a server error, or accepts the connection and never answers, like a
    very weak signal. A local stand-in, not a real cell network."""

    def __init__(self, port, stall):
        release = threading.Event()

        class Handler(http.server.BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, format, *args):
                pass

            def do_GET(self):
                if stall:
                    release.wait(300)
                    self.close_connection = True
                    return
                body = b"<!doctype html><title>Stand-in host error</title><p>Host error"
                self.send_response(503)
                self.send_header("Content-Type", "text/html")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)

        self.release = release
        self.server = Server(("127.0.0.1", port), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def stop(self):
        self.release.set()
        self.server.close_everything()


def new_tab(browser, *args, allow=(), **kwargs):
    """A tab whose pages can't follow a link away from the local test site, except to the addresses
    in allow, which the test answers itself with a stand-in page."""
    tab = Tab(browser, *args, **kwargs)
    tab.allowed = tuple(allow)
    tab.send("Page.addScriptToEvaluateOnNewDocument", {"source": SAFE_CLICKS % json.dumps(list(tab.allowed))})
    return tab


def guard_click(tab, selector):
    """A real click at the middle of an element, as Tab.click does, after checking what lies there.
    Refuses a call, text or other app link, a link away from the local test site that this tab wasn't
    told to expect, and a click that would land on something else. The page's guard stops such clicks
    too, and the browser can't reach other sites at all. Returns False if the element isn't on screen."""
    info = tab.js(f"""(function () {{
        var el = document.querySelector({json.dumps(selector)});
        if (!el) return null;
        el.scrollIntoView({{block: 'center', behavior: 'instant'}});
        var r = el.getBoundingClientRect();
        var x = r.left + r.width / 2, y = r.top + r.height / 2;
        var hit = r.width && r.height ? document.elementFromPoint(x, y) : null;
        var link = hit && hit.closest('a[href], area[href]');
        return {{x: x, y: y, w: r.width, h: r.height, onTarget: !!hit && (hit === el || el.contains(hit)),
                 hit: hit ? hit.tagName.toLowerCase() + (hit.className ? '.' + String(hit.className).split(' ')[0] : '') : '',
                 href: link ? String(link.href) : '', local: !!link && new URL(link.href, location.href).origin === location.origin}};
    }})()""")
    if not info or not info["w"] or not info["h"]:
        return False
    if not info["onTarget"]:
        raise RuntimeError(f"refusing to click {selector}: {info['hit']} lies on top of it")
    href = info["href"]
    if href and (scheme_of(href) not in ("http", "https") or not (info["local"] or href.startswith(tab.allowed))):
        raise RuntimeError(f"refusing to click a link the tests must not follow: {href}")
    tab.click_at(info["x"], info["y"])
    return True


def page_problems(tab, page, site):
    """Console and network trouble, except the 404 status the 404 page is supposed to have."""
    found = tab.problems()
    if page == "404.html":
        found = [p for p in found if "status of 404" not in p]
    outside = [u for u in tab.requested_urls() if not u.startswith((site.base, "data:"))]
    return found + [f"contacted another site: {u}" for u in outside]


def report_after_use(tab, group, page, site, report, where=""):
    """After tapping or typing on a page, and before leaving it: script errors since it loaded, and any
    test click that landed on a call or text link, or a link to another site, which the page's guard stopped."""
    for problem in page_problems(tab, page, site):
        report.fail(group, page, problem, where)
    blocked = tab.js("window.__blockedClick || ''")
    if blocked:
        report.fail(group, page, f"a test click landed on a link the tests must not follow, and was stopped: {blocked}", where)


# ---------------------------------------------------------------- links, files, paths


class LinkParser(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls = []
        self.ids = set()
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        for key in ("href", "src"):
            if attrs.get(key):
                self.urls.append(attrs[key])
        for key in ("srcset", "imagesrcset"):
            for candidate in (attrs.get(key) or "").split(","):
                if candidate.strip():
                    self.urls.append(candidate.split()[0])
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])


def fetch(url):
    try:
        with urllib.request.urlopen(url, timeout=20) as response:
            return response.status, response.read(), response.headers.get("Content-Type", ""), response.geturl()
    except urllib.error.HTTPError as error:
        return error.code, error.read(), error.headers.get("Content-Type", ""), url


def test_links(site, pages, report):
    parsed = {}
    urls = {}
    for page in pages:
        status, body, kind, _ = fetch(site.url(page))
        if status != (404 if page == "404.html" else 200):
            report.fail("links", page, f"page answered {status}")
        if "text/html" not in kind:
            report.fail("links", page, f"page has content type {kind}")
        parser = LinkParser()
        parser.feed(body.decode("utf-8"))
        parsed[page] = parser
        urls[page] = site.url(page)
    checked = {}
    for page, parser in parsed.items():
        for url in parser.urls:
            split = urllib.parse.urlsplit(url)
            if split.scheme in ("http", "https", "tel", "sms", "mailto"):
                continue
            if url.startswith("#"):
                if url[1:] and url[1:] not in parser.ids:
                    report.fail("links", page, f"{url} points to a missing section")
                else:
                    report.ok("links")
                continue
            target = urllib.parse.urljoin(urls[page], url)
            bare, fragment = urllib.parse.urldefrag(target)
            if bare not in checked:
                checked[bare] = fetch(bare)
            status, body, kind, final = checked[bare]
            if status != 200:
                report.fail("links", page, f"{url} answered {status}")
                continue
            report.ok("links")
            if fragment:
                inner = LinkParser()
                if "text/html" in kind:
                    inner.feed(body.decode("utf-8"))
                if fragment not in inner.ids:
                    report.fail("links", page, f"{url} points to a missing section")
            if bare.endswith((".html", "/")) and "text/html" not in kind:
                report.fail("links", page, f"{url} has content type {kind}")
    # The address the real site will use, with and without its trailing slash.
    for page in pages:
        if page.endswith("/index.html"):
            status, _, _, final = fetch(site.url(page).rstrip("/"))
            if status != 200 or not final.endswith("/"):
                report.fail("links", page, "address without a trailing slash does not lead to the page")
            else:
                report.ok("links")
    # Nothing but the website is served.
    for private in ("notes/STATUS.md", "CLAUDE.md", "tools/check_site.py", ".github/workflows/site.yml", "README.md", "design/homepage.svg"):
        status, _, _, _ = fetch(site.base + private)
        if status != 404:
            report.fail("links", private, f"would be published (answered {status})")
        else:
            report.ok("links")
    worker = fetch(site.base + "sw.js")
    if "javascript" not in worker[2]:
        report.fail("links", "sw.js", f"content type {worker[2]}")
    manifest = json.loads(fetch(site.base + "manifest.webmanifest")[1])
    if not manifest["start_url"].startswith(".") or not manifest["scope"].startswith("."):
        report.fail("links", "manifest.webmanifest", "start_url and scope must be relative for the /suicideprevention/ path")


# ---------------------------------------------------------------- layout, contrast, naming


def apply_audit(result, group, page, where, report, phone, one_row=False, targets=True):
    """Reports the audit's findings. targets=False leaves out the general tap target sizes, but never
    the crisis strip's own."""
    if result["hscroll"]:
        report.fail(group, page, f"scrolls sideways ({result['hscroll'][0]} > {result['hscroll'][1]})", where)
    for key, label in (("offscreen", "runs off the screen"), ("clipped", "text cut off"), ("overlaps", "controls overlap"),
                       ("brokenImages", "image did not load"), ("contrast", "low contrast"), ("unnamed", "control has no name"),
                       ("colorOnlyLinks", "link in a sentence has no underline"),
                       ("runTogether", "words run together")):
        for item in result[key]:
            report.fail(group, page, f"{label}: {item}", where)
    for item in result["stripTargets"]:
        report.fail(group, page, f"crisis strip tap target under 44px: {item}", where)
    for item in result["tinyTargets"] if targets else []:
        report.fail(group, page, f"tap target under 24px: {item}", where)
    if phone and targets:
        for item in result["smallTargets"]:
            report.note(group, page, f"tap target under the project's 44px aim: {item}", where)
    for item in result["exitCovers"]:
        report.fail(group, page, f"Quick exit covers something at the page's end: {item}", where)
    for item in result["exitCoversTop"]:
        report.fail(group, page, f"Quick exit covers a crisis link at the top of the page: {item}", where)
    for item in result["deadCrisis"]:
        report.fail(group, page, f"a crisis link can't be tapped (SAFETY rule 2): {item}", where)
    for problem in strip_problems(result, one_row):
        report.fail(group, page, problem, where)
    if result["pinned"] and result["pinned"] > 30:
        report.note(group, page, f"the pinned crisis strip covers {result['pinned']}% of the screen", where)
    report.ok(group)


def strip_problems(result, one_row=False):
    """Rules for the crisis strip and Quick exit at every size and text size. Wherever the compact strip
    is pinned, and with one_row wherever any strip is pinned, it is one row taking ONE_ROW_MAX_PERCENT of
    the screen's height or less. Quick exit rides inside a pinned strip, and floats in the corner where
    the strip scrolls away. tools/test_webkit.py uses this too."""
    problems = []
    pinned, compact = result.get("pinned"), result.get("compact")
    if pinned and (compact or one_row):
        rows, share = result.get("stripRows"), result.get("pinnedShare", 0)
        if rows != 1 or share > ONE_ROW_MAX_PERCENT:
            problems.append(f"the pinned {'compact ' if compact else ''}crisis strip takes {rows} row{'' if rows == 1 else 's'} and "
                            f"{share:g}% of the screen's height, where it must be one row of {ONE_ROW_MAX_PERCENT}% or less")
    if not pinned and not result.get("exitFixed") and not (result.get("exitInStrip") and result.get("exitFloatsAfter")):
        problems.append("Quick exit scrolls away with the crisis strip, where it must float in the corner once the strip has gone")
    if pinned and result.get("exitFixed"):
        problems.append("Quick exit floats over the page, where it must be inside the pinned crisis strip")
    return problems


def strip_kind(result):
    """Which crisis strip the audit found: "full" or "compact" pinned, or "scrolls" away."""
    return "scrolls" if not result.get("pinned") else ("compact" if result.get("compact") else "full")


STRIP_WORDS = {"full": "the full crisis strip pinned", "compact": "the compact crisis strip pinned",
               "scrolls": "the crisis strip scrolling away"}


def expected_strip_problems(result, label, page):
    """At the default text size: the strip EXPECT names for this size and language, if it names one, and
    nowhere a pinned full strip taking more than FULL_MAX_PERCENT of the height. tools/test_webkit.py uses
    this too."""
    problems = []
    want = EXPECT.get(label, {}).get("es" if page.startswith("es/") else "en")
    got = strip_kind(result)
    if want and got != want:
        problems.append(f"shows {STRIP_WORDS[got]}, where it must show {STRIP_WORDS[want]}")
    if got == "full" and result.get("pinnedShare", 0) > FULL_MAX_PERCENT:
        problems.append(f"the pinned full crisis strip takes {result['pinnedShare']:g}% of the screen's height, more than a third")
    return problems


# Narrow screens just over 300px tall, such as a phone in split-screen, at the default text size: widths and
# heights either side of the limits in "Narrow screens just over 300px tall" in assets/styles.css.
SHARE_WIDTHS = (240, 256, 257, 259, 260, 278, 279, 290, 299, 300, 311, 312, 320, 321, 324, 325, 340, 366, 367, 400, 456,
                480, 481, 504, 505, 543, 544, 600, 622, 623, 703, 704, 707, 708, 758, 759, 840, 959)
SHARE_HEIGHTS = (301, 330, 353, 354, 383, 384, 418, 419, 450, 480, 481, 484, 485, 491, 492, 520, 556, 557, 567, 568, 600)
# Where the compact strip fits at the default text size, by language, as in assets/styles.css.
COMPACT_FROM = {"en": 312, "es": 544}
SHARE_JS = """(function () {
  var bar = document.querySelector('.crisis-bar'), lead = bar.querySelector('.strip-911 .strip-lead');
  var pinned = getComputedStyle(bar).position === 'sticky';
  return {pinned: pinned, share: pinned ? Math.round(10000 * bar.getBoundingClientRect().height / innerHeight) / 100 : 0,
          compact: !!lead && getComputedStyle(lead).display === 'none',
          extra: Array.prototype.some.call(bar.querySelectorAll('.strip-extra'), function (el) {
            return getComputedStyle(el).display !== 'none'; })};
})()"""


def strip_share_problems(browser, site, pages):
    """At the default text size, on one English and one Spanish page, over SHARE_WIDTHS by SHARE_HEIGHTS: a
    pinned full strip takes more than a quarter of the height only where the compact strip doesn't fit, and
    with its extra words hidden, and never more than a third. A list of (page, where, problem)."""
    found = {}
    tab = new_tab(browser)
    chosen = [next((p for p in pages if p.startswith("es/") == spanish and p != "404.html"), None) for spanish in (False, True)]
    for page in [p for p in chosen if p]:
        lang = "es" if page.startswith("es/") else "en"
        tab.resize(390, 844, True)
        tab.goto(site.url(page))
        for width in SHARE_WIDTHS:
            for height in SHARE_HEIGHTS:
                tab.resize(width, height, True)
                r = tab.js(SHARE_JS)
                if not r["pinned"] or r["compact"] or r["share"] <= ONE_ROW_MAX_PERCENT:
                    continue
                if r["share"] > FULL_MAX_PERCENT:
                    problem = "the pinned full crisis strip takes more than a third of the screen's height"
                elif COMPACT_FROM[lang] <= width <= 703:
                    problem = "the full crisis strip pins over more than a quarter of the screen's height, where the compact strip fits"
                elif r["extra"]:
                    problem = "the pinned full crisis strip shows its extra words, taking more than a quarter of the screen's height"
                else:
                    continue
                first_and_count = found.setdefault((page, problem), [f"{width}x{height}, {r['share']:g}%", 0])
                first_and_count[1] += 1
    tab.close()
    return [(page, f"{first}, and {count - 1} more size(s)" if count > 1 else first, problem)
            for (page, problem), (first, count) in found.items()]


def test_matrix(browser, site, pages, report, screens=None):
    tab = new_tab(browser)
    for label, width, height, phone in VIEWPORTS:
        tab.resize(width, height, phone)
        for dark in (False, True):
            tab.media(dark=dark)
            where = f"{label}, {'dark' if dark else 'light'}"
            for page in pages:
                # The first time each page loads, wait longer, so an error a moment after loading shows.
                first = (label, dark) == (VIEWPORTS[0][0], False)
                status = tab.goto(site.url(page), settle=0.6 if first else 0.05)
                if status != (404 if page == "404.html" else 200):
                    report.fail("matrix", page, f"page answered {status}", where)
                for problem in page_problems(tab, page, site):
                    report.fail("matrix", page, problem, where)
                # Closed sections first, then everything open.
                closed_scroll = tab.js("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
                if closed_scroll:
                    report.fail("matrix", page, "scrolls sideways with sections closed", where)
                tab.js(OPEN_ALL)
                result = tab.js(AUDIT_JS)
                if label in MUST_PIN and not result["pinned"]:
                    report.fail("matrix", page, "the crisis strip is not pinned", where)
                # SAFETY rule 1: crisis help is always one tap away, at every size and in both color schemes.
                if not result["stripTop"]:
                    report.fail("matrix", page, "the crisis strip's Call 988 is not on screen at the top of the page", where)
                if label in MUST_PIN and not result["stripBottom"]:
                    report.fail("matrix", page, "the crisis strip's Call 988 scrolls off the screen", where)
                if label in MUST_NOT_PIN and result["pinned"]:
                    report.fail("matrix", page, f"the crisis strip is pinned, covering {result['pinnedShare']:g}% of the screen's height, "
                                "where it must scroll away", where)
                if label in COMPACT and not result["compact"]:
                    report.fail("matrix", page, "the compact crisis strip is not in use, or the audit can't tell, so its limits go unchecked", where)
                for problem in expected_strip_problems(result, label, page):
                    report.fail("matrix", page, problem, where)
                for item in result["stripHidden"]:
                    report.fail("matrix", page, f"at the top of the page, the crisis strip's {item} (SAFETY rule 1)", where)
                if width >= 960 and not result["headerBottom"]:
                    report.fail("matrix", page, "the header's Get Support Now button scrolls off the screen", where)
                apply_audit(result, "matrix", page, where, report, phone, one_row=label in ONE_ROW)
    tab.close()
    for page, where, problem in strip_share_problems(browser, site, pages):
        report.fail("matrix", page, problem, f"{where}, default text size")
    report.ok("matrix")


def smaller_text_problems(result, default, percent):
    """With text smaller than the default, the crisis strip stays pinned wherever it is pinned at 100%,
    and a pinned strip takes ONE_ROW_MAX_PERCENT of the screen's height or less, unless it already takes
    more at 100%. "default" is the audit of the same page and size at 100%. The strip's limits have
    floors in px for this: see "Floors in px" in assets/styles.css."""
    problems = []
    before = default["pinnedShare"] if default.get("pinned") else 0
    if default.get("pinned") and not result.get("pinned"):
        problems.append(f"with text at {percent}%, the crisis strip scrolls away, where it stays pinned at 100% text")
    # Since November 10, 2026, with the rules for narrow screens just over 300px tall: smaller text pins the
    # strip only where 100% does, as "Floors in px" in assets/styles.css says.
    if result.get("pinned") and not default.get("pinned"):
        problems.append(f"with text at {percent}%, the crisis strip pins, where it scrolls away at 100% text")
    share = result.get("pinnedShare", 0)
    if result.get("pinned") and share > ONE_ROW_MAX_PERCENT and before <= ONE_ROW_MAX_PERCENT:
        problems.append(f"with text at {percent}%, the pinned crisis strip takes {share:g}% of the screen's height, where it must take "
                        f"{ONE_ROW_MAX_PERCENT}% or less, as at 100% text ({before:g}%)")
    return problems


def test_textsize(browser, site, pages, report):
    """Changes the browser's default font size, as a person's text size setting does. A size with text
    below 100% is measured at 100% first, and compared with it: see smaller_text_problems."""
    tab = new_tab(browser)
    for label, width, height, phone, percents in TEXT_SIZES:
        tab.resize(width, height, phone)
        at_default = {}
        for percent in ([100] if min(percents) < 100 and 100 not in percents else []) + sorted(percents, key=lambda p: p != 100):
            tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16 * percent // 100, "fixed": 13 * percent // 100}})
            where = f"{label}, text at {percent}%"
            for page in pages:
                tab.goto(site.url(page))
                tab.js(OPEN_ALL)
                tab.browser.pump(0.02)
                result = tab.js(AUDIT_JS)
                # Wherever a phone on its side pins the strip, in either language, it is one short row,
                # and so is the compact strip wherever it pins. Smaller text makes links sized by their
                # words smaller, by the reader's own choice, such as Home's "Call" at 21px wide at 75%,
                # so there only the crisis strip's tap targets are measured.
                apply_audit(result, "textsize", page, where, report, False, one_row=label in ONE_ROW, targets=percent >= 100)
                if percent == 100:
                    at_default[page] = result
                elif percent < 100:
                    for problem in smaller_text_problems(result, at_default[page], percent):
                        report.fail("textsize", page, problem, where)
                if ("es" if page.startswith("es/") else "en") in MUST_PIN_TEXT.get((label, percent), ()):
                    if not result["pinned"]:
                        report.fail("textsize", page, "the crisis strip is not pinned", where)
                    elif not result["stripBottom"]:
                        report.fail("textsize", page, "the crisis strip's Call 988 scrolls off the screen", where)
    tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16, "fixed": 13}})
    tab.close()


# ---------------------------------------------------------------- keyboard and focus

FOCUS_JS = r"""
(function () {
  var el = document.activeElement;
  if (!el || el === document.body) return {none: true};
  var s = getComputedStyle(el);
  var after = getComputedStyle(el, '::after');
  var ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) ||
             (after.outlineStyle !== 'none' && parseFloat(after.outlineWidth) >= 2) || s.boxShadow !== 'none' && s.boxShadow.indexOf('0px 0px 0px') >= 0;
  var r = el.getClientRects()[0] || el.getBoundingClientRect();
  var x = r.left + r.width / 2, y = r.top + r.height / 2;
  var hit = document.elementFromPoint(Math.min(x, innerWidth - 1), Math.min(Math.max(y, 0), innerHeight - 1));
  var covered = !hit || !(hit === el || el.contains(hit) || hit.contains(el) || hit.closest('.card') === el.closest('.card') && el.closest('.card'));
  return {
    tag: el.tagName.toLowerCase(),
    cls: String(el.className || ''),
    text: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    href: el.getAttribute('href') || '',
    ring: ring,
    inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
    covered: covered,
    coveredBy: hit ? (hit.tagName.toLowerCase() + (hit.className ? '.' + String(hit.className).split(' ')[0] : '')) : '',
    top: Math.round(r.top),
    bottom: Math.round(r.bottom)
  };
})()
"""


def test_keyboard(browser, site, pages, report):
    tab = new_tab(browser)
    for label, width, height, phone in (("phone 390x844", 390, 844, True), ("desktop 1440x900", 1440, 900, False)):
        tab.resize(width, height, phone)
        tab.media(reduced=True)
        for page in pages:
            tab.goto(site.url(page))
            tab.js(OPEN_ALL)
            count = tab.js("""Array.prototype.filter.call(document.querySelectorAll('a[href], button:not([hidden]), summary'),
                function (el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 || el.classList.contains('skip-link'); }).length""")
            seen = []
            for step in range(count + 2):
                tab.tab_key()
                state = tab.js(FOCUS_JS)
                if state.get("none"):
                    continue
                seen.append(state)
                where = label
                what = f"{state['tag']} \"{state['text']}\""
                if not state["ring"]:
                    report.fail("keyboard", page, f"no visible focus ring on {what}", where)
                if not state["inView"]:
                    report.fail("keyboard", page, f"focused item is off screen: {what} ({state['top']} to {state['bottom']})", where)
                elif state["covered"]:
                    report.fail("keyboard", page, f"focused item is covered by {state['coveredBy']}: {what}", where)
                report.ok("keyboard")
            if not seen or "skip-link" not in seen[0]["cls"]:
                report.fail("keyboard", page, "the first Tab does not land on the skip link", label)
            elif len(seen) > 1 and "quick-exit" not in seen[1]["cls"]:
                report.note("keyboard", page, "Quick exit is not the second Tab stop", label)
            report_after_use(tab, "keyboard", page, site, report, label)
            # The skip link moves focus to the main content. Enter is pressed only on the skip link, so it
            # can't follow whatever else might have the focus.
            tab.goto(site.url(page))
            tab.tab_key()
            if "skip-link" not in (tab.js(FOCUS_JS).get("cls") or ""):
                report.fail("keyboard", page, "the first Tab does not land on the skip link, so Enter was not pressed", label)
                continue
            tab.press("Enter", "Enter", 13)
            tab.browser.pump(0.05)
            if tab.js("document.activeElement && document.activeElement.id") != "main":
                report.fail("keyboard", page, "the skip link does not move focus to the main content", label)
            else:
                report.ok("keyboard")
            # Shift+Tab goes backward.
            tab.goto(site.url(page))
            tab.tab_key()
            tab.tab_key()
            tab.tab_key(shift=True)
            if "skip-link" not in (tab.js(FOCUS_JS).get("cls") or ""):
                report.fail("keyboard", page, "Shift+Tab does not go back", label)
            else:
                report.ok("keyboard")
    tab.close()


def test_menu(browser, site, pages, report):
    tab = new_tab(browser, 390, 844, True)
    state = """(function () {
        var b = document.querySelector('.menu-button'), n = document.getElementById('site-nav');
        return {expanded: b.getAttribute('aria-expanded'), shown: getComputedStyle(n).display !== 'none',
                links: Array.prototype.filter.call(n.querySelectorAll('a'), function (a) {
                    var r = a.getBoundingClientRect(); return r.height > 0; }).length,
                focusOnButton: document.activeElement === b};
    })()"""
    for page in pages:
        tab.goto(site.url(page))
        start = tab.js(state)
        if start["expanded"] != "false" or start["shown"]:
            report.fail("menu", page, "the phone menu does not start closed")
        if not guard_click(tab, ".menu-button"):
            report.fail("menu", page, "the menu button is not on screen")
            continue
        opened = tab.js(state)
        if opened["expanded"] != "true" or not opened["shown"] or opened["links"] < 5:
            report.fail("menu", page, f"the menu did not open: {opened}")
        tab.press("Escape", "Escape", 27)
        closed = tab.js(state)
        if closed["expanded"] != "false" or closed["shown"] or not closed["focusOnButton"]:
            report.fail("menu", page, f"Escape did not close the menu and return focus: {closed}")
        guard_click(tab, ".menu-button")
        # A point outside the open menu that isn't a link or a button: below the list where the screen has
        # room, or else in the header's own margin. With every page in the menu, the list can fill a phone.
        spot = tab.js("""(function () {
            var list = document.getElementById('site-nav').getBoundingClientRect();
            if (list.bottom < innerHeight - 20) return [5, Math.round(list.bottom + 10)];
            var head = document.querySelector('.header-inner').getBoundingClientRect();
            return [Math.round(head.left) + 2, Math.round(head.top) + 2];
        })()""")
        tab.click_at(spot[0], spot[1])  # outside the menu
        tab.browser.pump(0.02)
        if tab.js(state)["expanded"] != "false":
            report.fail("menu", page, "tapping outside did not close the menu")
        report_after_use(tab, "menu", page, site, report)
        report.ok("menu")
    # Following a link leads to the page and leaves the menu closed there.
    home = site.url("index.html")
    tab.goto(home)
    guard_click(tab, ".menu-button")
    guard_click(tab, "#site-nav a[href='get-help/']")
    tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
    if not tab.js("location.pathname").endswith("/get-help/") or tab.js(state)["shown"]:
        report.fail("menu", "index.html", "following a menu link did not lead to the page with the menu closed")
    else:
        report.ok("menu")
    # On a short screen, the menu scrolls, so its last link can still be reached.
    tab.resize(844, 390, True)
    tab.goto(home)
    guard_click(tab, ".menu-button")
    reach = tab.js("""(function () {
        var links = document.querySelectorAll('#site-nav a');
        var last = links[links.length - 1];
        last.scrollIntoView({block: 'end', behavior: 'instant'});
        var r = last.getBoundingClientRect();
        return {bottom: r.bottom, vh: innerHeight, top: r.top, count: links.length};
    })()""")
    if reach["bottom"] > reach["vh"] + 1 or reach["top"] < 0:
        report.fail("menu", "index.html", f"the last menu link can't be reached in landscape: {reach}")
    else:
        report.ok("menu")
    tab.resize(390, 844, True)
    # Rotating to the desktop width resets the menu.
    tab.goto(home)
    guard_click(tab, ".menu-button")
    tab.resize(1280, 800, False)
    tab.browser.pump(0.05)
    if tab.js("document.querySelector('.menu-button').getAttribute('aria-expanded')") != "false":
        report.fail("menu", "index.html", "the menu stays open after the layout changes to desktop")
    else:
        report.ok("menu")
    tab.close()


# Where a jump link stops is the page's scroll padding, so it can be compared with the pinned area at many
# sizes without following a link: widths and heights either side of the limits of the strip, the jump
# padding and the header, and typical phones, split-screen and foldable sizes, at text sizes from 12 to 32px.
JUMP_WIDTHS = (240, 250, 257, 260, 270, 279, 290, 300, 312, 321, 325, 340, 360, 367, 375, 390, 412, 430, 456, 470, 481, 482,
               490, 504, 505, 520, 544, 568, 600, 622, 623, 640, 660, 700, 704, 708, 750, 759, 768, 840, 900, 959, 960, 1000,
               1020, 1021, 1031, 1032, 1042, 1043, 1080, 1200, 1280, 1303, 1304, 1440)
JUMP_HEIGHTS = (242, 250, 290, 300, 301, 330, 354, 360, 383, 384, 400, 419, 430, 470, 481, 492, 520, 557, 568, 600, 653, 700, 768,
                844, 1000)
JUMP_TEXT = (12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32)
# What stays pinned when the page is scrolled to its end: the crisis strip, or the sticky header on wide screens.
JUMP_JS = """(function () {
  var bar = document.querySelector('.crisis-bar'), head = document.querySelector('.site-header');
  // The browser tells the page about a new size just before it next draws, which is after this script
  // when the size was set a moment ago, so tell it now, as Quick exit's place in the strip depends on it.
  window.dispatchEvent(new Event('resize'));
  window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'});
  window.dispatchEvent(new Event('scroll'));
  var cover = 0, what = '';
  if (getComputedStyle(bar).position === 'sticky') { cover = bar.getBoundingClientRect().bottom; what = 'crisis strip'; }
  if (getComputedStyle(head).position === 'sticky' && head.getBoundingClientRect().bottom > cover) {
    cover = head.getBoundingClientRect().bottom; what = 'header';
  }
  window.scrollTo({top: 0, behavior: 'instant'});
  window.dispatchEvent(new Event('scroll'));
  return [Math.round(cover * 100) / 100, what, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, innerHeight];
})()"""


def jump_padding_problems(browser, site, pages, javascript):
    """Where a jump link would stop, at every size and text size above, on one English and one Spanish page:
    never behind the pinned crisis strip or sticky header, and never in the lower half of the screen, unless
    what is pinned takes more than a third of it. Also that what is pinned takes no more than half the
    screen, where no jump link could stop in the top half. A list of (page, where, problem), one for each
    kind of problem and page, with the first size that has it and how many more do."""
    found = {}
    tab = new_tab(browser)
    tab.media(reduced=True)
    if not javascript:
        tab.send("Emulation.setScriptExecutionDisabled", {"value": True})
    chosen = [next((p for p in pages if p.startswith("es/") == spanish and p != "404.html"), None) for spanish in (False, True)]
    for size in JUMP_TEXT:
        tab.send("Page.setFontSizes", {"fontSizes": {"standard": size, "fixed": round(13 * size / 16)}})
        for page in [p for p in chosen if p]:
            tab.resize(390, 844, True)
            tab.goto(site.url(page))
            for width in JUMP_WIDTHS:
                for height in JUMP_HEIGHTS:
                    tab.resize(width, height, width < 1024)
                    cover, what, padding, vh = tab.js(JUMP_JS)
                    # What is pinned may take up to half the screen, and without JavaScript, where the header holds
                    # the whole menu, on a wide screen under 60em with larger text, the header only a third. See
                    # "Wide screens, which pin the header" in assets/styles.css.
                    if cover > vh / 2 + 0.5:
                        kind, detail = f"the pinned {what} takes more than half the screen", f"it ends at {cover:g}px of {vh}px"
                    elif what == "header" and not javascript and width < 60 * size and cover > vh / 3 + 0.5:
                        kind, detail = "without JavaScript, the pinned header takes more than a third of the screen", f"it ends at {cover:g}px of {vh}px"
                    elif cover and padding < cover:
                        kind, detail = f"a jump link stops behind the pinned {what}", f"the scroll padding is {padding:g}px and the {what} ends at {cover:g}px"
                    elif padding > vh / 2 + 0.5 and cover <= vh / 3:
                        kind, detail = "a jump link stops in the lower half of the screen", f"the scroll padding is {padding:g}px of {vh}px"
                    # Where nothing is pinned, the padding is 1rem, so a link stops near the top. Over a quarter of
                    # the screen means a rule for a pinned strip or header applies where nothing is pinned.
                    elif not cover and padding > vh / 4:
                        kind, detail = "a jump link stops lower than it needs to, where nothing is pinned", f"the scroll padding is {padding:g}px of {vh}px"
                    else:
                        continue
                    where = f"{width}x{height}, text at {size}px, {'with' if javascript else 'without'} JavaScript"
                    found.setdefault((page, kind), [where, detail, 0])[2] += 1
    tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16, "fixed": 13}})
    if not javascript:
        tab.send("Emulation.setScriptExecutionDisabled", {"value": False})
    tab.close()
    return [(page, f"{where}, and {count - 1} more size(s)" if count > 1 else where, f"{kind}: {detail}")
            for (page, kind), (where, detail, count) in found.items()]


def test_jumps(browser, site, pages, report):
    """Every jump link lands on visible text, not behind the pinned strip, and in the top half of the screen."""
    tab = new_tab(browser)
    tab.media(reduced=True)
    # The fifth is a short, narrow screen with smaller text, where the strip scrolls away, so jump links must
    # stop as high as on any screen with nothing pinned. Added November 10, 2026: sizes where a jump once
    # stopped behind the strip, with 75% text and on a Spanish page 481px wide, a split-screen phone, and
    # larger text. jump_padding_problems below covers many more sizes and text sizes, with and without
    # JavaScript, without following links.
    for label, width, height, phone, percent in (("phone 390x844", 390, 844, True, 100), ("narrow phone 300x568", 300, 568, True, 100),
                                                 ("phone landscape 844x390", 844, 390, True, 100), ("desktop 1440x900", 1440, 900, False, 100),
                                                 ("short screen 260x250, text at 75%", 260, 250, True, 75),
                                                 ("narrow phone 270x568, text at 75%", 270, 568, True, 75), ("phone 481x844", 481, 844, True, 100),
                                                 ("split-screen phone 412x400", 412, 400, True, 100), ("phone 320x568, text at 200%", 320, 568, True, 200)):
        tab.resize(width, height, phone)
        tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16 * percent // 100, "fixed": 13 * percent // 100}})
        for page in pages:
            tab.goto(site.url(page))
            hashes = tab.js("""Array.from(new Set(Array.prototype.map.call(document.querySelectorAll('a[href^="#"]'),
                function (a) { return a.getAttribute('href'); }))).filter(function (h) { return h.length > 1; })""")
            for fragment in hashes:
                result = tab.js(f"""(function () {{
                    var target = document.getElementById({json.dumps(fragment[1:])});
                    if (!target) return {{missing: true}};
                    location.hash = {json.dumps(fragment)};
                    return new Promise(function (done) {{ requestAnimationFrame(function () {{ requestAnimationFrame(function () {{
                        var r = target.getBoundingClientRect();
                        var bar = document.querySelector('.crisis-bar');
                        var pinned = 0;
                        if (getComputedStyle(bar).position === 'sticky') pinned = bar.getBoundingClientRect().bottom;
                        var head = document.querySelector('.site-header');
                        if (getComputedStyle(head).position === 'sticky') pinned = Math.max(pinned, head.getBoundingClientRect().bottom);
                        done({{top: Math.round(r.top), height: Math.round(r.height), pinned: Math.round(pinned), vh: innerHeight, atEnd: innerHeight + scrollY >= document.documentElement.scrollHeight - 2}});
                    }}); }}); }});
                }})()""")
                if result.get("missing"):
                    report.fail("jumps", page, f"{fragment} has no target", label)
                elif result["height"] < 1:
                    report.fail("jumps", page, f"{fragment} lands on something hidden", label)
                elif result["top"] < result["pinned"] - 1:
                    report.fail("jumps", page, f"{fragment} lands behind the pinned area (top {result['top']}, pinned to {result['pinned']})", label)
                elif result["top"] > result["vh"] and not result["atEnd"]:
                    report.fail("jumps", page, f"{fragment} leaves its target below the screen", label)
                elif result["top"] > result["vh"] / 2 and not result["atEnd"]:
                    report.fail("jumps", page, f"{fragment} leaves its target in the lower half of the screen (top {result['top']} of {result['vh']})", label)
                else:
                    report.ok("jumps")
            report_after_use(tab, "jumps", page, site, report, label)
    tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16, "fixed": 13}})
    for javascript in (True, False):
        for page, where, problem in jump_padding_problems(browser, site, pages, javascript):
            report.fail("jumps", page, problem, where)
        report.ok("jumps")
    # A garbled address must not stop the page's script, which also sets up offline support.
    tab.resize(390, 844, True)
    tab.goto(site.url("get-help/index.html") + "#%E0%A4%A")
    found = [p for p in tab.problems() if "URI" in p or "script" in p.lower()]
    if found:
        report.fail("jumps", "get-help/index.html", f"a garbled address causes a script error: {found[:2]}")
    else:
        report.ok("jumps")
    tab.close()


def test_folds(browser, site, pages, report):
    tab = new_tab(browser, 390, 844, True)
    tab.media(reduced=True)
    for page in pages:
        tab.goto(site.url(page))
        folds = tab.js("document.querySelectorAll('details').length")
        if not folds:
            continue
        open_at_start = tab.js("document.querySelectorAll('details[open]').length")
        if open_at_start:
            report.fail("folds", page, f"{open_at_start} folded sections start open")
        # A real click opens and closes each fold's summary.
        for index in range(folds):
            box = tab.js(f"""(function () {{
                var s = document.querySelectorAll('details > summary')[{index}];
                // On the Daily check-in, a fold may sit in a section whose tab isn't open. A visitor
                // opens that tab first, so the test does too.
                var panel = s.closest('.ci-panel.ci-off');
                var opener = panel && document.querySelector('.ci-tabs a[href="#' + panel.id + '"]');
                if (opener) opener.click();
                s.scrollIntoView({{block: 'center', behavior: 'instant'}});
                var r = s.getBoundingClientRect();
                return {{x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2, h: r.height}};
            }})()""")
            if box["h"] < 44:
                report.fail("folds", page, f"fold {index + 1} is under 44px tall to tap ({box['h']})")
            tab.click_at(box["x"], box["y"])
            tab.browser.pump(0.01)
            if not tab.js(f"document.querySelectorAll('details')[{index}].open"):
                report.fail("folds", page, f"fold {index + 1} did not open when tapped")
            tab.click_at(box["x"], box["y"])
            tab.browser.pump(0.01)
            if tab.js(f"document.querySelectorAll('details')[{index}].open"):
                report.fail("folds", page, f"fold {index + 1} did not close when tapped again")
            report.ok("folds")
        report_after_use(tab, "folds", page, site, report)
        # Links to something inside a fold, from a page's contents list and from a direct address.
        targets = tab.js("""Array.prototype.filter.call(document.querySelectorAll('details [id], section[id]'), function (el) {
                return el.closest('details') || el.querySelector(':scope > details.more');
            }).map(function (el) { return el.id; })""")
        for target in targets:
            # A blank page first, so this is a fresh load of the address, as from a link on another
            # page, not only a change of the #part.
            tab.goto("about:blank")
            tab.goto(site.url(page) + "#" + target)
            opened = tab.js(f"""(function () {{
                var t = document.getElementById({json.dumps(target)});
                var outer = t.closest('details');
                var own = t.querySelector(':scope > details.more');
                return {{outer: !outer || outer.open, own: !own || own.open, h: t.getBoundingClientRect().height}};
            }})()""")
            if not opened["outer"] or not opened["own"] or opened["h"] < 1:
                report.fail("folds", page, f"opening #{target} directly leaves it folded: {opened}")
            else:
                report.ok("folds")
            report_after_use(tab, "folds", page, site, report)
        # And from a link within the page, which changes only the #part.
        if targets:
            tab.goto(site.url(page))
            target = targets[0]
            opened = tab.js(f"""new Promise(function (done) {{
                location.hash = {json.dumps('#' + target)};
                requestAnimationFrame(function () {{
                    var t = document.getElementById({json.dumps(target)});
                    var outer = t.closest('details'), own = t.querySelector(':scope > details.more');
                    done({{outer: !outer || outer.open, own: !own || own.open}});
                }});
            }})""")
            if not opened["outer"] or not opened["own"]:
                report.fail("folds", page, f"a link within the page to #{target} leaves it folded: {opened}")
            else:
                report.ok("folds")
    tab.close()


def test_language(browser, site, pages, report):
    tab = new_tab(browser, 390, 844, True)
    pairs = {}
    for page in pages:
        tab.goto(site.url(page))
        info = tab.js("""(function () {
            var a = document.querySelector('.lang-switch a');
            return {lang: document.documentElement.lang, href: a && a.href, hreflang: a && a.getAttribute('hreflang'),
                    linkLang: a && a.getAttribute('lang'), text: a && a.textContent.trim()};
        })()""")
        if not info["href"]:
            report.fail("language", page, "no language switch")
            continue
        want = "es" if page.startswith("es/") else "en"
        if info["lang"] != want:
            report.fail("language", page, f"html lang is {info['lang']}")
        other = "en" if want == "es" else "es"
        if info["hreflang"] != other or info["linkLang"] != other:
            report.fail("language", page, f"switch should be marked {other}: {info}")
        guard_click(tab, ".lang-switch a")
        tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
        landed = tab.js("""({lang: document.documentElement.lang, back: (document.querySelector('.lang-switch a') || {}).href || '', url: location.href})""")
        if landed["lang"] != other:
            report.fail("language", page, f"the switch led to a page in {landed['lang']}: {landed['url']}")
        pairs[page] = (site.url(page), landed["url"], landed["back"])
        if page != "404.html" and landed["back"].rstrip("/") != site.url(page).rstrip("/"):
            report.fail("language", page, f"the other language's switch does not lead back: {landed['back']}")
        else:
            report.ok("language")
    tab.close()
    language_preference(browser, site, pages, report)


# How the Spanish link looks, and whether it stands out: a border, as .lang-offer in assets/styles.css adds.
LANG_LINK_JS = """(function () {
    var a = document.querySelector('.lang-switch a');
    if (!a) return null;
    var s = getComputedStyle(a);
    return {text: a.textContent.trim(), border: parseFloat(s.borderTopWidth) || 0, background: s.backgroundColor,
            first: (navigator.languages || [])[0] || navigator.language, lang: document.documentElement.lang,
            stored: localStorage.length + sessionStorage.length + (document.cookie ? 1 : 0)};
})()"""


def prefer_languages(tab, languages):
    """Sets the browser's preferred languages, as a person's language setting does, through DevTools."""
    agent = tab.js("navigator.userAgent")
    tab.send("Emulation.setUserAgentOverride", {"userAgent": agent, "acceptLanguage": languages})


def language_preference(browser, site, pages, report):
    """When the browser's first language is Spanish, an English page's "Leer en español" link stands out,
    with the same words, nothing stored, and nothing sent. Not on Spanish pages, not when Spanish is only
    a second choice, and not without JavaScript."""
    english = [page for page in pages if not page.startswith("es/")]
    spanish = [page for page in pages if page.startswith("es/")]
    for dark in (False, True):
        tab = new_tab(browser, 390, 844, True)
        tab.media(dark=dark)
        prefer_languages(tab, "es-US,es;q=0.9,en;q=0.8")
        where = f"Spanish first, {'dark' if dark else 'light'}"
        for page in english:
            tab.goto(site.url(page))
            info = tab.js(LANG_LINK_JS)
            if not info:
                continue  # a page with no language switch, such as the page-not-found page
            if not str(info["first"]).lower().startswith("es"):
                report.fail("language", page, f"the test could not set Spanish as the first language: {info['first']}", where)
                continue
            if not info["border"]:
                report.fail("language", page, "the Spanish link does not stand out for a browser whose first language is Spanish", where)
            if info["text"] != "Leer en español":
                report.fail("language", page, f"the Spanish link's words changed: \"{info['text']}\"", where)
            if info["stored"]:
                report.fail("language", page, "the page stores something after reading the browser's language", where)
            for problem in page_problems(tab, page, site):
                report.fail("language", page, problem, where)
            # The layout audit, for the link's new look. Its notes about tap targets under 44px are the
            # matrix group's, so they aren't repeated here; under 24px still fails.
            apply_audit(tab.js(AUDIT_JS), "language", page, where, report, False)
        tab.close()
    tab = new_tab(browser, 390, 844, True)
    for languages, chosen, why in (("en-US,es;q=0.9", english, "a browser whose first language is English"),
                                   ("es-US,es;q=0.9", spanish, "a Spanish page")):
        prefer_languages(tab, languages)
        for page in chosen:
            tab.goto(site.url(page))
            info = tab.js(LANG_LINK_JS)
            if info and info["border"]:
                report.fail("language", page, f"the language link stands out on {why}")
            else:
                report.ok("language")
    # Without JavaScript, the link looks as it always does.
    prefer_languages(tab, "es-US,es;q=0.9")
    for page in english[:3]:
        tab.send("Emulation.setScriptExecutionDisabled", {"value": True})
        tab.goto(site.url(page))
        tab.send("Emulation.setScriptExecutionDisabled", {"value": False})
        info = tab.js(LANG_LINK_JS)
        if info and info["border"]:
            report.fail("language", page, "the Spanish link stands out without JavaScript, where nothing may change")
        else:
            report.ok("language")
    tab.close()


# ---------------------------------------------------------------- quick exit


def follow_quick_exit(tab):
    """Clicks Quick exit and answers the request for weather.gov with a stand-in page."""
    if not guard_click(tab, ".quick-exit"):
        raise RuntimeError("Quick exit is not on screen")
    event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
    url = event["params"]["request"]["url"]
    tab.send("Fetch.fulfillRequest", {
        "requestId": event["params"]["requestId"],
        "responseCode": 200,
        "responseHeaders": [{"name": "Content-Type", "value": "text/html"}],
        "body": base64.b64encode(b"<!doctype html><title>Stand-in for weather.gov</title>").decode(),
    })
    tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
    return url


def history_entries(tab):
    history = tab.send("Page.getNavigationHistory")
    return history["currentIndex"], [entry["url"] for entry in history["entries"]]


# Quick exit leads here. The tests answer it with a stand-in page, so weather.gov is never contacted.
WEATHER = "https://www.weather.gov/"


def test_quickexit(browser, site, pages, report):
    home, help_page = site.url("index.html"), site.url("get-help/index.html")
    pattern = {"patterns": [{"urlPattern": "https://www.weather.gov/*"}]}

    # On every page, Quick exit is on screen, first after the skip link, and replaces the page. At 640x290
    # it is inside the compact strip.
    for label, width, height, phone in (("phone 390x844", 390, 844, True), ("phone landscape 844x390", 844, 390, True),
                                        ("phone landscape 640x290", 640, 290, True), ("desktop 1440x900", 1440, 900, False)):
        for page in pages:
            tab = new_tab(browser, width, height, phone, allow=[WEATHER])
            tab.send("Fetch.enable", pattern)
            tab.goto(site.url(page))
            box = tab.js("""(function () {
                var e = document.querySelector('.quick-exit');
                var bar = document.querySelector('.crisis-bar');
                var pinnedInStrip = getComputedStyle(bar).position === 'sticky';
                var reasons = [];
                var de = document.documentElement;
                [0, de.scrollHeight / 2, de.scrollHeight].forEach(function (top) {
                    window.scrollTo({top: top, behavior: 'instant'});
                    var r = e.getBoundingClientRect();
                    var at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) reasons.push('off screen at ' + Math.round(top));
                    else if (!at || !e.contains(at)) reasons.push('covered at ' + Math.round(top));
                    if (pinnedInStrip) {
                        var b = bar.getBoundingClientRect();
                        if (!bar.contains(e) || getComputedStyle(e).position === 'fixed' || r.top < b.top || r.bottom > b.bottom) reasons.push('not inside the pinned strip');
                    } else if (getComputedStyle(e).position !== 'fixed') {
                        reasons.push('neither pinned in the strip nor fixed to the screen');
                    }
                });
                window.scrollTo({top: 0, behavior: 'instant'});
  window.dispatchEvent(new Event('scroll'));
                // A tap aimed at Call 911 must not land on Quick exit.
                var q = e.getBoundingClientRect();
                var c = bar.querySelector('a[href="tel:911"]').getBoundingClientRect();
                var sameRow = q.top < c.bottom && c.top < q.bottom;
                if (pinnedInStrip && sameRow && q.left - c.right < 8 && c.left - q.right < 8) reasons.push('too close to Call 911');
                return {reasons: Array.from(new Set(reasons)), href: e.href};
            })()""")
            for reason in box["reasons"]:
                report.fail("quickexit", page, f"Quick exit is {reason}", label)
            before = tab.send("Page.getNavigationHistory")
            count_before = len(before["entries"])
            url = follow_quick_exit(tab)
            index, entries = history_entries(tab)
            address = site.url(page)
            if not url.startswith("https://www.weather.gov/"):
                report.fail("quickexit", page, f"Quick exit led to {url}", label)
            if len(entries) != count_before or any(e.startswith(address) for e in entries):
                report.fail("quickexit", page, f"the page stayed in the tab's history: {entries}", label)
            else:
                report.ok("quickexit")
            tab.close()

    # The page goes blank at once, even if the neutral site is slow to answer.
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", pattern)
    tab.goto(help_page)
    # Chrome holds back questions to a page while it navigates to another site, so the page reports for itself.
    tab.js("""document.addEventListener('click', function () {
        console.info('exit-check:' + getComputedStyle(document.documentElement).display);
        console.info('exit-title:' + document.title);
    })""")
    tab.clear_events()
    guard_click(tab, ".quick-exit")
    event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
    tab.browser.pump(0.5)  # on a busy computer the page's own messages can arrive after the request
    said = [arg.get("value", "") for e in tab.browser.events if e.get("sessionId") == tab.session and e["method"] == "Runtime.consoleAPICalled"
            for arg in e["params"]["args"]]
    if "exit-check:none" not in said:
        report.fail("quickexit", "get-help/index.html", f"the page stays on screen while weather.gov loads: {said}")
    else:
        report.ok("quickexit")
    # The tab strip, tab switcher and history menu would show the page's title until weather.gov arrives.
    if "exit-title:" not in said:
        report.fail("quickexit", "get-help/index.html", f"the tab's title still names the page while weather.gov loads: {said}")
    else:
        report.ok("quickexit")
    tab.send("Fetch.failRequest", {"requestId": event["params"]["requestId"], "errorReason": "Aborted"})
    tab.close()

    # Coming back to a blanked page shows it again only in a Home Screen app. In a browser tab,
    # switching apps while weather.gov loads must not show the page that was left.
    blank_and_return = """(function () {
        document.documentElement.hidden = true;
        document.dispatchEvent(new Event('visibilitychange'));
        return document.documentElement.hidden;
    })()"""
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.goto(help_page)
    if not tab.js(blank_and_return):
        report.fail("quickexit", "get-help/index.html", "switching apps during Quick exit shows the page that was left again")
    else:
        report.ok("quickexit")
    # Chrome's DevTools can't switch on Home Screen mode, so set the flag iPhones use for it.
    tab.js("Object.defineProperty(navigator, 'standalone', {value: true, configurable: true})")
    if tab.js(blank_and_return):
        report.fail("quickexit", "get-help/index.html", "coming back to the page after Quick exit leaves it blank")
    else:
        report.ok("quickexit")
    tab.close()

    # It works from the first moment, before the page's script file has arrived.
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", {"patterns": pattern["patterns"] + [{"urlPattern": "*/assets/menu.js"}]})
    tab.send("Network.setBypassServiceWorker", {"bypass": True})  # or the worker's request can't be held
    tab.clear_events()
    tab.send("Page.navigate", {"url": help_page})
    held = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
    if "menu.js" not in held["params"]["request"]["url"]:
        report.fail("quickexit", "get-help/index.html", f"expected the script file to load first: {held['params']['request']['url']}")
    tab.browser.pump(0.5)
    before = len(tab.send("Page.getNavigationHistory")["entries"])
    guard_click(tab, ".quick-exit")
    event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
    tab.send("Fetch.fulfillRequest", {
        "requestId": event["params"]["requestId"], "responseCode": 200,
        "responseHeaders": [{"name": "Content-Type", "value": "text/html"}],
        "body": base64.b64encode(b"<!doctype html><title>Stand-in</title>").decode(),
    })
    tab.browser.pump(0.5)
    _, entries = history_entries(tab)
    if help_page in entries or len(entries) != before:
        report.fail("quickexit", "get-help/index.html", f"a tap before the script file loads leaves the page in history: {entries}")
    else:
        report.ok("quickexit")
    tab.close()

    # What it can't do, so the site's wording can stay accurate.
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", pattern)
    tab.goto(help_page)
    guard_click(tab, ".toc a")
    tab.browser.pump(0.3)
    follow_quick_exit(tab)
    _, entries = history_entries(tab)
    print(f"  Quick exit after a link within the page: history is {entries}")
    if help_page not in entries:
        report.fail("quickexit", "get-help/index.html", "expected the page to stay in history after a link within it; the site's wording needs another look")
    else:
        report.note("quickexit", "(limit)", "after a link within a page, Back from weather.gov reaches that page, and the About pages say so")
        report.ok("quickexit")
    tab.close()

    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", pattern)
    tab.goto(home)
    tab.js("location.href = 'get-help/'")
    tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
    follow_quick_exit(tab)
    index, entries = history_entries(tab)
    print(f"  Quick exit after visiting two pages: history is {entries}, at {index}")
    if help_page in entries:
        report.fail("quickexit", "get-help/index.html", "Quick exit left the current page in history")
    if home not in entries:
        report.fail("quickexit", "index.html", "expected the earlier page to stay in history; the site's wording needs another look")
    else:
        report.note("quickexit", "(limit)", "the page before stays in history, so Back from weather.gov reaches the earlier Tidelight page")
        report.ok("quickexit")
    tab.close()

    # Without JavaScript it is a plain link. It still leaves, but the page stays in history.
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", pattern)
    tab.send("Emulation.setScriptExecutionDisabled", {"value": True})
    tab.goto(help_page)
    tab.send("Emulation.setScriptExecutionDisabled", {"value": False})
    # With scripts off, the page's guard against call and text links can't run, so this click is only
    # made if Quick exit is what lies on top at that point.
    box = tab.js("""(function () { var e = document.querySelector('.quick-exit'), r = e.getBoundingClientRect();
        var x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
        return {x: x, y: y, onTop: !!(hit && hit.closest('.quick-exit') === e)}; })()""")
    if not box["onTop"]:
        raise RuntimeError("refusing to click: Quick exit is not on top at its own middle, and a crisis link may be")
    tab.send("Emulation.setScriptExecutionDisabled", {"value": True})
    tab.click_at(box["x"], box["y"])
    event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
    tab.send("Fetch.fulfillRequest", {
        "requestId": event["params"]["requestId"], "responseCode": 200,
        "responseHeaders": [{"name": "Content-Type", "value": "text/html"}],
        "body": base64.b64encode(b"<!doctype html><title>Stand-in</title>").decode(),
    })
    tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
    _, entries = history_entries(tab)
    tab.send("Emulation.setScriptExecutionDisabled", {"value": False})
    if help_page in entries:
        report.note("quickexit", "(limit)", "without JavaScript, Quick exit is a plain link and the page stays in history")
        report.ok("quickexit")
    else:
        report.fail("quickexit", "get-help/index.html", "expected the page to stay in history without JavaScript; the site's wording needs another look")
    tab.close()

    # With no connection, weather.gov can't load. The tab still leaves Tidelight for the browser's error page.
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", pattern)
    tab.goto(help_page)
    guard_click(tab, ".quick-exit")
    event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
    tab.send("Fetch.failRequest", {"requestId": event["params"]["requestId"], "errorReason": "InternetDisconnected"})
    tab.browser.pump(0.5)
    index, entries = history_entries(tab)
    shown = tab.js("location.href")
    if help_page in entries[index:index + 1] and shown == help_page:
        report.note("quickexit", "(limit)", "with no connection, the Tidelight page stays on screen")
    else:
        report.note("quickexit", "(limit)", f"with no connection, the tab shows the browser's error page ({shown[:40]})")
    print(f"  Quick exit with no connection: history is {entries}, at {index}; the tab shows {shown}")
    report.ok("quickexit")
    tab.close()
    quick_exit_keyboard(browser, site, pages, report)
    quick_exit_in_frame(browser, site, report)
    check_in_after_leaving(browser, site, pages, report)


# Fills every place to type or choose on the Daily check-in, with made-up words, and uses its buttons, so
# that each kind of thing it can hold is on the page: answers, a result, kept reflections, a list item,
# a saved journal entry, and one half written.
MADE_UP = "MADE-UP-ENTRY"
FILL_CHECK_IN = """(function (words) {
    function click(selector) { document.querySelector(selector).click(); }
    document.querySelectorAll('.ci-body input[type=radio][value=sad], .ci-body input[type=checkbox]').forEach(function (i) { if (!i.checked) i.click(); });
    document.querySelectorAll('.ci-body textarea').forEach(function (t, n) { t.value = words + ' ' + n; t.dispatchEvent(new Event('input', {bubbles: true})); });
    click('.ci-finish');
    click('#ci-result .ci-keep-idea');
    click('.ci-card .ci-keep-reflection');
    click('.ci-show-idea');
    click('.ci-prompt');
    click('.ci-add-entry');
    click('.ci-add-item[data-ci-list="learned"]');
    click('.ci-prompt');
    document.querySelector('#ci-entry').value = words + ' half written';
    document.querySelector('.ci-body input[name=ci-mood][value=sad]').click();
})(%s)"""
# Everything of a person's still on the check-in, whether or not it is showing.
LEFT_ON_CHECK_IN = """(function (words) {
    var left = [];
    document.querySelectorAll('.ci-body textarea').forEach(function (t) { if (t.value) left.push('typed in ' + (t.id || t.name)); });
    document.querySelectorAll('.ci-body input').forEach(function (i) { if (i.checked) left.push('chosen: ' + i.value); });
    if (document.querySelector('.ci-body').textContent.indexOf(words) !== -1) left.push('an entry in the page');
    if (JSON.stringify(window.TidelightCheckIn.getState()).indexOf(words) !== -1) left.push('an entry in memory');
    var state = window.TidelightCheckIn.getState();
    if (state.checkins.length || state.feeling || state.needs.length || state.explore.length) left.push('a finished check-in or a kept idea in memory');
    if (!document.querySelector('#ci-result').classList.contains('ci-off')) left.push('the result on screen');
    if (document.querySelector('.ci-fill-prompt').textContent || document.querySelector('.ci-fill-feeling').textContent) left.push('the prompt or feeling chosen');
    return left;
})(%s)"""


def go_back(tab, steps=1):
    index, entries = history_entries(tab)
    history = tab.send("Page.getNavigationHistory")["entries"]
    tab.send("Page.navigateToHistoryEntry", {"entryId": history[index - steps]["id"]})
    tab.browser.pump(1.5)


def check_in_after_leaving(browser, site, pages, report):
    """What was typed or chosen on the Daily check-in is gone when someone comes back to it: with Back after
    Quick exit, or after another page. Its tabs add steps to the tab's history, so Back can reach the page."""
    words = json.dumps(MADE_UP)
    for page, other in (("check-in/index.html", "about/index.html"), ("es/registro-diario/index.html", "es/acerca-de/index.html")):
        if page not in pages:
            continue
        came_back = set()
        for how in ("restored from memory", "loaded again"):
            for leave in ("Quick exit", "another page, then Quick exit there"):
                tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
                tab.send("Fetch.enable", {"patterns": [{"urlPattern": "https://www.weather.gov/*"}]})
                # A page with an unload listener is never kept in memory, so Back has to load it again.
                source = "window.addEventListener('pageshow', function (e) { window.cameFrom = e.persisted ? 'restored from memory' : 'loaded again'; });"
                if how == "loaded again":
                    source += "window.addEventListener('unload', function () {});"
                tab.send("Page.addScriptToEvaluateOnNewDocument", {"source": source})
                tab.goto(site.url(page))
                tab.js("document.querySelector('.ci-tabs a[href=\"#ci-journal\"]').click()")
                tab.js(FILL_CHECK_IN % words)
                filled = tab.js(LEFT_ON_CHECK_IN % words)
                if len(filled) < 30:
                    report.fail("quickexit", page, f"the test didn't fill the check-in: {filled}")
                tab.js("document.querySelector('.ci-tabs a[href=\"#ci-journey\"]').click()")
                steps = 1
                if leave != "Quick exit":
                    tab.js(f"location.href = {json.dumps(site.url(other))}")
                    tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
                    tab.browser.pump(0.3)
                follow_quick_exit(tab)
                go_back(tab, steps)
                where, came = tab.js("location.href"), tab.js("window.cameFrom")
                label = f"{leave}, then Back, {came}"
                if not where.startswith(site.url(page)):
                    report.fail("quickexit", page, f"Back didn't reach the check-in, so nothing was tested: {where}", label)
                else:
                    came_back.add(came)
                left = tab.js(LEFT_ON_CHECK_IN % words) if where.startswith(site.url(page)) else []
                print(f"  {page}: {leave}, then Back ({came}): {len(left)} thing(s) left")
                if left:
                    report.fail("quickexit", page, f"what was typed or chosen comes back: {left}", label)
                else:
                    report.ok("quickexit")
                tab.close()
        # In a Home Screen app the page isn't left: it waits, blanked, behind weather.gov, and shows again. So it
        # must be clear as soon as Quick exit is clicked, and leaving must take no longer than before.
        tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
        tab.send("Fetch.enable", {"patterns": [{"urlPattern": "https://www.weather.gov/*"}]})
        tab.goto(site.url(page))
        tab.js(FILL_CHECK_IN % words)
        tab.js("""(function () {
            var begun = 0;
            window.addEventListener('click', function () { begun = performance.now(); }, true);
            window.addEventListener('click', function () {
                console.info('exit-left:' + (%s).length);
                console.info('exit-hidden:' + document.documentElement.hidden);
                console.info('exit-took:' + Math.round(performance.now() - begun));
            });
        })()""" % (LEFT_ON_CHECK_IN % words))
        tab.clear_events()
        guard_click(tab, ".quick-exit")
        event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
        tab.browser.pump(0.5)  # on a busy computer the page's own messages can arrive after the request
        said = [arg.get("value", "") for e in tab.browser.events if e.get("sessionId") == tab.session and e["method"] == "Runtime.consoleAPICalled"
                for arg in e["params"]["args"]]
        tab.send("Fetch.failRequest", {"requestId": event["params"]["requestId"], "errorReason": "Aborted"})
        took = [int(s.split(":")[1]) for s in said if str(s).startswith("exit-took:")]
        print(f"  {page}: Quick exit's own work took {took} ms")
        if "exit-left:0" not in said or "exit-hidden:true" not in said:
            report.fail("quickexit", page, f"the check-in isn't cleared and blank as soon as Quick exit is clicked: {said}")
        elif not took or took[0] > 100:
            report.fail("quickexit", page, f"clearing the check-in slows Quick exit down: {took} ms")
        else:
            report.ok("quickexit")
        tab.close()
        # The browser chooses which way a page comes back, so check that both ways were really tried.
        if came_back != {"restored from memory", "loaded again"}:
            report.fail("quickexit", page, f"coming back to the check-in was only tried one way: {sorted(came_back)}")


ESCAPE = {"key": "Escape", "code": "Escape", "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27}


def press_escape(tab, times=1, gap=0.15):
    """Presses Escape, as a person would, with a short pause between presses."""
    for index in range(times):
        if index:
            tab.browser.pump(gap)
        tab.press("Escape", "Escape", 27)


def hold_escape(tab):
    """Holds Escape down long enough for the key to repeat, then lets go."""
    tab.send("Input.dispatchKeyEvent", dict(ESCAPE, type="rawKeyDown"))
    for _ in range(4):
        tab.browser.pump(0.1)
        tab.send("Input.dispatchKeyEvent", dict(ESCAPE, type="rawKeyDown", autoRepeat=True))
    tab.send("Input.dispatchKeyEvent", dict(ESCAPE, type="keyUp"))


def left_within(tab, seconds, whole_window=True):
    """If the tab asks for weather.gov within that time, answers with a stand-in page and returns the
    request's event. Otherwise None, and the tab is still on the page. whole_window=False doesn't wait
    for the window to load, since only a frame may change."""
    try:
        event = tab.browser.wait_for("Fetch.requestPaused", tab.session, seconds)
    except TimeoutError:
        return None
    # A second press may ask again and cancel the first request, so answer the newest one.
    tab.browser.pump(0.3)
    while True:
        try:
            event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 0)
        except TimeoutError:
            break
    tab.send("Fetch.fulfillRequest", {
        "requestId": event["params"]["requestId"], "responseCode": 200,
        "responseHeaders": [{"name": "Content-Type", "value": "text/html"}],
        "body": base64.b64encode(b"<!doctype html><title>Stand-in for weather.gov</title>").decode(),
    })
    if whole_window and event["params"].get("resourceType") == "Document":
        tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
    else:
        tab.browser.pump(1.0)
    return event


def quick_exit_keyboard(browser, site, pages, report):
    """Escape pressed twice within about a second leaves as the Quick exit button does: the page goes
    blank and is replaced in the tab's history. One Escape, two far apart, a held key, another key in
    between, an Escape that closes the open menu, and Escape in a text field don't leave."""
    pattern = {"patterns": [{"urlPattern": WEATHER + "*"}]}
    # Every page, at a desktop size, where a keyboard is most likely. The page reports for itself
    # whether it went blank, since Chrome holds back questions while it navigates to another site.
    for page in pages:
        tab = new_tab(browser, 1280, 800, False, allow=[WEATHER])
        tab.send("Fetch.enable", pattern)
        tab.goto(site.url(page))
        tab.js("""window.addEventListener('keydown', function () {
            console.info('esc-check:' + getComputedStyle(document.documentElement).display);
        })""")
        count_before = len(tab.send("Page.getNavigationHistory")["entries"])
        tab.clear_events()
        press_escape(tab, 2)
        event = left_within(tab, 3)
        said = [arg.get("value", "") for e in tab.browser.events if e.get("sessionId") == tab.session
                and e["method"] == "Runtime.consoleAPICalled" for arg in e["params"]["args"]]
        _, entries = history_entries(tab)
        if not event or not event["params"]["request"]["url"].startswith(WEATHER):
            report.fail("quickexit", page, "pressing Escape twice did not leave for weather.gov")
        elif len(entries) != count_before or any(e.startswith(site.url(page)) for e in entries):
            report.fail("quickexit", page, f"after Escape twice, the page stayed in the tab's history: {entries}")
        elif "esc-check:none" not in said:
            report.fail("quickexit", page, f"after Escape twice, the page stays on screen while weather.gov loads: {said}")
        else:
            report.ok("quickexit")
        tab.close()

    help_page = site.url("get-help/index.html")

    def stays(page, label, act, size=(1280, 800, False)):
        tab = new_tab(browser, *size, allow=[WEATHER])
        tab.send("Fetch.enable", pattern)
        tab.goto(site.url(page))
        ready = act(tab)
        if ready is False:
            report.fail("quickexit", page, f"could not set up the check: {label}")
        elif left_within(tab, 1.6):
            report.fail("quickexit", page, f"Quick exit left the site after {label}")
        else:
            report.ok("quickexit")
        tab.close()

    stays("get-help/index.html", "one Escape", lambda tab: press_escape(tab, 1))
    stays("get-help/index.html", "two Escapes 1.4 seconds apart", lambda tab: press_escape(tab, 2, gap=1.4))
    stays("get-help/index.html", "Escape held down", hold_escape)

    def other_key_between(tab):
        press_escape(tab, 1)
        tab.press("a", "KeyA", 65)
        press_escape(tab, 1)
    stays("get-help/index.html", "Escape, another key, then Escape", other_key_between)

    # With the phone menu open, the first Escape closes the menu and doesn't count.
    def menu_then_escape(tab):
        if not guard_click(tab, ".menu-button"):
            return False
        press_escape(tab, 1)
        if tab.js("document.querySelector('.menu-button').getAttribute('aria-expanded')") != "false":
            return False
        tab.browser.pump(0.15)
        press_escape(tab, 1)
    stays("get-help/index.html", "one Escape to close the menu and one more, while the menu was open", menu_then_escape,
          size=(390, 844, True))
    # And after that, two more Escapes leave.
    tab = new_tab(browser, 390, 844, True, allow=[WEATHER])
    tab.send("Fetch.enable", pattern)
    tab.goto(help_page)
    guard_click(tab, ".menu-button")
    press_escape(tab, 1)
    tab.browser.pump(0.15)
    press_escape(tab, 2)
    if not left_within(tab, 3):
        report.fail("quickexit", "get-help/index.html", "after Escape closed the menu, pressing Escape twice did not leave")
    else:
        report.ok("quickexit")
    tab.close()

    # Nothing happens while a text field on the Daily check-in has focus, in either language.
    for page in ("check-in/index.html", "es/registro-diario/index.html"):
        def in_text_field(tab):
            # The first question is a choice. Skipping it shows the next one, a text box.
            focused = tab.js("""(function () {
                var skip = document.querySelector('#ci-step-feeling .ci-skip');
                if (skip) skip.click();
                var box = Array.prototype.find.call(document.querySelectorAll('textarea'), function (t) {
                    return t.getBoundingClientRect().height > 0; });
                if (!box) return false;
                box.focus();
                return document.activeElement === box;
            })()""")
            if not focused:
                return False
            press_escape(tab, 2)
        stays(page, "Escape twice while a text field had focus", in_text_field)

    # Inside another site's frame. Escape, unlike a click, doesn't let a frame change the whole window
    # in Chrome, so Quick exit may change only the frame. The About pages say so; this records which.
    framer = Framer(help_page)
    try:
        tab = new_tab(browser, 1100, 800, False, allow=[WEATHER])
        tab.send("Fetch.enable", pattern)
        tab.goto(framer.base + "/")
        tab.browser.pump(0.8)
        root = tab.send("DOM.getDocument", {"depth": -1, "pierce": True})["root"]
        found = []

        def walk(node):
            attrs = node.get("attributes", [])
            if node.get("nodeName") == "MAIN" and dict(zip(attrs[::2], attrs[1::2])).get("id") == "main":
                found.append(node["nodeId"])
            for key in ("children", "contentDocument"):
                kids = node.get(key) or []
                for kid in [kids] if isinstance(kids, dict) else kids:
                    walk(kid)
        walk(root)
        if not found:
            report.fail("quickexit", "get-help/index.html", "inside another site's frame, the page's main part can't be found")
        else:
            tab.send("DOM.focus", {"nodeId": found[0]})
            main_frame = tab.send("Page.getFrameTree")["frameTree"]["frame"]["id"]
            press_escape(tab, 2)
            event = left_within(tab, 3, whole_window=False)
            if not event:
                report.fail("quickexit", "get-help/index.html", "inside another site's frame, pressing Escape twice did not leave")
            else:
                whole = event["params"].get("frameId") == main_frame
                print(f"  Escape twice inside another site's frame: {'the whole window' if whole else 'only the frame'} left")
                report.note("quickexit", "(limit)", "inside another site's frame, Escape twice leaves "
                            + ("the whole window" if whole else "only the frame, and the About pages say it may"))
                report.ok("quickexit")
        tab.close()
    finally:
        framer.stop()


class Framer:
    """Another site, at another local address, whose page shows a Tidelight page in a frame, as any site
    can, since a policy in a page can't forbid it and GitHub Pages sends no header that does."""

    def __init__(self, inner):
        class Handler(http.server.BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, format, *args):
                pass

            def do_GET(self):
                sandbox = ' sandbox="allow-scripts allow-same-origin"' if self.path.startswith("/sandboxed") else ""
                body = (f'<!doctype html><title>Another site</title><h1>Another site</h1>'
                        f'<iframe src="{inner}" width="1000" height="700"{sandbox}></iframe>').encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        self.server = Server(("127.0.0.1", 0), Handler)
        self.base = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def stop(self):
        self.server.close_everything()


def node_where(tab, wanted):
    """The middle of an element inside any frame, on the screen, and whether it is what lies there.
    Read through DevTools, because the outer page can't read another site's frame."""
    root = tab.send("DOM.getDocument", {"depth": -1, "pierce": True})["root"]
    found = []

    def walk(node, inside):
        attrs = node.get("attributes", [])
        here = inside or (node.get("nodeName") == "A" and wanted in dict(zip(attrs[::2], attrs[1::2])).get("class", "").split())
        if here:
            found.append(node)
        for key in ("children", "contentDocument", "shadowRoots"):
            kids = node.get(key) or []
            for kid in [kids] if isinstance(kids, dict) else kids:
                walk(kid, here)
    walk(root, False)
    if not found:
        return None
    quad = tab.send("DOM.getBoxModel", {"nodeId": found[0]["nodeId"]})["model"]["border"]
    x, y = (quad[0] + quad[4]) / 2, (quad[1] + quad[5]) / 2
    hit = tab.send("DOM.getNodeForLocation", {"x": int(x), "y": int(y), "includeUserAgentShadowDOM": False})
    return x, y, hit.get("backendNodeId") in {node.get("backendNodeId") for node in found}


def quick_exit_in_frame(browser, site, report):
    """If another site shows Tidelight in a frame, Quick exit leaves the whole window, so that site isn't
    left on screen. A sandboxed frame may not do that, and then Quick exit leaves the frame."""
    framer = Framer(site.url("get-help/index.html"))
    try:
        for kind, path in (("a frame", "/"), ("a sandboxed frame", "/sandboxed")):
            tab = new_tab(browser, 1100, 800, False, allow=[WEATHER])
            tab.send("Fetch.enable", {"patterns": [{"urlPattern": WEATHER + "*"}]})
            tab.goto(framer.base + path)
            tab.browser.pump(0.8)
            where = node_where(tab, "quick-exit")
            if not where or not where[2]:
                report.fail("quickexit", "get-help/index.html", f"inside {kind}, Quick exit is not on screen or is covered: {where}")
                tab.close()
                continue
            main_frame = tab.send("Page.getFrameTree")["frameTree"]["frame"]["id"]
            tab.click_at(where[0], where[1])
            event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
            whole_window = event["params"].get("frameId") == main_frame
            tab.send("Fetch.fulfillRequest", {
                "requestId": event["params"]["requestId"], "responseCode": 200,
                "responseHeaders": [{"name": "Content-Type", "value": "text/html"}],
                "body": base64.b64encode(b"<!doctype html><title>Stand-in for weather.gov</title>").decode(),
            })
            tab.browser.pump(1.0)
            top = tab.js("location.href")
            _, entries = history_entries(tab)
            frames = [child["frame"].get("url", "") for child in tab.send("Page.getFrameTree")["frameTree"].get("childFrames", [])]
            print(f"  Quick exit inside {kind}: the window shows {top}, frames {frames}, history {entries}")
            if path == "/":
                if not whole_window or not top.startswith(WEATHER) or any(e.startswith(framer.base) for e in entries):
                    report.fail("quickexit", "get-help/index.html", f"inside another site's frame, Quick exit left that site on screen or in history: {top}, {entries}")
                else:
                    report.ok("quickexit")
            elif whole_window or top.startswith(WEATHER) or any(site.base in url for url in frames):
                report.fail("quickexit", "get-help/index.html", f"inside a sandboxed frame, Quick exit didn't leave the frame: {top}, {frames}")
            else:
                report.note("quickexit", "(limit)", "inside a sandboxed frame that may not change the whole window, Quick exit leaves only the frame")
                report.ok("quickexit")
            tab.close()
    finally:
        framer.stop()


def test_reducedmotion(browser, site, pages, report):
    tab = new_tab(browser, 390, 844, True)
    for page in pages:
        tab.media(reduced=True)
        tab.goto(site.url(page))
        state = tab.js("""({scroll: getComputedStyle(document.documentElement).scrollBehavior,
            animations: document.getAnimations().length,
            moving: Array.prototype.filter.call(document.querySelectorAll('*'), function (el) {
                var s = getComputedStyle(el);
                return s.animationName !== 'none' || parseFloat(s.transitionDuration) > 0;
            }).length})""")
        if state["scroll"] != "auto" or state["animations"] or state["moving"]:
            report.fail("reducedmotion", page, f"something still moves with reduced motion on: {state}")
        else:
            report.ok("reducedmotion")
        tab.media(reduced=False)
        tab.goto(site.url(page))
        if tab.js("getComputedStyle(document.documentElement).scrollBehavior") != "smooth":
            report.note("reducedmotion", page, "smooth scrolling is off even without the setting")
    tab.close()


def test_welcome(browser, site, pages, report):
    """The homepage shows at once. It used to open under a welcome screen that covered Quick exit for almost two
    seconds; a founder chose to remove it on December 24, 2026. From the first moment of a new visit, Quick exit
    and Call 988 are on screen with nothing over them."""
    watch = """(function () {
        window.covered = [];
        window.looks = 0;
        var look = function () {
            var exit = document.querySelector('.quick-exit'), call = document.querySelector('.strip-988 a');
            if (!exit || !call) return;
            window.looks += 1;
            [exit, call].forEach(function (e) {
                var r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                if (!hit || (hit !== e && !e.contains(hit))) window.covered.push(e.textContent.trim() + ' at ' + Math.round(performance.now()) + ' ms, by ' + (hit ? hit.className || hit.tagName : 'nothing'));
            });
        };
        document.addEventListener('DOMContentLoaded', look);
        var timer = setInterval(look, 50);
        setTimeout(function () { clearInterval(timer); }, 1500);
    })();"""
    for page in [p for p in pages if p in ("index.html", "es/index.html")]:
        for percent in (100, 200):
            tab = new_tab(browser, 390, 844, True)
            tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16 * percent // 100, "fixed": 13 * percent // 100}})
            tab.send("Page.addScriptToEvaluateOnNewDocument", {"source": watch})
            tab.goto(site.url(page))
            tab.browser.pump(1.6)
            looks, covered = tab.js("[window.looks, window.covered]")
            if looks < 5 or covered:
                report.fail("welcome", page, f"Quick exit or Call 988 is covered as the page opens: {covered[:3]}, {looks} looks", f"text at {percent}%")
            else:
                report.ok("welcome")
            tab.close()


CORNER_JS = """(function () {
    var strip = document.querySelector('.crisis-bar'), call = document.querySelector('.call-float'), exit = document.querySelector('.quick-exit');
    var out = {problems: [], most: 0, steps: 0};
    // The part of the page a person sees. A page wider than the screen makes innerWidth and innerHeight larger than it.
    var seenWidth = visualViewport.width, seenHeight = visualViewport.height;
    var links = Array.prototype.slice.call(document.querySelectorAll('a[href^="tel:"], a[href^="sms:"]')).filter(function (a) { return a !== call; });
    // Whole on screen, with nothing on top of any line of its words. A link can wrap, so each line counts.
    function whole(e) {
        var rects = Array.prototype.slice.call(e.getClientRects());
        return rects.length > 0 && rects.every(function (r) {
            var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= seenHeight + 0.5 && r.right <= seenWidth + 0.5 && !!hit && (hit === e || e.contains(hit));
        });
    }
    function meet(a, b, gap) { return a.right + gap > b.left && b.right + gap > a.left && a.bottom + gap > b.top && b.bottom + gap > a.top; }
    // With very large text the strip's links can leave no gap as tall as the button for a few pixels of scrolling. Then
    // the button may lie on part of a link, if the link's middle stays clear to tap.
    function noRoom(c, r) {
        var mid = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), from = 0, room = 0;
        links.concat(exit).map(function (a) { return a.getBoundingClientRect(); })
            .filter(function (b) { return b.right > c.left && b.left < c.right && b.bottom > 0 && b.top < seenHeight; })
            .sort(function (a, b) { return a.top - b.top; })
            .forEach(function (b) { room = Math.max(room, b.top - from); from = Math.max(from, b.bottom); });
        return Math.max(room, seenHeight - from) < c.height && mid !== call;
    }
    function note(words) { if (out.problems.indexOf(words) < 0) out.problems.push(words); }
    function look() {
        out.steps += 1;
        var c = call.getBoundingClientRect(), q = exit.getBoundingClientRect(), shown = c.width > 0;
        var inStrip = whole(strip.querySelector('.strip-988 a')), leaving = strip.getBoundingClientRect().bottom > 0;
        if (!inStrip && !shown) { note(leaving ? 'is missing while the strip is part-way off the screen' : 'is missing'); return; }
        if (inStrip && shown && %(js)s) note("shows while the strip's own Call 988 is on screen");
        if (!shown) return;
        if (!leaving) out.most = Math.max(out.most, Math.round(100 * (c.width * c.height + q.width * q.height) / (seenWidth * seenHeight)));
        if (c.left < 0 || c.top < 0 || c.right > seenWidth || c.bottom > seenHeight) note('runs off the screen');
        if (c.width < 44 || c.height < 44) note('is under 44 by 44');
        if (!whole(call)) note('is covered');
        if (call.scrollWidth > call.clientWidth + 1 || call.scrollHeight > call.clientHeight + 1) note('cuts off its words');
        var words = document.createRange(); words.selectNodeContents(call);
        Array.prototype.forEach.call(words.getClientRects(), function (r) { if (r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom) note('lets its words spill out'); });
        // While the strip leaves a tiny screen there can be no room for the gap. Even then they never overlap.
        if (meet(c, q, leaving && %(js)s ? -0.6 : 7)) note('is too close to Quick exit');
        // Quick exit's words, not its border: at 200px wide with 310%% text in a wide font, the Spanish border is wider.
        var exitWords = document.createRange(); exitWords.selectNodeContents(exit); var ew = exitWords.getBoundingClientRect();
        if (!leaving && (ew.left < 0 || ew.right > seenWidth || q.top < 0 || q.bottom > seenHeight)) note("shows, but Quick exit's words are not whole on screen");
        // While the strip leaves the screen, the button covers no other way to call or text. Later, a link in the
        // page can pass under it, as under Quick exit, and scrolling moves it clear.
        if (leaving && %(js)s) links.forEach(function (a) {
            Array.prototype.forEach.call(a.getClientRects(), function (r) { if (meet(c, r, -0.6) && !noRoom(c, r)) note('covers "' + a.textContent.trim() + '" while the strip leaves the screen'); });
        });
    }
    function go(y) { window.scrollTo({top: y, behavior: 'instant'}); window.dispatchEvent(new Event('scroll')); look(); }
    // No crisis number or word in the strip's links is split over two lines, such as "91" above "1".
    document.querySelectorAll('.crisis-bar p a').forEach(function (a) {
        var walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), node, find = /[^\\s]+/g, hit;
        while ((node = walk.nextNode())) while ((hit = find.exec(node.data))) {
            var word = document.createRange(); word.setStart(node, hit.index); word.setEnd(node, hit.index + hit[0].length);
            var parts = word.getClientRects();
            if (parts.length > 1 && parts[parts.length - 1].top > parts[0].top + parts[0].height / 2) out.problems.push('is fine, but the strip splits the word "' + hit[0] + '" in "' + a.textContent.trim() + '" over two lines');
        }
    });
    // Every few pixels from the top until the strip has gone, then the middle and the end of the page.
    var end = strip.getBoundingClientRect().bottom + window.scrollY + 12, page = document.documentElement.scrollHeight;
    var pinned = getComputedStyle(strip).position === 'sticky';
    for (var y = 0; y <= (pinned ? 0 : end); y += 4) go(y);
    go(page / 2); go(page);
    return out;
})()"""
CORNER_PAGES = ("index.html", "es/index.html", "get-help/index.html", "es/obtener-ayuda/index.html", "right-now/index.html", "es/ahora-mismo/index.html")
CORNER_SIZES = ((200, 400), (250, 500), (256, 550), (280, 653), (320, 256), (320, 568), (360, 640), (375, 667), (390, 664), (390, 844), (430, 932),
                (568, 320), (667, 375), (750, 292), (844, 390), (932, 430))
# Letters are wider or narrower on each phone and computer, which moves every line. So the narrowest screens are tried in
# three widths of font too, where the computer has them: its own, then narrower and wider ones.
CORNER_FONTS = ("", "Liberation Sans, Arial, sans-serif", "DejaVu Sans, Verdana, sans-serif")


def test_corner(browser, site, pages, report):
    """On every screen under 960px wide, at every point of the scroll, one Call 988 is whole on screen: the crisis
    strip's own, or the button in the corner. The button is big enough, keeps its words inside, stays clear of
    Quick exit, and covers no crisis link while the strip leaves. Tried again with JavaScript off."""
    most = steps = 0
    for page in [p for p in pages if p in CORNER_PAGES]:
        tab = new_tab(browser, 390, 844, True)
        for scripts in (True, False):
            tab.send("Emulation.setScriptExecutionDisabled", {"value": not scripts})
            for percent in (100, 150, 200, 310):
                tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16 * percent // 100, "fixed": 13 * percent // 100}})
                for (width, height), font in [(size, font) for size in CORNER_SIZES for font in CORNER_FONTS if not font or size[0] <= 320]:
                    if font:  # The same page again, back at the top, in another font.
                        tab.js(f"window.scrollTo({{top: 0, behavior: 'instant'}}); document.documentElement.style.setProperty('--sans', '{font}'); "
                               "document.body.offsetHeight; window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('scroll'))")
                    else:
                        tab.resize(width, height, True)
                        tab.goto(site.url(page))
                    seen = tab.js(CORNER_JS % {"js": "true" if scripts else "false"})
                    most, steps = max(most, seen["most"]), steps + seen["steps"]
                    for problem in seen["problems"]:
                        report.fail("corner", page, f"the corner's Call 988 {problem}", f"{width}x{height}, text at {percent}%" + (f", {font.split(',')[0]}" if font else "") + ("" if scripts else ", JavaScript off"))
                    if not seen["problems"]:
                        report.ok("corner")
        tab.send("Emulation.setScriptExecutionDisabled", {"value": False})
        tab.send("Page.setFontSizes", {"fontSizes": {"standard": 16, "fixed": 13}})
        tab.close()
    print(f"  Looked at {steps} points of the scroll. With the strip gone, Call 988 and Quick exit together take at most {most}% of the screen.")


def test_nojs(browser, site, pages, report):
    tab = new_tab(browser, 390, 844, True)
    tab.send("Emulation.setScriptExecutionDisabled", {"value": True})
    for page in pages:
        tab.goto(site.url(page))
        tab.browser.pump(0.02)
        # With scripts off, read the page from Python's side through the DOM domain.
        root = tab.send("DOM.getDocument", {"depth": -1})["root"]
        html_text = tab.send("DOM.getOuterHTML", {"nodeId": root["nodeId"]})["outerHTML"]
        for needle in ('href="tel:988"', 'href="sms:988"', 'href="tel:911"', 'class="quick-exit"'):
            if needle not in html_text:
                report.fail("nojs", page, f"missing without JavaScript: {needle}")
        # Is the navigation on screen with no menu button?
        script_state = tab.send("Runtime.evaluate", {
            "expression": """({hasJsClass: document.documentElement.classList.contains('js'),
                navShown: getComputedStyle(document.getElementById('site-nav')).display !== 'none',
                buttonShown: getComputedStyle(document.querySelector('.menu-button')).display !== 'none',
                printShown: !!document.querySelector('.print-button:not([hidden])'),
                dvLine: Array.prototype.some.call(document.querySelectorAll('#support-dv a'), function (a) { return a.offsetHeight > 0 && getComputedStyle(a).visibility === 'visible'; }),
                hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1})""",
            "returnByValue": True,
        })
        value = script_state["result"].get("value")
        if value:
            if value["hasJsClass"] or not value["navShown"] or value["buttonShown"] or value["printShown"] or value["hscroll"]:
                report.fail("nojs", page, f"layout without JavaScript is wrong: {value}")
            if not value["dvLine"]:
                report.fail("nojs", page, "the partner violence line and its link aren't on the page to see")
        report.ok("nojs")
    tab.send("Emulation.setScriptExecutionDisabled", {"value": False})
    tab.close()


def count_pdf_pages(path):
    data = pathlib.Path(path).read_bytes()
    return len(re.findall(rb"/Type\s*/Page[^s]", data))


def test_print(browser, site, pages, report, screens=None):
    tab = new_tab(browser, 1280, 800, False)
    workdir = pathlib.Path(tempfile.mkdtemp(prefix="tidelight-print-"))
    for page in pages:
        if page == "404.html":
            continue
        tab.media(media="print")
        tab.goto(site.url(page))
        state = tab.js("""({main: document.querySelector('main').getBoundingClientRect().height > 0 ? document.body.innerText.trim().length : 0,
            onScreen: 0,
            has988: /988/.test(document.body.innerText),
            hasExit: !!(document.querySelector('.quick-exit') && getComputedStyle(document.querySelector('.quick-exit')).display !== 'none'),
            isCard: !!document.querySelector('.pc-cards'),
            // The safety plan page prints only its blank plan, which must carry 988 and 911 itself.
            isPlan: !!document.querySelector('.sp-sheet'),
            planText: document.querySelector('.sp-sheet') ? document.querySelector('.sp-sheet').innerText : '',
            // Chrome splits a grid or flex box badly across printed pages: on November 10, 2026 the
            // plan's closing note printed on top of step 6's lines. The layout on screen can't show
            // page splits, so this checks the cause: on paper the plan and its steps must be blocks.
            planLayout: Array.prototype.filter.call(document.querySelectorAll('.sp-sheet, .sp-steps'), function (e) {
                return /grid|flex/.test(getComputedStyle(e).display); }).map(function (e) {
                return e.className + ' is ' + getComputedStyle(e).display; })})""")
        if state["main"] < 200:
            report.fail("print", page, f"prints almost nothing ({state['main']} characters)")
        if not state["has988"]:
            report.fail("print", page, "the printed page does not show 988")
        if state["hasExit"]:
            report.fail("print", page, "Quick exit would print")
        if state["isCard"]:
            cut = tab.js("""Array.prototype.filter.call(document.querySelectorAll('.pc-card'), function (c) {
                return c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1; }).length""")
            if cut:
                report.fail("print", page, f"text is cut off on {cut} printed wallet cards")
        # A phone or computer in dark mode still prints dark text on white.
        tab.media(dark=True, media="print")
        tab.browser.pump(0.02)
        for item in tab.js(AUDIT_JS)["contrast"]:
            report.fail("print", page, f"low contrast in print from dark mode: {item}")
        tab.media()
        tab.goto(site.url(page))
        folds = tab.js("""(function () {
            window.__printEvents = [];
            window.addEventListener('beforeprint', function () {
                window.__printEvents.push(document.querySelectorAll('details:not([open])').length);
            });
            window.addEventListener('afterprint', function () { window.__printEvents.push('after'); });
            return document.querySelectorAll('details:not([open])').length;
        })()""")
        path = workdir / (page.replace("/", "_") + ".pdf")
        tab.pdf(path)
        tab.browser.pump(0.1)
        events = tab.js("window.__printEvents")
        if folds and (not events or events[0] != 0):
            report.fail("print", page, f"folded sections were not opened for printing: {events}")
        if folds and tab.js("document.querySelectorAll('details:not([open])').length") != folds:
            report.fail("print", page, "folded sections did not go back to closed after printing")
        pages_printed = count_pdf_pages(path)
        if pages_printed < 1:
            report.fail("print", page, "the PDF has no pages")
        if state["isCard"] and pages_printed != 2:
            report.fail("print", page, f"the wallet card page should print on 2 pages, got {pages_printed}")
        if state["isPlan"]:
            if not 1 <= pages_printed <= 2:
                report.fail("print", page, f"the blank safety plan should print on 1 or 2 pages, got {pages_printed}")
            if not ("988" in state["planText"] and "911" in state["planText"]):
                report.fail("print", page, "the printed safety plan does not show both 988 and 911")
            for item in state["planLayout"]:
                report.fail("print", page, f"the blank safety plan prints as grid or flex, which Chrome splits badly across pages: {item}")
        report.ok("print")
        if screens:
            shutil.copy(path, pathlib.Path(screens) / path.name)
    shutil.rmtree(workdir, ignore_errors=True)
    tab.close()


# ---------------------------------------------------------------- contact cards


def test_contact(browser, site, pages, report):
    numbers = allowed_numbers()
    cards = set()
    destinations = {}
    for page in pages:
        _, body, _, _ = fetch(site.url(page))
        parser = LinkParser()
        parser.feed(body.decode("utf-8"))
        # Call and text links are read, never followed. A browser reads TEL: as tel:, so this does too.
        for link in parser.links:
            if scheme_of(link) in PHONE_SCHEMES | OTHER_PHONE_SCHEMES:
                destinations[link] = destinations.get(link, 0) + 1
                if phone_digits(link.split("?")[0]) in numbers:
                    report.ok("contact")
                else:
                    report.fail("contact", page, f"{link} is not a number recorded in notes/SAFETY.md")
        for link in parser.links:
            if link.split("?")[0].endswith(".vcf"):
                cards.add(urllib.parse.urljoin(site.url(page), link))
    print("  Call and text links, read and never followed: " + ", ".join(f"{k} ({v})" for k, v in sorted(destinations.items())))
    if not cards:
        report.fail("contact", "(site)", "no page links to a contact card")
    for card in sorted(cards):
        status, body, kind, _ = fetch(card)
        name = card.rsplit("/", 1)[-1]
        if status != 200:
            report.fail("contact", name, f"answered {status}")
            continue
        if "vcard" not in kind:
            report.fail("contact", name, f"content type is {kind}")
        text = body.decode("utf-8")
        if "\r\n" not in text or re.search(r"(?<!\r)\n", text):
            report.fail("contact", name, "vCard lines must end in CRLF")
        lines = text.split("\r\n")
        if lines[0] != "BEGIN:VCARD" or "END:VCARD" not in lines or "VERSION:3.0" not in lines:
            report.fail("contact", name, "not a valid vCard 3.0")
        fields = dict(line.split(":", 1) for line in lines if ":" in line)
        phones = [v for k, v in fields.items() if k.startswith("TEL")]
        if not phones:
            report.fail("contact", name, "has no phone number")
        for phone in phones:
            if phone_digits(phone) not in numbers:
                report.fail("contact", name, f"{phone} is not recorded in notes/SAFETY.md")
        if not fields.get("FN"):
            report.fail("contact", name, "has no name")
        report.ok("contact")


def test_a11ytree(browser, site, pages, report):
    """Reads what a screen reader would be given. It is not a screen reader test."""
    tab = new_tab(browser, 390, 844, True)
    tab.send("Accessibility.enable")
    for page in pages:
        tab.goto(site.url(page))
        tab.js(OPEN_ALL)
        nodes = tab.send("Accessibility.getFullAXTree")["nodes"]
        names = {}
        roles = {}
        for node in nodes:
            if node.get("ignored"):
                continue
            role = node.get("role", {}).get("value", "")
            name = node.get("name", {}).get("value", "")
            roles[role] = roles.get(role, 0) + 1
            if role in ("link", "button", "DisclosureTriangle", "image", "img") and not str(name).strip():
                report.fail("a11ytree", page, f"{role} has no accessible name")
            names.setdefault(role, []).append(name)
        for required in ("main", "banner", "contentinfo", "navigation", "heading", "link"):
            if not roles.get(required):
                report.fail("a11ytree", page, f"no {required} in the accessibility tree")
        if roles.get("main", 0) != 1:
            report.fail("a11ytree", page, f"{roles.get('main', 0)} main regions")
        report.ok("a11ytree")
    tab.close()


# ---------------------------------------------------------------- axe-core

# axe-core's rules for WCAG 2.0, 2.1 and 2.2 at levels A and AA. axe-core 4.14 tags no rule wcag22a, since
# WCAG 2.2's new level A criteria need a person to judge; the tag is listed so a later release's rules run too.
AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]
AXE_SIZES = [("phone 390x844", 390, 844, True), ("desktop 1440x900", 1440, 900, False)]
# Findings allowed, each with the written reason it isn't a problem: (rule, pages, or () for every page, text in
# the element's selector or markup, text in axe-core's explanation, the states it's allowed in, as the end of the
# place each state is reported, or () for every state, reason). Each one allowed is still printed as a NOTE. Add
# one only with a reason a person could check.
# axe-core says "partially obscured" for the check-in tabs because it counts only the crisis strip's own links as
# covering them, not the strip's solid background. Its "12.6px" is the part of a tab above those links: the tabs'
# top edge is at -10.6 px, off the screen, and the links start at 2 px. Measured with document.elementFromPoint in
# phone-size emulation at 390x844 on November 9 and 10, 2026, none of the tab row shows.
# It's allowed only after a tab is chosen, so the same finding with the page at the top, or after a step, fails.
# Today's suggestions are checked after the last tab, so the row is where that tab left it.
CHECK_IN_TAB_STATES = ("#ci-today", "#ci-rediscover", "#ci-journal", "#ci-journey", "today's suggestions")
AXE_ALLOWED = [
    ("target-size", ("check-in/index.html", "es/registro-diario/index.html"), 'a[href$="#ci-', "partially obscured",
     tuple(", " + state for state in CHECK_IN_TAB_STATES),
     "Choosing any tab, Today included, scrolls its section to just below the pinned crisis strip, so the whole tab "
     "row is behind the strip and none of it shows. To see or change tabs, the visitor scrolls back up about 110 px. "
     "After choosing a step, the row is further up, off the screen. axe-core calls the tabs partially obscured because "
     "it doesn't count the strip's background as covering them. With the page at the top, every tab passes, and the "
     "test fails if one doesn't. Whether the tab row should stay in view is a decision for the founders in the "
     "handoff of November 9."),
    # The fifth tab, Support, links to #support, so the rule above doesn't name it. In signage the tab row wraps,
    # Support starts a second row, and on desktop the pinned header (not the strip) covers the row the same way.
    ("target-size", ("check-in/index.html", "es/registro-diario/index.html"), 'li:nth-child(5) > a[href$="#support"]',
     "partially obscured", tuple(", " + state for state in CHECK_IN_TAB_STATES),
     "The same as the other tabs: choosing a tab scrolls its section to just below what is pinned, here signage's "
     "header on desktop, so the tab row is behind it. With the page at the top, Support passes, and the test fails "
     "if it doesn't."),
]
# Results axe-core can't decide, which a person doesn't need to look at either: (messageKey, start of the element's
# markup, reason). Other undecided contrast is measured on the screen below, and anything else is a NOTE.
AXE_UNDECIDED_FINE = [
    ("nonBmp", '<span aria-hidden="true">',
     "an arrow drawn as a symbol, hidden from screen readers, inside a link whose own words are checked"),
]

AXE_RUN = """(async function (tags, context) {
  var r = await axe.run(context || document, {runOnly: {type: 'tag', values: tags}, resultTypes: ['violations', 'incomplete']});
  function rules(list) {
    return list.map(function (rule) {
      return {id: rule.id, impact: rule.impact, help: rule.help, nodes: rule.nodes.map(function (n) {
        var data = (n.any.concat(n.all, n.none)[0] || {}).data || {};
        return {target: n.target.join(' '), html: n.html.replace(/\\s+/g, ' ').slice(0, 200),
                why: (n.failureSummary || '').replace(/\\s+/g, ' ').slice(0, 300), key: data.messageKey || ''};
      })};
    });
  }
  return {version: axe.version, ran: r.passes.length + r.violations.length + r.incomplete.length + r.inapplicable.length,
          violations: rules(r.violations), incomplete: rules(r.incomplete)};
})(%s, %s)"""


# Text whose contrast axe can't judge, such as text over a gradient, a photo or a drawn shape, is measured on
# the screen instead. All text is made see-through for a moment, the screen behind an element's own text is
# captured, and its color is compared with each pixel there. The lowest 1% are left out, for soft edges.
TEXT_COLORS_JS = """(function (selectors) {
  return selectors.map(function (selector) {
    var el = document.querySelector(selector);
    if (!el) return null;
    var s = getComputedStyle(el);
    var m = s.color.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    var p = m[1].split(/[ ,\\/]+/).map(parseFloat);
    var alpha = p.length > 3 ? p[3] : 1;
    for (var node = el; node && node.nodeType === 1; node = node.parentElement) {
      var ns = getComputedStyle(node);
      alpha *= parseFloat(ns.opacity);
      (ns.filter.match(/opacity\\([^)]*\\)/g) || []).forEach(function (f) {
        var o = f.match(/opacity\\(\\s*([\\d.]+)(%%?)/);
        if (o) alpha *= parseFloat(o[1]) / (o[2] ? 100 : 1);
      });
    }
    var size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight, 10) >= 700;
    return {color: [p[0], p[1], p[2], alpha], need: (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5};
  });
})(%s)"""
HIDE_TEXT_JS = """(function (hide) {
  var props = {'color': 'transparent', '-webkit-text-fill-color': 'transparent', 'text-shadow': 'none', 'text-decoration-color': 'transparent'};
  if (hide) {
    window.__tidelightHidden = Array.prototype.map.call(document.querySelectorAll('body, body *'), function (node) {
      var saved = Object.keys(props).map(function (p) { return [p, node.style.getPropertyValue(p), node.style.getPropertyPriority(p)]; });
      Object.keys(props).forEach(function (p) { node.style.setProperty(p, props[p], 'important'); });
      return [node, saved];
    });
  } else {
    (window.__tidelightHidden || []).forEach(function (item) {
      item[1].forEach(function (s) { item[0].style.setProperty(s[0], s[1], s[2]); });
    });
    window.__tidelightHidden = null;
  }
  return true;
})(%s)"""
TEXT_BOXES_JS = """(function (selector) {
  var el = document.querySelector(selector);
  if (!el) return [];
  el.scrollIntoView({block: 'center', behavior: 'instant'});
  // Nothing that can be seen lies over the text there. A clear layer, such as a link stretched over a card, is fine.
  function clear(s) {
    var m = s.backgroundColor.match(/rgba?\\(([^)]+)\\)/);
    var p = m ? m[1].split(/[ ,\\/]+/).map(parseFloat) : [];
    return p.length > 3 && p[3] === 0 && s.backgroundImage === 'none';
  }
  function open(x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      if (stack[i] === el || el.contains(stack[i])) return true;
      if (!(clear(getComputedStyle(stack[i])) && clear(getComputedStyle(stack[i], '::before')) && clear(getComputedStyle(stack[i], '::after')))) return false;
    }
    return false;
  }
  var boxes = [];
  Array.prototype.forEach.call(el.childNodes, function (text) {
    if (text.nodeType !== 3 || !text.nodeValue.trim()) return;
    var range = document.createRange();
    range.selectNodeContents(text);
    Array.prototype.forEach.call(range.getClientRects(), function (r) {
      if (r.width < 1 || r.height < 1 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return;
      if (!open(r.left + r.width / 2, r.top + r.height / 2)) return;  // under something else, such as the pinned strip
      boxes.push([r.left + scrollX, r.top + scrollY, r.right + scrollX, r.bottom + scrollY]);
    });
  });
  return boxes;
})(%s)"""
MEASURE_JS = """(async function (png, clip, boxes, text) {
  var bytes = Uint8Array.from(atob(png), function (c) { return c.charCodeAt(0); });
  var bitmap = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
  var canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  var context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0);
  var pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  var sx = bitmap.width / clip[2], sy = bitmap.height / clip[3], a = text[3];
  function lum(r, g, b) {
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  // How many pixels of each color lie behind the text.
  var counts = new Map(), total = 0;
  boxes.forEach(function (b) {
    var x0 = Math.max(0, Math.round((b[0] - clip[0]) * sx)), x1 = Math.min(bitmap.width, Math.round((b[2] - clip[0]) * sx));
    var y0 = Math.max(0, Math.round((b[1] - clip[1]) * sy)), y1 = Math.min(bitmap.height, Math.round((b[3] - clip[1]) * sy));
    for (var y = y0; y < y1; y++) {
      for (var x = x0; x < x1; x++) {
        var i = (y * bitmap.width + x) * 4, key = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
        counts.set(key, (counts.get(key) || 0) + 1);
        total++;
      }
    }
  });
  if (!total) return null;
  var ratios = [];
  counts.forEach(function (count, key) {
    var r = key >> 16, g = (key >> 8) & 255, bl = key & 255;
    var back = lum(r, g, bl), fore = lum(text[0] * a + r * (1 - a), text[1] * a + g * (1 - a), text[2] * a + bl * (1 - a));
    ratios.push([(Math.max(back, fore) + 0.05) / (Math.min(back, fore) + 0.05), count]);
  });
  ratios.sort(function (x, y) { return x[0] - y[0]; });
  // The lowest ratio once the worst 1 in 100 pixels are left out.
  var skip = Math.floor(total * 0.01);
  for (var k = 0; k < ratios.length; k++) {
    skip -= ratios[k][1];
    if (skip < 0) return ratios[k][0];
  }
  return ratios[ratios.length - 1][0];
})(%s, %s, %s, %s)"""


def axe_allowance(rule, page, node, where):
    """The written reason a finding is allowed, or None."""
    for allowed_rule, allowed_pages, text, why, states, reason in AXE_ALLOWED:
        if allowed_rule == rule and (not allowed_pages or page in allowed_pages) and text in node["target"] + " " + node["html"] \
                and why in node["why"] and (not states or where.endswith(states)):
            return reason
    return None


def measure_contrast(tab, nodes):
    """For each element axe couldn't judge: (lowest contrast measured behind its text, contrast it needs), or None."""
    selectors = [node["target"] for node in nodes]
    colors = tab.js(TEXT_COLORS_JS % json.dumps(selectors))
    results = []
    tab.js(HIDE_TEXT_JS % "true")
    try:
        for selector, color in zip(selectors, colors):
            boxes = tab.js(TEXT_BOXES_JS % json.dumps(selector)) if color else []
            if not boxes:
                results.append(None)
                continue
            left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
            clip = [left, top, max(b[2] for b in boxes) - left, max(b[3] for b in boxes) - top]
            png = tab.send("Page.captureScreenshot", {"format": "png", "clip": {
                "x": clip[0], "y": clip[1], "width": clip[2], "height": clip[3], "scale": 1}})["data"]
            value = tab.js(MEASURE_JS % (json.dumps(png), json.dumps(clip), json.dumps(boxes), json.dumps(color["color"])))
            results.append(None if value is None else (value, color["need"]))
    finally:
        tab.js(HIDE_TEXT_JS % "false")
        tab.js("window.scrollTo({top: 0, behavior: 'instant'})")
    return results


def check_with_axe(tab, source, page, where, report, context=None):
    """Runs axe-core on the page as it is now and reports what it finds. Returns the number of rules it ran."""
    if not tab.js("typeof window.axe === 'object' && typeof window.axe.run === 'function'"):
        tab.js(source + "\n;true")
    result = tab.js(AXE_RUN % (json.dumps(AXE_TAGS), json.dumps(context)))
    if result["version"] != axe_core.VERSION:
        report.fail("axe", page, f"the page reports axe-core {result['version']}, not the pinned {axe_core.VERSION}", where)
    for rule in result["violations"]:
        for node in rule["nodes"]:
            reason = axe_allowance(rule["id"], page, node, where)
            if reason:
                report.note("axe", page, f"{rule['id']} allowed on {node['target']}: {reason}", where)
            else:
                report.fail("axe", page, f"{rule['id']} ({rule['impact']}): {rule['help']}: {node['target']}: {node['why']}", where)
    undecided = []
    for rule in result["incomplete"]:
        for node in rule["nodes"]:
            if any(node["key"] == key and node["html"].startswith(start) for key, start, _ in AXE_UNDECIDED_FINE):
                report.ok("axe")
            elif rule["id"] == "color-contrast":
                undecided.append(node)
            else:
                report.note("axe", page, f"axe-core couldn't decide {rule['id']} ({rule['help']}) for {node['target']}: a person should look", where)
    for node, measured in zip(undecided, measure_contrast(tab, undecided) if undecided else []):
        if measured is None:
            report.note("axe", page, f"axe-core couldn't judge the contrast of {node['target']} ({node['key']}), "
                        "and it couldn't be measured on screen: a person should look", where)
        elif measured[0] < measured[1]:
            report.fail("axe", page, f"low contrast, measured on screen behind the text (needs {measured[1]}:1): {node['target']}",
                        f"{where}, {measured[0]:.2f}:1")
        else:
            report.ok("axe")
    report.ok("axe")
    return result["ran"]


def test_axe(browser, site, pages, report):
    """axe-core's WCAG 2.2 A and AA rules on every page, at a phone size and a desktop size, in light and dark,
    with every fold open, on phones with the menu open too, and on the Daily check-in at each step and tab.
    axe-core is downloaded once and checked against its recorded hash (tools/axe_core.py). It is injected
    into this test browser only, never served by the site. Like every automated check, it finds only part
    of what a person using a screen reader or a keyboard would."""
    try:
        source = axe_core.source()
    except axe_core.AxeError as error:
        report.fail("axe", "(axe-core)", str(error))
        return
    tab = new_tab(browser)
    ran = set()
    for label, width, height, phone in AXE_SIZES:
        tab.resize(width, height, phone)
        for dark in (False, True):
            tab.media(dark=dark, reduced=True)
            where = f"{label}, {'dark' if dark else 'light'}"
            for page in pages:
                tab.goto(site.url(page))
                tab.js(OPEN_ALL)
                ran.add(check_with_axe(tab, source, page, where, report))
                if phone and tab.js("!!document.querySelector('.menu-button')"):
                    tab.js("document.querySelector('.menu-button').click()")
                    if tab.js("document.querySelector('.menu-button').getAttribute('aria-expanded')") != "true":
                        report.fail("axe", page, "the menu didn't open, so its links weren't checked", where)
                    else:
                        check_with_axe(tab, source, page, where + ", menu open", report, "#site-nav")
                    tab.js("document.querySelector('.menu-button').click()")
                # The Daily check-in shows one tab and one step at a time, so each is checked as a visitor sees it.
                states = tab.js("""Array.prototype.map.call(document.querySelectorAll('.ci-panel[id], .ci-step[id]'),
                    function (el) { return el.id; })""") or []
                for state in states:
                    tab.js(f"location.hash = {json.dumps('#' + state)}; true")
                    tab.browser.pump(0.05)
                    tab.js(OPEN_ALL)
                    check_with_axe(tab, source, page, f"{where}, #{state}", report)
                if states and tab.js("!!document.querySelector('.ci-finish')"):
                    tab.js("document.querySelector('.ci-finish').click(); true")
                    tab.browser.pump(0.05)
                    tab.js(OPEN_ALL)
                    check_with_axe(tab, source, page, f"{where}, today's suggestions", report)
                for problem in page_problems(tab, page, site):
                    report.fail("axe", page, problem, where)
    tab.close()
    print(f"  axe-core {axe_core.VERSION} ran {', '.join(str(n) for n in sorted(ran))} rules on each page (WCAG 2.2 A and AA).")


# ---------------------------------------------------------------- offline


def copy_site(target):
    target = pathlib.Path(target)
    (target / ".github" / "workflows").mkdir(parents=True)
    shutil.copy(ROOT / ".github" / "workflows" / "site.yml", target / ".github" / "workflows" / "site.yml")
    for item in published_items():
        source = ROOT / item
        if source.is_dir():
            shutil.copytree(source, target / item)
        else:
            shutil.copy(source, target / item)


WAIT_FOR_WORKER = """(async function () {
    var timeout = new Promise(function (done) { setTimeout(function () { done(null); }, 15000); });
    var reg = await Promise.race([navigator.serviceWorker.ready, timeout]);
    if (!reg) return {scope: '', controlled: false, names: [], saved: []};
    for (var i = 0; i < 100 && !navigator.serviceWorker.controller; i++) await new Promise(function (r) { setTimeout(r, 50); });
    var names = await caches.keys();
    var saved = [];
    for (var n of names) { (await (await caches.open(n)).keys()).forEach(function (q) { saved.push(q.url); }); }
    return {scope: reg.scope, controlled: !!navigator.serviceWorker.controller, names: names, saved: saved};
})()"""


# The page's own scripts and styles that can't be had right now, asked for the way the page asks.
MISSING_SCRIPTS = """Promise.all(Array.from(document.querySelectorAll('script[src], link[rel="stylesheet"]')).map(function (e) {
    var url = e.src || e.href;
    return fetch(url).then(function (r) { return r.ok ? '' : url; }, function () { return url; });
})).then(function (all) { return all.filter(Boolean); })"""


def test_offline(browser, site_ignored, pages, report):
    workdir = tempfile.mkdtemp(prefix="tidelight-offline-")
    site_root = pathlib.Path(workdir) / "site"
    site_root.mkdir()
    copy_site(site_root)
    site = Site(site_root)
    context = browser.call("Target.createBrowserContext")["browserContextId"]
    # An iPhone's screen has 3 device pixels per CSS pixel, so the larger photo is the one it picks.
    tab = new_tab(browser, 390, 844, True, scale=3, context=context)
    try:
        tab.goto(site.base)
        state = tab.js(WAIT_FOR_WORKER)
        print(f"  Offline: after one visit, {len(set(state['saved']))} files are saved in {state['names']}.")
        if not state["controlled"]:
            report.fail("offline", "(worker)", "the worker did not take control after the first visit")
            site.stop()
            return
        if state["scope"] != site.base:
            report.fail("offline", "(worker)", f"worker scope is {state['scope']}")
        titles = {}
        # The checks further down always use these three pages, whichever pages were asked for.
        for page in set(pages) | {"research/index.html", "get-help/index.html", "es/obtener-ayuda/index.html"}:
            parser = re.search(r"<title>(.*?)</title>", fetch(site.url(page))[1].decode("utf-8"), re.S)
            titles[page] = html.unescape(parser.group(1)) if parser else ""
        outside = [u for u in state["saved"] if not u.startswith(site.base)]
        if outside:
            report.fail("offline", "(worker)", f"saved something from another site: {outside}")

        # Really one visit: the connection goes at once, so nothing else is loaded first. The browser's
        # own 10-minute copies are cleared, as they would have run out by a later day, so only the
        # worker's saved copies can show.
        site.stop()  # The computer's connection to the site is now gone.
        tab.send("Network.clearBrowserCache")
        for page in pages:
            if page == "404.html":
                continue
            status = tab.goto(site.url(page))
            info = tab.js("""({title: document.title, tel: !!document.querySelector('.crisis-bar a[href="tel:988"]'),
                sms: !!document.querySelector('.crisis-bar a[href="sms:988"]'),
                styled: getComputedStyle(document.body).fontFamily.indexOf('Arial') >= 0,
                broken: Array.prototype.filter.call(document.images, function (i) { return i.complete && i.naturalWidth === 0; }).map(function (i) { return i.currentSrc || i.src; })})""")
            if status != 200 or not info["tel"] or not info["sms"] or info["title"] != titles[page]:
                report.fail("offline", page, f"not available offline after one visit: status {status}, {info}")
            elif not info["styled"]:
                report.fail("offline", page, "opens offline without its styles")
            elif info["broken"]:
                report.fail("offline", page, f"image missing offline: {info['broken']}")
            elif tab.js(MISSING_SCRIPTS):
                report.fail("offline", page, f"script missing offline: {tab.js(MISSING_SCRIPTS)}")
            else:
                report.ok("offline")
        # An address that was never saved shows the page-not-found page, with the crisis numbers.
        status = tab.goto(site.base + "never/saved/")
        info = tab.js("""({title: document.title, tel: !!document.querySelector('.crisis-bar a[href="tel:988"]'),
            styled: getComputedStyle(document.body).fontFamily.indexOf('Arial') >= 0})""")
        if not info["tel"] or not info["styled"]:
            report.fail("offline", "(unknown address)", f"offline fallback failed: status {status}, {info}")
        else:
            report.ok("offline")
        # Contact cards are saved too, if the site links to any.
        for page in ("get-help/index.html",):
            cards = [u for u in state["saved"] if u.endswith(".vcf")]
            for card in cards:
                got = tab.js(f"fetch({json.dumps(card)}).then(function (r) {{ return r.ok ? r.text() : ''; }})")
                if "BEGIN:VCARD" not in (got or ""):
                    report.fail("offline", card.rsplit("/", 1)[-1], "the contact card is not available offline")
                else:
                    report.ok("offline")

        # The page says so when the device reports no connection, in its own language.
        site.start()
        for page, word in (("index.html", "offline"), ("es/index.html", "sin conexi")):
            tab.goto(site.url(page))
            if tab.js("!!document.querySelector('.offline-note')"):
                report.fail("offline", page, "the offline notice shows with a connection")
            tab.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
            tab.browser.pump(0.3)
            notice = tab.js("(document.querySelector('main > .offline-note') || {}).textContent || ''")
            if word not in notice.lower():
                report.fail("offline", page, f"no offline notice in the page's language: {notice!r}")
            tab.send("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
            tab.browser.pump(0.3)
            if tab.js("!!document.querySelector('.offline-note')"):
                report.fail("offline", page, "the offline notice stays after the connection returns")
            report.ok("offline")

        # The site comes back with a changed page. Like GitHub Pages, the server lets the browser keep a
        # copy for 10 minutes, so a visitor who loaded the page recently may see the old text until then,
        # as the About pages say. After that, the next visit shows the new text and refreshes the saved copy.
        tab.goto(site.url("get-help/index.html"))
        site.stop()
        target = site_root / "get-help" / "index.html"
        target.write_text(target.read_text(encoding="utf-8").replace("</h1>", " UPDATE-MARKER</h1>", 1), encoding="utf-8")
        site.start()
        tab.goto(site.url("get-help/index.html"))
        if "UPDATE-MARKER" not in tab.js("document.querySelector('h1').textContent"):
            report.note("offline", "(limit)", "a changed page can take up to 10 minutes to show to someone who loaded it recently, and the About pages say so")
        tab.send("Network.clearBrowserCache")  # stands in for the 10 minutes passing
        tab.goto(site.url("get-help/index.html"))
        if "UPDATE-MARKER" not in tab.js("document.querySelector('h1').textContent"):
            report.fail("offline", "(updates)", "a changed page does not show once the browser's 10-minute copy has run out")
        else:
            report.ok("offline")
        tab.browser.pump(0.3)
        site.stop()
        tab.goto(site.url("get-help/index.html"))
        if "UPDATE-MARKER" not in tab.js("document.querySelector('h1').textContent"):
            report.fail("offline", "(updates)", "the saved copy was not refreshed by the online visit")
        else:
            report.ok("offline")
        # Pages visited offline before the update and not since keep the old copy until a visit, or a new VERSION.
        worker = site_root / "sw.js"
        worker.write_text(re.sub(r"tidelight-v\d+", "tidelight-v999", worker.read_text(encoding="utf-8")), encoding="utf-8")
        site.start()
        tab.goto(site.base)
        tab.js("navigator.serviceWorker.getRegistration().then(function (r) { return r.update(); })")
        names = []
        for _ in range(60):
            tab.browser.pump(0.1)
            names = tab.js("caches.keys()")
            if names == ["tidelight-v999"]:
                break
        # The new saved files must hold the new text, not only have the new name.
        saved = tab.js(f"""caches.open('tidelight-v999').then(function (c) {{ return c.match({json.dumps(site.url('get-help/index.html'))}); }})
            .then(function (r) {{ return r ? r.text() : ''; }})""") if names == ["tidelight-v999"] else ""
        if names != ["tidelight-v999"]:
            report.fail("offline", "(updates)", f"a new VERSION did not replace the old saved files: {names}")
        elif "UPDATE-MARKER" not in (saved or ""):
            report.fail("offline", "(updates)", "a new VERSION saved an old copy of a changed page")
        else:
            report.ok("offline")
        # An address with a ?query is saved under its plain address, so nothing extra is kept.
        tab.goto(site.url("research/index.html") + "?utm_source=planted#what-helps")
        tab.browser.pump(0.5)
        state = tab.js(WAIT_FOR_WORKER)
        extra = [u for u in state["saved"] if "?" in u or "#" in u]
        if extra:
            report.fail("offline", "(worker)", f"an address was saved with its query: {extra[:2]}")
        else:
            report.ok("offline")
        site.stop()
        tab.send("Network.clearBrowserCache")
        status = tab.goto(site.url("research/index.html") + "?utm_source=planted")
        if tab.js("document.title") != titles["research/index.html"]:
            report.fail("offline", "research/index.html", f"not available offline with a query in the address: status {status}")
        else:
            report.ok("offline")

        check_bad_hosts(tab, site, titles, report)
        # Outside links aren't saved, so they can't open offline, and that includes chat.
        print("  Offline: call and text links only open the phone's own apps; chat and outside sites need a connection.")
    finally:
        tab.close()
        browser.call("Target.disposeBrowserContext", {"browserContextId": context})
        shutil.rmtree(workdir, ignore_errors=True)
    check_correction_beats_browser_cache(browser, report)


SHOWS_CRISIS_HELP = """({title: document.title, tel: !!document.querySelector('.crisis-bar a[href="tel:988"]'),
    sms: !!document.querySelector('.crisis-bar a[href="sms:988"]'),
    styled: getComputedStyle(document.body).fontFamily.indexOf('Arial') >= 0})"""
# A saved copy after about 3 seconds, allowing for a slow test machine.
STALLED_LIMIT_S = 8
# After that, the next page shouldn't have to wait out the 3 seconds again.
STALLED_AGAIN_LIMIT_S = 2.5


def check_bad_hosts(tab, site, titles, report):
    """A visitor who has been here before, when the host misbehaves. The browser's own 10-minute
    copies are cleared first, as on a later day, so only the worker can show a saved copy."""
    # The host answers with a server error. Saved pages show, not the error page.
    tab.send("Network.clearBrowserCache")
    host = BadHost(site.port, stall=False)
    try:
        for page in ("get-help/index.html", "es/obtener-ayuda/index.html"):
            tab.goto(site.url(page))
            info = tab.js(SHOWS_CRISIS_HELP)
            if info["title"] != titles[page] or not info["tel"] or not info["styled"]:
                report.fail("offline", page, f"a server error hides the saved copy: {info}")
            else:
                report.ok("offline")
        tab.goto(site.base + "never/saved/")
        info = tab.js(SHOWS_CRISIS_HELP)
        if not info["tel"] or not info["sms"]:
            report.fail("offline", "(unknown address)", f"a server error on an unsaved address shows no crisis numbers: {info}")
        else:
            report.ok("offline")
    finally:
        host.stop()

    # The host accepts the connection and never answers. A saved copy shows soon anyway.
    tab.send("Network.clearBrowserCache")
    host = BadHost(site.port, stall=True)
    try:
        for page, limit in (("get-help/index.html", STALLED_LIMIT_S), ("es/obtener-ayuda/index.html", STALLED_AGAIN_LIMIT_S)):
            started = time.monotonic()
            try:
                tab.goto(site.url(page), timeout=max(limit * 3, 25))
                elapsed = time.monotonic() - started
            except Exception as error:  # noqa: BLE001 - a timeout here is the failure being tested for
                report.fail("offline", page, f"with a weak signal the page never opened: {error}")
                continue
            info = tab.js(SHOWS_CRISIS_HELP)
            print(f"  Offline: with a host that never answers, {page} showed its saved copy in {elapsed:.1f} s.")
            if info["title"] != titles[page] or not info["tel"] or not info["styled"]:
                report.fail("offline", page, f"with a weak signal the saved copy didn't show: {info}")
            elif elapsed > limit:
                report.fail("offline", page, f"with a weak signal the saved copy took {elapsed:.1f} s, over {limit} s")
            else:
                report.ok("offline")
    finally:
        host.stop()


def check_correction_beats_browser_cache(browser, report):
    """A corrected crisis number must reach saved copies, even for a visitor who loaded the
    old page minutes ago and still has it in the browser's short-term cache."""
    workdir = tempfile.mkdtemp(prefix="tidelight-correct-")
    site_root = pathlib.Path(workdir) / "site"
    site_root.mkdir()
    copy_site(site_root)
    site = Site(site_root, cache_control="public, max-age=600")
    context = browser.call("Target.createBrowserContext")["browserContextId"]
    tab = new_tab(browser, 390, 844, True, context=context)
    try:
        tab.goto(site.base)
        tab.js(WAIT_FOR_WORKER)
        tab.goto(site.url("get-help/index.html"))
        target = site_root / "get-help" / "index.html"
        target.write_text(target.read_text(encoding="utf-8").replace("</h1>", " CORRECTED-MARKER</h1>", 1), encoding="utf-8")
        worker = site_root / "sw.js"
        worker.write_text(re.sub(r"tidelight-v\d+", "tidelight-v999", worker.read_text(encoding="utf-8")), encoding="utf-8")
        tab.goto(site.base)
        tab.js("navigator.serviceWorker.getRegistration().then(function (r) { return r.update(); })")
        names = []
        for _ in range(60):
            tab.browser.pump(0.1)
            names = tab.js("caches.keys()")
            if names == ["tidelight-v999"]:
                break
        if names != ["tidelight-v999"]:
            report.fail("offline", "(updates)", f"the new VERSION did not install: {names}")
            return
        site.stop()
        tab.goto(site.url("get-help/index.html"))
        if "CORRECTED-MARKER" not in tab.js("document.querySelector('h1').textContent"):
            report.fail("offline", "(updates)", "a correction did not reach the saved copy, because the browser's cache was used")
        else:
            report.ok("offline")
    finally:
        tab.close()
        browser.call("Target.disposeBrowserContext", {"browserContextId": context})
        shutil.rmtree(workdir, ignore_errors=True)


# ---------------------------------------------------------------- speed on a poor connection

# Chrome's "Slow 3G" settings, and a phone about 4 times slower than this computer.
SLOW_NETWORK = {"offline": False, "latency": 2000, "downloadThroughput": 50000, "uploadThroughput": 50000}
# How long the crisis numbers may take to appear on that connection, for a first-time visitor. See notes/worklogs.
FIRST_PAINT_LIMIT_MS = 9000
PAGE_WEIGHT_LIMIT_BYTES = 250000


def test_speed(browser, site, pages, report):
    context = browser.call("Target.createBrowserContext")["browserContextId"]
    worst = {}
    try:
        for page in pages:
            tab = new_tab(browser, 390, 844, True, scale=3, context=context)
            tab.send("Network.setCacheDisabled", {"cacheDisabled": True})
            tab.send("Network.emulateNetworkConditions", SLOW_NETWORK)
            tab.send("Emulation.setCPUThrottlingRate", {"rate": 4})
            # The worker would serve later pages from its copy, so measure a true first visit.
            tab.send("Network.setBypassServiceWorker", {"bypass": True})
            tab.goto(site.url(page), timeout=120, settle=0.2)
            timing = tab.js("""(function () {
                var paint = performance.getEntriesByName('first-contentful-paint')[0];
                var bar = document.querySelector('.crisis-bar a[href="tel:988"]');
                var box = bar ? bar.getBoundingClientRect() : {height: 0, top: -1};
                return {paint: paint ? Math.round(paint.startTime) : null, bar: box.height > 0 && box.top >= 0};
            })()""")
            bytes_loaded = sum(
                event["params"].get("encodedDataLength", 0) for event in browser.events
                if event.get("sessionId") == tab.session and event["method"] == "Network.loadingFinished"
            )
            worst[page] = (timing["paint"], bytes_loaded)
            if not timing["bar"]:
                report.fail("speed", page, "the crisis strip is not on screen after loading")
            if timing["paint"] is None or timing["paint"] > FIRST_PAINT_LIMIT_MS:
                report.fail("speed", page, f"first paint took {timing['paint']} ms on a slow connection (limit {FIRST_PAINT_LIMIT_MS})")
            elif bytes_loaded > PAGE_WEIGHT_LIMIT_BYTES:
                report.fail("speed", page, f"{bytes_loaded // 1024} KB loaded (limit {PAGE_WEIGHT_LIMIT_BYTES // 1024})")
            else:
                report.ok("speed")
            tab.close()
    finally:
        browser.call("Target.disposeBrowserContext", {"browserContextId": context})
    slowest = max(worst.items(), key=lambda item: item[1][0] or 0)
    heaviest = max(worst.items(), key=lambda item: item[1][1])
    print(f"  Slow connection, first visit: slowest paint {slowest[1][0]} ms ({slowest[0]}), heaviest {heaviest[1][1] // 1024} KB ({heaviest[0]}).")


# ---------------------------------------------------------------- high contrast modes


def test_modes(browser, site, pages, report):
    """Windows high contrast and "increase contrast" settings: nothing may vanish or overlap."""
    tab = new_tab(browser)
    for label, width, height, phone in (("phone 390x844", 390, 844, True), ("desktop 1440x900", 1440, 900, False)):
        tab.resize(width, height, phone)
        for extra in ({"forced-colors": "active"}, {"prefers-contrast": "more"}):
            where = f"{label}, {list(extra.items())[0][0]}"
            tab.media(extra=extra, reduced=True)
            for page in pages:
                tab.goto(site.url(page))
                tab.js(OPEN_ALL)
                result = tab.js(AUDIT_JS)
                # Forced colors replaces the page's colors, so these measurements don't apply.
                if "forced-colors" in extra:
                    result["contrast"] = []
                apply_audit(result, "modes", page, where, report, False)
                gone = tab.js("""Array.prototype.filter.call(document.querySelectorAll('.action svg, .quick-exit svg, .menu-button svg'), function (svg) {
                    var s = getComputedStyle(svg);
                    return s.display === 'none' || s.visibility === 'hidden' || s.stroke === 'none';
                }).length""")
                if gone:
                    report.fail("modes", page, f"{gone} control icons disappear", where)
    tab.media()
    tab.close()


# ---------------------------------------------------------------- privacy claims


def test_privacy(browser, site, pages, report):
    """What the About pages promise: nothing stored about visitors, nothing from other sites, no referrer."""
    tab = new_tab(browser, 390, 844, True)
    for page in pages:
        tab.goto(site.url(page))
        stored = tab.js("""(async function () {
            var databases = indexedDB.databases ? await indexedDB.databases() : [];
            return {cookie: document.cookie, local: localStorage.length, session: sessionStorage.length, databases: databases.length};
        })()""")
        if stored["cookie"] or stored["local"] or stored["session"] or stored["databases"]:
            report.fail("privacy", page, f"the page stores something: {stored}")
        # Nothing reaches the network here: the policy refuses the request first.
        blocked = tab.js("""new Promise(function (done) {
            document.addEventListener('securitypolicyviolation', function () { done(true); }, {once: true});
            new Image().src = 'https://example.com/planted.png';
            setTimeout(function () { done(false); }, 800);
        })""")
        if not blocked:
            report.fail("privacy", page, "the content security policy doesn't block loading from another site")
        else:
            report.ok("privacy")
    tab.close()

    # Going Back doesn't show which feeling was opened. Only real clicks, so the browser keeps the page.
    if any(p.startswith("not-sure") for p in pages):
        tab = new_tab(browser, 390, 844, True)
        tab.goto(site.url("not-sure/index.html"))
        guard_click(tab, "details.feeling > summary")
        opened = tab.js("document.querySelectorAll('details.feeling[open]').length")
        tab.js("window.tidelightMarker = 1")
        tab.clear_events()
        guard_click(tab, ".next-steps a[href^=\"../\"]")
        tab.browser.wait_for("Page.loadEventFired", tab.session, 15)
        tab.clear_events()
        tab.js("history.back()")
        tab.browser.pump(1)
        after = tab.js("""({open: document.querySelectorAll('details.feeling[open]').length, kept: window.tidelightMarker === 1,
            hidden: document.documentElement.hidden, at: location.pathname})""")
        print(f"  Privacy: after Back, the browser {'kept the page in memory' if after['kept'] else 'loaded the page again'}, with {after['open']} feelings open.")
        if not opened or "not-sure" not in after["at"]:
            report.fail("privacy", "not-sure/index.html", f"the test could not open a feeling and return to it: {opened}, {after}")
        elif after["open"]:
            report.fail("privacy", "not-sure/index.html", "Back shows which feeling was opened")
        elif after["hidden"]:
            report.fail("privacy", "not-sure/index.html", "the page came back blank")
        else:
            report.ok("privacy")
        tab.close()

    # Following an outside link doesn't tell that site where the visitor came from. A stand-in answers.
    tab = new_tab(browser, 390, 844, True, allow=["https://988lifeline.org/"])
    tab.send("Fetch.enable", {"patterns": [{"urlPattern": "https://988lifeline.org/*"}]})
    tab.goto(site.url("get-help/index.html"))
    if not guard_click(tab, ".fallback a[href='https://988lifeline.org/']"):
        report.fail("privacy", "get-help/index.html", "the link to 988lifeline.org is not on screen")
    else:
        event = tab.browser.wait_for("Fetch.requestPaused", tab.session, 15)
        headers = {key.lower(): value for key, value in event["params"]["request"]["headers"].items()}
        tab.send("Fetch.fulfillRequest", {
            "requestId": event["params"]["requestId"], "responseCode": 200,
            "responseHeaders": [{"name": "Content-Type", "value": "text/html"}],
            "body": base64.b64encode(b"<!doctype html><title>Stand-in</title>").decode(),
        })
        if "referer" in headers:
            report.fail("privacy", "get-help/index.html", f"an outside site is told the visitor came from here: {headers['referer']}")
        else:
            report.ok("privacy")
    tab.close()


# ---------------------------------------------------------------- screenshots


def take_screenshots(browser, site, pages, directory):
    directory = pathlib.Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    tab = new_tab(browser, 390, 844, True, scale=2)
    for dark in (False, True):
        tab.media(dark=dark, reduced=True)
        suffix = "dark" if dark else "light"
        for page in pages:
            tab.goto(site.url(page))
            name = page.replace("/index.html", "").replace("/", "-").replace(".html", "") or "home"
            name = "home" if page == "index.html" else name
            tab.screenshot(directory / f"{name}-phone-{suffix}.png")
    tab.close()


def run_parallel():
    """Every group, with the slow ones side by side. Fails if any part fails, or doesn't finish."""
    rest = [g for g in GROUPS if not any(g in part for part in SIDE_BY_SIDE)]
    codes = []
    for parts in (SIDE_BY_SIDE, [rest]):
        with tempfile.TemporaryDirectory() as folder:
            running = []
            for number, part in enumerate(parts):
                log = open(pathlib.Path(folder) / str(number), "w+", encoding="utf-8")
                running.append((part, log, subprocess.Popen([sys.executable, __file__, "--only", ",".join(part)], stdout=log, stderr=subprocess.STDOUT)))
            for part, log, process in running:
                codes.append(process.wait())
                log.seek(0)
                print(f"== {', '.join(part)} (exit {codes[-1]})\n{log.read()}", flush=True)
                log.close()
    print("Every group passed." if not any(codes) else "At least one group failed: see FAIL above.")
    return max(abs(code) for code in codes) and 1


def main():
    parser = argparse.ArgumentParser(description="Test the website in a real browser.")
    parser.add_argument("--only", default=",".join(GROUPS), help="comma-separated groups: " + ", ".join(GROUPS))
    parser.add_argument("--pages", default="", help="only pages whose path contains this text")
    parser.add_argument("--screens", default="", help="save phone screenshots in this folder")
    parser.add_argument("--out", default="", help="write the results as JSON to this file")
    parser.add_argument("--parallel", action="store_true", help="run every group, with the slowest side by side")
    args = parser.parse_args()
    if args.parallel:
        if len(sys.argv) > 2:
            parser.error("--parallel runs everything, so it takes no other option")
        return run_parallel()

    if not find_chrome():
        print("Google Chrome or Chromium was not found, so nothing was tested.")
        return 2
    pages = find_pages()
    if args.pages:
        pages = [p for p in pages if any(piece in p for piece in args.pages.split(","))]
        if not pages:
            print(f"No page's path contains {args.pages!r}, so nothing would be tested.")
            return 2
    groups = [g.strip() for g in args.only.split(",") if g.strip()]
    unknown = [g for g in groups if g not in GROUPS]
    if unknown:
        print(f"Unknown groups: {unknown}")
        return 2

    site = Site()
    browser = Browser()
    print(browser.call("Browser.getVersion")["product"], "at", site.base)
    report = Report()
    functions = {
        "matrix": test_matrix, "textsize": test_textsize, "keyboard": test_keyboard, "menu": test_menu,
        "jumps": test_jumps, "folds": test_folds, "language": test_language, "quickexit": test_quickexit,
        "reducedmotion": test_reducedmotion, "welcome": test_welcome, "corner": test_corner, "nojs": test_nojs, "print": test_print, "contact": test_contact,
        "a11ytree": test_a11ytree, "axe": test_axe, "offline": test_offline, "speed": test_speed, "modes": test_modes,
        "privacy": test_privacy,
    }
    try:
        for group in groups:
            started = time.time()
            if group == "links":
                test_links(site, pages, report)
            else:
                functions[group](browser, site, pages, report)
            print(f"  {group} took {time.time() - started:.0f}s", flush=True)
        if args.screens:
            take_screenshots(browser, site, pages, args.screens)
    finally:
        browser.close()
        try:
            site.stop()
        except Exception:
            pass
    print()
    failures = report.print_summary()
    if args.out:
        pathlib.Path(args.out).write_text(json.dumps(report.to_json(), indent=1), encoding="utf-8")
    if failures:
        print(f"\n{failures} distinct problem(s). This covers desktop Chrome and its phone-size emulation only.")
        return 1
    print("\nAll browser checks passed. This covers desktop Chrome and its phone-size emulation only,")
    print("not a real phone, not a screen reader, and not whether the content is right.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
