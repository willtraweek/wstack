#!/usr/bin/env python3
"""Sync or verify the managed leaf-skill update-check preamble (Python 3.9+, stdlib only)."""
import argparse
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
SKIP = {"improve", "wstack", "skillpack-update"}
BEGIN = "<!-- wstack:update-check:begin -->"
END = "<!-- wstack:update-check:end -->"
BLOCK = (
    f"{BEGIN}\n"
    "> Once per interactive session—unless a `SessionStart` hook already reported "
    "`wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve "
    "this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) "
    "and run `python3 \"<skillpack-root>/scripts/wstack-setup.py\" update session`; "
    "on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, "
    "and on `UPDATED` re-read this `SKILL.md` before continuing.\n"
    f"{END}"
)


def expected_text(text):
    has_begin = text.count(BEGIN)
    has_end = text.count(END)
    if has_begin != has_end or has_begin > 1:
        raise ValueError("malformed or duplicate update-check markers")
    if has_begin == 1:
        pattern = re.compile(re.escape(BEGIN) + r".*?" + re.escape(END), re.DOTALL)
        return pattern.sub(BLOCK, text, count=1)

    # Insert after YAML frontmatter and optional leading H1 heading.
    if text.startswith("---\n"):
        end_fm = text.find("\n---\n", 4)
        if end_fm == -1:
            raise ValueError("unterminated YAML frontmatter")
        pos = end_fm + len("\n---\n")
    else:
        pos = 0

    head = text[:pos]
    rest = text[pos:]
    leading = re.match(r"(\s*# [^\n]+\n)", rest)
    if leading:
        insert_at = leading.end()
        after = rest[insert_at:].lstrip("\n")
        return head + rest[:insert_at] + "\n" + BLOCK + ("\n\n" + after if after else "\n")
    after = rest.lstrip("\n")
    return head + "\n" + BLOCK + ("\n\n" + after if after else "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="Exit 1 if any catalog leaf skill is missing or stale")
    mode.add_argument("--write", action="store_true", help="Insert or update the preamble across catalog leaf skills")
    args = parser.parse_args()

    manifest = json.loads((ROOT / "skills/manifest.json").read_text(encoding="utf-8"))
    stale = []
    for item in manifest["skills"]:
        name = item["name"]
        if name in SKIP:
            continue
        path = ROOT / "skills" / item["path"]
        current = path.read_text(encoding="utf-8")
        try:
            desired = expected_text(current)
        except ValueError as error:
            print(f"INVALID {path.relative_to(ROOT)}: {error}", file=sys.stderr)
            stale.append(str(path.relative_to(ROOT)))
            continue
        if current != desired:
            stale.append(str(path.relative_to(ROOT)))
            if args.write:
                path.write_text(desired, encoding="utf-8")
                print(f"UPDATED {path.relative_to(ROOT)}")
    if args.check and stale:
        for rel in stale:
            print(f"STALE {rel}", file=sys.stderr)
        return 1
    if args.check:
        print(f"OK {len([i for i in manifest['skills'] if i['name'] not in SKIP])} leaf skills")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
