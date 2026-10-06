#!/usr/bin/env bash
# upstream-check.sh — unattended drift report for vendored skills. Runs
# `sync-vendored-skills.ts check` (read-only) and writes a small status file the
# gbrain watchdog turns into a Discord alert. Never applies anything: applying
# upstream changes stays a reviewed, manual step (see README "Vendored skills").
#
# Status file (default ~/.gbrain/skillpack-upstream.status):
#   checked=<UTC ISO>  result=current|pending|error  pending=<skill names>  head=<upstream sha8>
#
# Scheduled weekly by ~/Library/LaunchAgents/com.willtraweek.skillpack-upstream-check.plist.
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
STATUS="${SKILLPACK_STATUS:-$HOME/.gbrain/skillpack-upstream.status}"
export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
# Authenticated GitHub API calls avoid the anonymous rate limit; anonymous still works.
GH_TOKEN="${GH_TOKEN:-$(gh auth token 2>/dev/null || true)}"
export GH_TOKEN

out="$(cd "$REPO" && bun scripts/sync-vendored-skills.ts check 2>&1)"
code=$?
unset GH_TOKEN

pending="$(printf '%s\n' "$out" | awk '/^=== /{n=$2} /^  (UPDATE|NEW) /{print n}' | sort -u | tr '\n' ' ' | sed 's/ $//')"
head="$(printf '%s\n' "$out" | sed -n 's/.*, head \([0-9a-f]\{8\}\)).*/\1/p' | head -1)"
if [ "$code" -eq 0 ]; then result=current
elif [ -n "$pending" ]; then result=pending
else result=error
fi

mkdir -p "$(dirname "$STATUS")"
tmp="$STATUS.tmp"
printf 'checked=%s\nresult=%s\npending=%s\nhead=%s\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$result" "$pending" "$head" > "$tmp" && mv "$tmp" "$STATUS"

printf '%s\n' "$out"
echo "[upstream-check] result=$result pending=${pending:-none} head=${head:-?}"
[ "$result" = error ] && exit 1
exit 0
