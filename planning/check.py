#!/usr/bin/env python3
"""Check the planning folder for conformance to planning.md.

Usage: python3 planning/check.py   (checks the folder this script lives in)
Exits 1 and lists problems if any are found.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LINK = re.compile(r"\[\[([^\[\]]*)\]\]")
CODE_SPAN = re.compile(r"`[^`]*`")
HEADING = re.compile(r"^##\s+(.+?)\s*$")
TASK_DIR = re.compile(r"^\d+-")
REQUIRED = ["Objective", "Scope"]

problems = []


def prose_lines(path):
    """Yield (line number, text) outside fenced code blocks, code spans removed."""
    fenced = False
    for n, line in enumerate(path.read_text().splitlines(), 1):
        if line.lstrip().startswith("```"):
            fenced = not fenced
        elif not fenced:
            yield n, CODE_SPAN.sub("", line)


def links(path):
    """Yield (line number, target) for each wikilink, reporting malformed ones."""
    for n, line in prose_lines(path):
        if "[[" in LINK.sub("", line) or "]]" in LINK.sub("", line):
            problems.append(f"{path.relative_to(ROOT)}:{n}: malformed wikilink")
        for target in LINK.findall(line):
            yield n, re.split(r"[|#]", target)[0].strip()


def sections(path):
    """Map each `## ` heading to its body text."""
    result, current = {}, None
    for _, line in prose_lines(path):
        m = HEADING.match(line)
        if m:
            current = m.group(1)
            result[current] = ""
        elif current:
            result[current] += line.strip()
    return result


def resolves(target):
    return bool(target) and ((ROOT / f"{target}.md").is_file() or (ROOT / target).is_file())


for md in sorted(ROOT.rglob("*.md")):
    for n, target in links(md):
        if not resolves(target):
            problems.append(f"{md.relative_to(ROOT)}:{n}: unresolved wikilink [[{target}]]")

todo = ROOT / "todo.md"
listed = {t for _, t in links(todo)} if todo.is_file() else set()
if not todo.is_file():
    problems.append("todo.md: missing")

for plan in sorted(ROOT.glob("*/*/plan.md")):
    if not TASK_DIR.match(plan.parent.name):
        continue
    name = plan.relative_to(ROOT).with_suffix("").as_posix()
    found = sections(plan)
    is_open = name in listed
    for section in REQUIRED + ["Outcome"]:
        if section not in found:
            if section != "Outcome":
                problems.append(f"{name}: missing section '## {section}'")
        elif not found[section]:
            problems.append(f"{name}: empty section '## {section}'")
    if is_open and "Outcome" in found:
        problems.append(f"{name}: listed in todo but has '## Outcome'")
    if not is_open and "Outcome" not in found:
        problems.append(f"{name}: not listed in todo and has no '## Outcome'")

for problem in problems:
    print(problem)
sys.exit(1 if problems else 0)
