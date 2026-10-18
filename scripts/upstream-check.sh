#!/usr/bin/env bash
# Unattended, read-only upstream check. The watchdog consumes the original
# checked/result/pending/head keys; heads and statuses add multi-repo detail.
# Never invokes apply/review/add. SKILLPACK_STATUS redirects the only output file.
# SKILLPACK_SYNC_ROOT / SKILLPACK_UPSTREAM_REPOS select isolated local fixtures.
set -uo pipefail

SCRIPT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
STATUS="${SKILLPACK_STATUS:-$HOME/.gbrain/skillpack-upstream.status}"
export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"
BUN="${SKILLPACK_BUN:-bun}"
if [ -z "${SKILLPACK_UPSTREAM_REPOS+x}" ]; then
  GH_TOKEN="${GH_TOKEN:-$(gh auth token 2>/dev/null || true)}"
  export GH_TOKEN
fi
out="$("$BUN" "$SCRIPT_ROOT/scripts/sync-vendored-skills.ts" check 2>&1)"
code=$?
unset GH_TOKEN

# Stable tab records, independent of explanatory prose and status spelling.
# Exit 2 always means infrastructure/manifest error, even with pending findings.
result="$(printf '%s\n' "$out" | awk -F '\t' '$1=="SYNC_RESULT"{v=$2} END{print v}')"
pending="$(printf '%s\n' "$out" | awk -F '\t' '$1=="SYNC_STATUS" && $3 ~ /^(UPDATE|NEW|UNMAPPED|REMOVED|NO_BASE|MISSING_LOCAL|BROKEN_REF|CONFLICT|OWNED_DELTA)$/{print $2}' | sort -u | tr '\n' ' ' | sed 's/ $//')"
heads="$(printf '%s\n' "$out" | awk -F '\t' '$1=="SYNC_HEAD"{print $2 "@" substr($3,1,8)}' | sort -u | tr '\n' ' ' | sed 's/ $//')"
# Prefer a pending repository head so legacy once-per-head alerts track the
# dependency that actually drifted. Full repo/head pairs remain in heads=.
head="$(printf '%s\n' "$out" | awk -F '\t' '
  /^=== / { n=$2; sub(/ .*/,"",n); if (match($0,/head [0-9a-f]+/)) { h=substr($0,RSTART+5,8); if (!first) first=h; current=h } }
  $1=="SYNC_STATUS" && $3 ~ /^(UPDATE|NEW|UNMAPPED|REMOVED|NO_BASE|MISSING_LOCAL|BROKEN_REF|CONFLICT|OWNED_DELTA)$/ && !chosen {chosen=current}
  END { print chosen ? chosen : first }')"
statuses="$(printf '%s\n' "$out" | awk -F '\t' '$1=="SYNC_STATUS"{print $3}' | sort -u | tr '\n' ' ' | sed 's/ $//')"
case "$code:$result" in
  0:current) [ -z "$pending" ] || result=error ;;
  1:pending) [ -n "$pending" ] || result=error ;;
  *) result=error ;;
esac

mkdir -p "$(dirname "$STATUS")" || exit 1
tmp="$(mktemp "$STATUS.XXXXXX")" || exit 1
trap 'rm -f "$tmp"' EXIT
printf 'checked=%s\nresult=%s\npending=%s\nhead=%s\nheads=%s\nstatuses=%s\n' \
  "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$result" "$pending" "$head" "$heads" "$statuses" > "$tmp" || exit 1
mv "$tmp" "$STATUS" || exit 1
printf '%s\n' "$out"
printf '[upstream-check] result=%s pending=%s head=%s\n' "$result" "${pending:-none}" "${head:-?}"
[ "$result" = error ] && exit 1
exit 0
