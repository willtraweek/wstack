---
name: modernize
description: >-
  For getting old prs up to date. Use when asked to rebase a pr or
  "modernize".
version: 0.1.1
triggers:
  - "modernize this pr"
  - "modernize the pr"
  - "rebase this pr"
  - "rebase the pr"
  - "rebase my pr"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Theo Browne
  upstream: https://github.com/t3dotgg/tstack/tree/b4260d887cf22bd26617cdf86847138577d46414/skills/modernize
  conventions: skills/conventions/policy.md
  notes: "Upstream instructions preserved; only skillpack packaging metadata is added."
---

# Modernize

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Modernize the idea, not just the branch. A clean rebase does not prove the PR
still belongs.

## Guardrails

- Use a disposable worktree if the active checkout is dirty or in use.
- Modernizing authorizes rebasing and updating the PR branch with
  `--force-with-lease` against the pre-rebase head SHA only. Never merge,
  close, retarget, or post unasked PR comments (`leaving-pr-comments` if
  asked).

## Check intent and drift

Fetch latest base and PR head, record the pre-rebase head SHA, and read the
PR's goal, reviews, and full diff. Inspect commits and merged/open PRs on the
base branch since divergence for conceptual conflicts:

- Was the problem already solved or replaced?
- Did APIs, types, schemas, or ownership boundaries change?
- Was the touched code deleted, moved, or intentionally simplified?
- Would landing this restore old behavior or create two ways to do the same
  thing?

## Choose a disposition before pushing

- **MODERNIZE:** Goal and shape still fit. Rebase onto fetched base, resolve
  conflicts to preserve intent and newer invariants (reassess if a conflict
  reveals an architecture clash), inspect `git range-diff` and final diff, run
  focused checks, and push with `--force-with-lease`.
- **REWORK:** Goal still holds, but a mechanical rebase keeps the wrong design.
  Explain the smallest rewrite and stop before pushing unless rework was asked.
- **CLOSE:** Superseded, obsolete, or not worth the cost. Cite concrete
  evidence and stop. Do not rebase or close without permission.

## Report

Lead with `MODERNIZE`, `REWORK`, or `CLOSE` and the reason. Include clickable
PR link, meaningful base-branch changes or conceptual conflicts, rebase/push
and check results, and the remaining decision or unverified gaps.
