#!/usr/bin/env python3
"""Plain English, held: fails on any NEW sentence over 25 words, or any listed idiom, on the website's pages
and in the app's own words. A founder's choice from the fixes proposal (December 10, 2026), for readers like
Grace (English is her second language), Ruth, Sam and Noah.

    python3 tools/check_plain.py            # fail on anything not in the list of known ones
    python3 tools/check_plain.py --record   # rewrite the list; only after fixes, never to let new ones in

Every long sentence or idiom already there when this check began is in tools/plain-known.txt, one per line.
That list may only shrink: each one is fixed when the licensed reviewer approves a shorter wording. A new one
fails the check, and so does a listed one that comes back after it was fixed.
"""
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from check_site import ROOT, find_pages  # noqa: E402
from check_readability import MainText, sentences  # noqa: E402

LONG = 25
# Phrases a reader with English as a second language would have to translate. English only.
IDIOMS = re.compile(r"\b(reach out|hang in there|figured out|carry it alone|lean on|at your own pace|step up|open up|hit rock bottom)\b", re.I)
KNOWN = ROOT / "tools" / "plain-known.txt"
APP_SOURCES = ["app/src/text/redesign.en.html", "app/src/text/en.html", "app/src/text/extras.en.html"]


def app_text(path):
    """The app's own words: the text between tags, without retired words or comments."""
    text = (ROOT / path).read_text(encoding="utf-8")
    text = re.sub(r"<!--[\s\S]*?-->", " ", text)
    text = re.sub(r"<template class=\"tl-retired\">[\s\S]*?</template>", " ", text)
    text = re.sub(r"<span data-word=\"retired\.[^\"]*\">[\s\S]*?</span>", " ", text)
    # Each entry in the app's table of words is its own line, not one long run.
    text = re.sub(r"<span data-word=", "<p><span data-word=", text)
    parser = MainText()
    parser.feed("<main>" + text + "</main>")  # the parser reads only what is inside <main>
    parser._flush()
    return parser.blocks


def findings():
    out = set()
    places = [(name, None) for name in find_pages()] + [(path, "app") for path in APP_SOURCES]
    for name, kind in places:
        if kind == "app":
            blocks = app_text(name)
        else:
            parser = MainText()
            parser.feed((ROOT / name).read_text(encoding="utf-8"))
            parser._flush()
            blocks = parser.blocks
        english = kind == "app" or not name.startswith("es/")
        for sentence, words in sentences(blocks):
            if len(words) > LONG:
                out.add(f"{name} | long ({len(words)} words) | {sentence[:90]}")
            if english and IDIOMS.search(sentence):
                out.add(f"{name} | idiom \"{IDIOMS.search(sentence).group(0).lower()}\" | {sentence[:90]}")
    return out


def main():
    found = findings()
    if "--record" in sys.argv:
        KNOWN.write_text("\n".join(sorted(found)) + "\n", encoding="utf-8")
        print(f"Recorded {len(found)} known long sentences and idioms in {KNOWN.relative_to(ROOT)}.")
        return 0
    known = set(KNOWN.read_text(encoding="utf-8").splitlines()) if KNOWN.exists() else set()
    new = sorted(found - known)
    fixed = sorted(known - found)
    for line in new:
        print("FAIL: new:", line)
    print(f"Plain English: {len(found)} long sentences or idioms known, {len(new)} new, {len(fixed)} fixed since the list was written.")
    if fixed:
        print("  Fixed ones can come off the list: python3 tools/check_plain.py --record")
    return 1 if new else 0


if __name__ == "__main__":
    sys.exit(main())
