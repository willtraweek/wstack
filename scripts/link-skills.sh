#!/usr/bin/env bash
# link-skills.sh — symlink every skill in skills/manifest.json into the
# per-user skill dirs of Claude Code, Codex, and Antigravity, so `git pull` in this repo is
# the whole update story (no copies to drift).
# Grok needs no target of its own: it scans ~/.claude/skills by default
# ([compat.claude] skills = true in ~/.grok/config.toml). Neither does Muse: it reads
# ~/.agents/skills, ~/.claude/skills, and ~/.codex/skills (in that priority order).
#
# Usage:
#   scripts/link-skills.sh                 # link into ~/.claude/skills, ~/.codex/skills, and ~/.gemini/antigravity-cli/skills (if present)
#   scripts/link-skills.sh --dry-run       # show what would change
#   scripts/link-skills.sh --unlink        # remove every link that points into this repo
#   scripts/link-skills.sh --install-hook  # also relink automatically after every `git pull` (post-merge hook)
#   SKILLPACK_TARGETS="$HOME/.claude/skills $HOME/.agents/skills" scripts/link-skills.sh
#
# Safe to re-run. Never touches an entry it didn't create: a real directory, or
# a symlink pointing somewhere other than this repo (e.g. a gstack skill with
# the same name), is reported and skipped. A link into this repo whose skill
# left the manifest (or whose target is gone) is pruned.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
MANIFEST="$REPO/skills/manifest.json"

if [ -n "${SKILLPACK_TARGETS:-}" ]; then
  read -r -a targets <<< "$SKILLPACK_TARGETS"
else
  : "${HOME:?HOME must be set when SKILLPACK_TARGETS is not provided}"
  targets=("$HOME/.claude/skills" "$HOME/.codex/skills")
  if [ -d "$HOME/.gemini/antigravity-cli" ]; then
    targets+=("$HOME/.gemini/antigravity-cli/skills")
  fi
fi
TARGETS="${targets[*]}"
HOOK_MARKER="# skillpack: relink skills after pull"
MODE=link
case "${1:-}" in
  --dry-run) MODE=dry ;;
  --unlink) MODE=unlink ;;
  --install-hook) MODE=hook ;;
  "") ;;
  *) echo "usage: $0 [--dry-run|--unlink|--install-hook]" >&2; exit 2 ;;
esac

if [ "$MODE" = hook ]; then
  hook="$(git -C "$REPO" rev-parse --git-path hooks)/post-merge"
  case "$hook" in /*) ;; *) hook="$REPO/$hook" ;; esac
  if [ -e "$hook" ] && ! grep -qF "$HOOK_MARKER" "$hook"; then
    echo "  skip     $hook exists and isn't ours; add this line to it yourself:" >&2
    echo "           \"\$(git rev-parse --show-toplevel)/scripts/link-skills.sh\" || true" >&2
  else
    mkdir -p "$(dirname "$hook")"
    printf '#!/bin/sh\n%s\n"$(git rev-parse --show-toplevel)/scripts/link-skills.sh" || true\n' "$HOOK_MARKER" > "$hook"
    chmod +x "$hook"
    echo "  hook     $hook"
  fi
  MODE=link
fi

# name<TAB>skill-dir (the directory holding SKILL.md; improve's is nested in its submodule)
entries="$(python3 -c '
import json, os, sys
for s in json.load(open(sys.argv[1]))["skills"]:
    print(s["name"] + "\t" + os.path.dirname(s["path"]))
' "$MANIFEST")"
names=" $(printf '%s\n' "$entries" | cut -f1 | tr '\n' ' ')"

linked=0 skipped=0 removed=0
for target in "${targets[@]}"; do
  [ "$MODE" = link ] && mkdir -p "$target"
  if [ -d "$target" ]; then
    # Prune (or, with --unlink, remove all) links that point into this repo.
    for dst in "$target"/*; do
      [ -L "$dst" ] || continue
      cur="$(readlink "$dst")"
      case "$cur" in "$REPO"/*) ;; *) continue ;; esac
      name="${dst##*/}"
      if [ "$MODE" != unlink ] && [ -e "$dst" ] && case "$names" in *" $name "*) true ;; *) false ;; esac; then
        continue
      fi
      if [ "$MODE" = dry ]; then echo "  would remove $dst -> $cur"; continue; fi
      rm "$dst"; echo "  removed  $dst"; removed=$((removed + 1))
    done
  fi
  [ "$MODE" = unlink ] && continue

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
        "$REPO"/*) [ "$cur" = "$src" ] && continue ;;
        *) echo "  skip     $dst -> $cur (not ours)" >&2; skipped=$((skipped + 1)); continue ;;
      esac
    elif [ -e "$dst" ]; then
      echo "  skip     $dst exists and is not a symlink" >&2; skipped=$((skipped + 1)); continue
    fi
    if [ "$MODE" = dry ]; then echo "  would link $dst -> $src"; continue; fi
    ln -sfn "$src" "$dst"
    echo "  linked   $dst -> $src"
    linked=$((linked + 1))
  done <<< "$entries"
done
echo "done: $linked linked, $removed removed, $skipped skipped (targets: $TARGETS)"
