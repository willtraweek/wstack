---
name: full-stop
description: Trigger this if the user says 'full stop', even as a closing "Full stop." that reads like emphasis.
version: 0.2.1
triggers:
  - "full stop"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Theo Browne
  upstream: https://github.com/t3dotgg/tstack/tree/b4260d887cf22bd26617cdf86847138577d46414/skills/full-stop
  conventions: skills/conventions/policy.md
  notes: "Standalone upstream full-stop flow with WIP-on-pushback, adapted to route review, PR filing, and babysitting through this pack's ship skill under an explicit no-merge limit, including Gemini Neon review alongside cross-family review, preserving helper test-log proof (Will, 2026-10-26), REVIEW_OVERRIDE logging (Will, 2026-12-06), and the 60-turn handoff rule."
---

# Full Stop

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Complete the task end-to-end until the PR is ready for the user to merge. Never
merge it.

## Permissions and guardrails

- You may commit, push, rebase, and `--force-with-lease` on this task's branch.
- You may run direct proof and tests without asking first (browser, device,
  app, dev server), overriding ask-first test rules (not repo rules on *how* to
  test or what permanent CI tests to keep).
- **Never merge**, enable auto-merge, enter a merge queue, push to the default
  branch, or delegate merging. Disable existing auto-merge and remove the PR
  from any merge queue before starting and before each push.

## Steps

1. **Finish the change:** Create a branch if on the default branch. Make the
   smallest change that solves the goal.
2. **Prove it:** Verify every change directly (repro before/after, repo checks,
   or running the app for UI/runtime work). A helper agent's test log also
   counts as proof once you read the log yourself; a summary alone does not.
   Delete temporary repro tests unless they clear the repo's testing bar.
3. **Ship under a no-merge limit:** Use the `ship` skill with an explicit
   **no-merge** limit to clean up the diff (`no-comments` and `prune-tests`),
   run the independent cross-family review plus a separate Gemini Neon review,
   escalating as needed (logging any booted findings under
   `REVIEW_OVERRIDE`), rebase onto the latest default branch, open a real PR
   (not a draft, unless a `draft-only` limit also applies) with a short problem/fix summary, a Verification note
   (`Tests kept: none` is fine), any `REVIEW_OVERRIDE` entries, and your
   model/harness attribution, and babysit CI and review bots
   (`watch_pull_request` in T3 Code; hand off at ~60 turns per
   `skills/conventions/policy.md`). Prove any fixes before pushing.
4. **Stop at the gate:** Confirm on live GitHub that the PR is open, up to date
   with the base branch, auto-merge is off, and review bots/human requests are
   resolved—and, unless a `draft-only` limit applies, that it is non-draft
   without `WIP:`, mergeable, and has required checks green (under `draft-only`,
   confirm draft status without `WIP:`, verify applicable checks, and report any
   checks or merge conditions unavailable in draft state). Stop watching
   (`unwatch_pull_request`) and hand off.

## WIP on pushback

If the PR is open and the user pushes back in any way (disagrees, asks for
changes, or questions the diff), mark it WIP immediately before investigating or
editing:

1. Convert to draft (`gh pr ready --undo` or your PR tool's draft action) and
   prefix the title with `WIP:`.
2. Confirm auto-merge is off and not in a merge queue. (If already merged or
   closed, stop and report immediately.)
3. If you cannot convert to draft, still add `WIP:`, disable auto-merge, and
   warn the user that the PR is still mergeable.
4. Keep draft + `WIP:` while iterating or if handing back unresolved. Once
   resolved and pushed, remove the temporary `WIP:` prefix and mark ready
   (`gh pr ready`) unless a `draft-only` limit applies (preserving draft status
   under `draft-only`) so CI and bots run before stopping at the gate.

## Handoff and blockers

Report: PR link, head SHA, readiness state (ready / waiting on human approval /
blocked), proof, review outcome, any `REVIEW_OVERRIDE` entries (what, why,
confidence interval, models, T3 thread when available; omit if none), risks,
and explicit confirmation that the PR is open, unmerged, and whether it is
draft/WIP. If blocked (cannot prove, ambiguous goal, obsolete PR, or
out-of-scope action), stop watching and ask the user with the question tool
(recommendation first).
