---
name: full-send
description: Trigger this if the user says 'full send'.
version: 0.2.0
triggers:
  - "full send"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Theo Browne
  upstream: https://github.com/t3dotgg/tstack/tree/b4260d887cf22bd26617cdf86847138577d46414/skills/full-send
  conventions: skills/conventions/policy.md
  notes: "Streamlined upstream full-send flow (ephemeral proof vs permanent CI test bar), adapted to route cleanup (no-comments/prune-tests), cross-family review, PR filing, and babysitting through this pack's ship skill, preserving helper test-log proof (Will, 2026-10-26), REVIEW_OVERRIDE logging (Will, 2026-12-06), and the 60-turn handoff rule."
---

# Full Send

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Complete the task end-to-end unattended, from current state to a merged PR.
Only assume this autonomy when the user explicitly says "full send".

## Permissions granted

- Merge the PR once the merge gate passes.
- Force-push this task's branch with `--force-with-lease` after a rebase.
- Run whatever direct proof or tests the change needs without asking first
  (including browser, simulator/device, app, or dev-server checks). This
  overrides ask-first test rules, not repo rules on *how* to test or what
  permanent CI tests to keep.

## Steps

1. **Finish the change:** Create a branch if on the default branch. Make the
   smallest change that solves the goal.
2. **Prove it:** Verify every change directly (repro before/after, repo checks,
   or running the app for UI/runtime work). A helper agent's test log also
   counts as proof once you read the log yourself; a summary alone does not.
   Delete temporary repro tests unless they clear the repo's testing bar.
3. **Review, file, and babysit with `ship`:** Run `no-comments` and
   `prune-tests` on the change's diff and let `ship` run the independent
   cross-family review (latest `gpt-astra` for non-OpenAI authors, latest
   `claude-opus` for OpenAI authors, or escalated multi-seat `interrogate` /
   `council` when risk warrants it), rebase onto the latest default branch,
   open a real PR (not a draft) with a short problem/fix summary, a
   Verification note (`Tests kept: none` is fine), any `REVIEW_OVERRIDE`
   entries for booted findings (what, why, confidence interval, lead/reviewer
   models, T3 thread when available; omit if none), and your model/harness
   attribution, and babysit CI and review bots (`watch_pull_request` in T3
   Code; hand off at ~60 turns per `skills/conventions/policy.md`). Prove any
   fixes before pushing.
4. **Merge:** When the merge gate passes on the verified head, merge that exact
   `expectedHeadSha` directly via the repo's normal method through branch
   protection (never `--admin`). Only enter a merge queue when the repository
   requires one and binds admission to that verified head (stay watched until
   GitHub shows the PR as merged); never arm carry-forward auto-merge that can
   land later unreviewed pushes.
5. **Report:** Share the PR link, merge commit, proof, any `REVIEW_OVERRIDE`
   entries for booted findings (what, why, confidence interval, models, T3
   thread when available; omit if none), and decisions made.

## Merge gate

All true on the latest commit:

- Proof covers every change in the diff.
- Required checks are green and review bots finished (each finding fixed or
  dismissed with a reason; ignore bot "needs human review" stamps if confident).
- No human review still requests changes.
- Branch is up to date with the default branch and mergeable (`BEHIND` or
  `DIRTY` means rebase and re-verify).

## Asking the user

If blocked (cannot prove the change, merge gate cannot pass, ambiguous goal,
obsolete PR, or out-of-scope action like prod/data deletion), stop watching the
PR (`unwatch_pull_request`) and use the harness question tool with the PR link,
blocker, and options (recommendation first). Decide everything else yourself
and list those calls in the final report.
