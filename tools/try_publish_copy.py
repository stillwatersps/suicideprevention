#!/usr/bin/env python3
"""Runs the publish step's own copy of the website, in a scratch folder, so one that would stop is seen on a pull
request and not on the day a correction has to go live.

    python3 tools/try_publish_copy.py

It takes the step "Copy only the website files" out of .github/workflows/site.yml word for word and runs it, as GitHub
would, on a copy of the project's own files. It publishes nothing, uses no network, and changes nothing here.
"""
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap

ROOT = pathlib.Path(__file__).resolve().parent.parent
STEP = "Copy only the website files"
# Left out where git can't say which files are the project's own (tools/test_the_tests.py works on such a copy).
NOT_OURS = shutil.ignore_patterns(".git", "node_modules", "www", "Pods", "DerivedData", "build", "__pycache__")


def step_text():
    """The step's script, as written in the workflow."""
    workflow = (ROOT / ".github" / "workflows" / "site.yml").read_text(encoding="utf-8")
    found = re.findall(rf"^( *)- name: {STEP}\n\1  run: \|\n((?:\1    .*\n|\s*\n)+)", workflow, re.M)
    return textwrap.dedent(found[0][1]) if len(found) == 1 else None


def scratch_copy(target):
    """What a fresh download of the project holds: the files git keeps, and new ones not added yet."""
    listed = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True)
    if not (ROOT / ".git").exists() or listed.returncode != 0:
        shutil.copytree(ROOT, target, ignore=NOT_OURS, symlinks=True)
        return
    for name in filter(None, listed.stdout.split("\0")):
        source = ROOT / name
        if source.is_file() or source.is_symlink():  # not one deleted here and not saved yet
            (target / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target / name, follow_symlinks=False)


def main():
    script = step_text()
    if not script:
        print(f'FAIL .github/workflows/site.yml: the step "{STEP}" is not where this check looks for it')
        return 1
    with tempfile.TemporaryDirectory(prefix="tidelight-publish-") as folder:
        copy = pathlib.Path(folder) / "project"
        scratch_copy(copy)
        done = subprocess.run(["bash", "--noprofile", "--norc", "-e", "-c", script], cwd=copy, capture_output=True, text=True)
        pages = len(list((copy / "_site").rglob("*.html"))) if done.returncode == 0 else 0
    if done.returncode != 0 or not pages:
        print((done.stdout + done.stderr).rstrip())
        print(f'FAIL the publish step would stop at "{STEP}", and nothing could be published')
        return 1
    print(f"The publish step's copy of the website works: {pages} pages. Nothing was published.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
