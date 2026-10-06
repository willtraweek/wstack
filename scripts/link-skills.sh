#!/usr/bin/env bash
# link-skills.sh — symlink every skill in skills/manifest.json into the
# per-user skill dirs of Claude Code and Codex, so `git pull` in this repo is
# the whole update story (no copies to drift).
# Grok needs no target of its own: it scans ~/.claude/skills by default
# ([compat.claude] skills = true in ~/.grok/config.toml).
#
# Usage:
#   scripts/link-skills.sh              # link into ~/.claude/skills and ~/.codex/skills
#   scripts/link-skills.sh --dry-run    # show what would change
#   scripts/link-skills.sh --unlink     # remove only links that point into this repo
#   SKILLPACK_TARGETS="$HOME/.claude/skills $HOME/.agents/skills" scripts/link-skills.sh
#
# Safe to re-run. Never touches an entry it didn't create: a real directory, or
# a symlink pointing somewhere other than this repo (e.g. a gstack skill with
# the same name), is reported and skipped.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
MANIFEST="$REPO/skills/manifest.json"
TARGETS="${SKILLPACK_TARGETS:-$HOME/.claude/skills $HOME/.codex/skills}"
MODE=link
case "${1:-}" in
  --dry-run) MODE=dry ;;
  --unlink) MODE=unlink ;;
  "") ;;
  *) echo "usage: $0 [--dry-run|--unlink]" >&2; exit 2 ;;
esac

# name<TAB>skill-dir (the directory holding SKILL.md; improve's is nested in its submodule)
entries="$(python3 -c '
import json, os, sys
for s in json.load(open(sys.argv[1]))["skills"]:
    print(s["name"] + "\t" + os.path.dirname(s["path"]))
' "$MANIFEST")"

linked=0 skipped=0 removed=0
for target in $TARGETS; do
  [ "$MODE" = link ] && mkdir -p "$target"
  [ -d "$target" ] || continue
  while IFS=$'\t' read -r name rel; do
    src="$REPO/skills/$rel"
    dst="$target/$name"
    if [ ! -f "$src/SKILL.md" ]; then
      echo "  missing  $name: $src/SKILL.md (submodule not initialized? run: git submodule update --init)" >&2
      skipped=$((skipped + 1)); continue
    fi
    if [ -L "$dst" ]; then
      cur="$(readlink "$dst")"
      case "$cur" in
        "$REPO"/*)
          if [ "$MODE" = unlink ]; then rm "$dst"; echo "  unlinked $dst"; removed=$((removed + 1)); continue; fi
          [ "$cur" = "$src" ] && continue
          ;;
        *)
          echo "  skip     $dst -> $cur (not ours)" >&2; skipped=$((skipped + 1)); continue ;;
      esac
    elif [ -e "$dst" ]; then
      echo "  skip     $dst exists and is not a symlink" >&2; skipped=$((skipped + 1)); continue
    fi
    [ "$MODE" = unlink ] && continue
    if [ "$MODE" = dry ]; then echo "  would link $dst -> $src"; continue; fi
    ln -sfn "$src" "$dst"
    echo "  linked   $dst -> $src"
    linked=$((linked + 1))
  done <<< "$entries"
done
echo "done: $linked linked, $removed unlinked, $skipped skipped (targets: $TARGETS)"
