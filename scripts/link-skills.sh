#!/usr/bin/env bash
# Manifest-driven skill registration. Ordinary runs converge verified links from
# this repository's older clones, never replace foreign entries, and exit 3 for
# effective-name collisions (including aliases such as gstack-ship -> name: ship).
#
# Usage: scripts/link-skills.sh [--dry-run|--unlink|--install-hook]
# Isolate experiments with HOME, or set both WSTACK_HOME and SKILLPACK_TARGETS
# for state-writing setup commands. Targets alone isolate ordinary links only.
# Space-separated targets accept shell quotes for paths containing spaces.
# Global registration requires a durable regular clone on origin's default branch.
# For explicit migration/backups: python3 scripts/wstack-setup.py cutover --help.
# Full legacy retirement is separate and opt-in: wstack-setup.py retire-gstack
# prints a JSON inventory; only retire-gstack --apply moves registrations/hooks.
# Updates and saved preferences: wstack-setup.py update [update|session|config ...].
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
exec python3 "$REPO/scripts/wstack-setup.py" link "$@"
