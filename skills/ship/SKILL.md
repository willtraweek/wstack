---
name: ship
version: 0.6.0
description: Review and finish the current change, update affected documentation and release metadata, open or update a pull request, watch checks and feedback, and merge the PR when it passes. Use when asked to ship, prepare a PR, or finish a change for merge.
triggers:
  - "ship this change"
  - "prepare a PR"
  - "finish a change for merge"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Will Traweek; adapted from Lauren Tan
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/poteto-mode
  notes: Owned PR shipping and landing workflow adapted from opening-a-pr, babysit, shipping and autopilot-stack, plus PR-writing, watching and merge-gate rules from tstack's file-pr, babysit-pr and full-send (MIT, Theo Browne; LICENSE-tstack.md). Merges when the merge gate passes unless a no-merge limit applies.
---

# Ship

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

One owner finishes the authorized change, opens or updates the PR, watches it
through checks and feedback, and merges it once the merge gate passes.
An explicit `ship` invocation or request to ship authorizes the task's commits,
branch push, PR creation or update, and merging that PR once independent review,
required checks and the forge's merge conditions pass. Once review and required
checks pass, publish and merge without another permission question; a successful
review or open PR alone is not completion. Honor explicit no-merge (including
`full-stop` or PR-only requests), local-only, draft-only or no-push limits;
release publication (tags/releases/artifacts) and deployment still need separate
authority.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path. This skill also works on repositories other than skillpack.
Invoke it by name (`/ship` in Claude Code, `$ship` in Codex), or select it from
the shipping intent. Repository instructions to use `/ship` are satisfied by
this workflow. Preserve the repository's release requirements; stale references
to retired tooling are handoff findings, never a reason to invoke that tooling.

1. **Establish the candidate.** Resolve the task's scope, worktree, base branch,
   existing PR and release policy from the conversation, Git and forge. Verify
   a remote PR target's base ref against its current remote head; a local default
   branch may be stale. Record the verified ref and SHA. Reuse an adequate plan.
   Preserve unrelated files and commits. On resume, read the PR's
   `wstack-ship` receipt alongside current Git/forge state; follow
   [resume and evidence](references/evidence.md).
2. **Clean up comments and tests.** Before review, run `no-comments` in cleanup mode on the
   change's own diff, so reviewers see the cleaned code. The ship request
   authorizes that cleanup; leave comments outside the diff alone. Small repairs
   that replace a comment, such as a clearer name, are in scope. Record a larger
   structural fix as a finding instead of redesigning the change at ship time.
   Then run `prune-tests` on the tests the diff adds or edits, and on tests the
   change left guarding code it removed. Leave the rest of the suite alone; a
   wider pruning need is a finding. Keep a pruned test's behavior covered: rewrite
   it against that behavior rather than dropping coverage the change relies on.
   Pure comment removals or formatting-only edits do not invalidate a review
   from before the cleanup; any code or test
   behavior change (such as a rename or rewritten test) does, so the next step
   reviews the files whose code or test behavior changed.
3. **Review independently.** First determine required review coverage from the
   change's risk/complexity and any explicit user request: require two independent
   reviewers by default. Use the latest `claude-opus` for OpenAI authors or
   latest `gpt-astra` for non-OpenAI authors, plus the latest Gemini Neon
   (`gemini-neon`) from the council roster in a separate fresh context.
   If Antigravity cannot open Neon, report the gap without substituting.
   Without a scoped user waiver, missing Neon review blocks readiness and merge.
   Follow `skills/conventions/models.md` and `skills/conventions/models.toml`
   for routing. Keep both seats when you escalate to multi-seat `interrogate`
   (with scratch repro runs) or `council` when risk or complexity warrants it
   (such as auth/security, concurrency/state, migrations, cross-cutting
   refactors, or when asked).
   Credit prior reviews of the current diff only toward matching seats.
   A council round before the round limit satisfies full coverage when every
   required member participated and each is satisfied or has only nits open.
   A same-family review cannot replace the cross-family reviewer.
   An approved or lead-resolved review (with logged
   overrides or nit declines) credits its own seat only. Prior credit never
   bypasses risk escalation. A rebase
   keeps an eligible review current when `git range-diff` shows the
   diff unchanged and base commits did not touch callers or interfaces the PR
   depends on.
   Run any remaining required seats against the actual diff and relevant
   callers/invariants. Reserve the primary and Neon seats before filling
   additional `interrogate` seats in council roster order from
   `skills/conventions/models.md`.
   Extra seats need a distinct purpose. Cap ship's review loop at **3 rounds**
   (unless the user asks for more or a verified security, auth, data-loss or
   concurrency defect remains open). Decline nits, minor preferences and
   out-of-scope follow-ups by default without spending another round. Apply a
   **diff-growth brake**: compare the scoped diff (including task-owned
   untracked files) against the pre-review snapshot, and if review-driven edits
   would grow the diff by more than **50% or 300 LOC**, stop chasing findings,
   trim or revert discretionary additions, and override remaining non-blocking
   pushback; if the smallest necessary fix for a genuine in-scope defect alone
   crosses the threshold (such as on a small initial diff), keep only that
   minimal fix and cut all discretionary additions, or ask the user if a larger
   expansion is still required.
   The owning lead acts as **"judge of the judges"** on adversarial reviewer
   pushback: validate objections, fix genuine reproducible defects in the
   intended case, dismiss unsupported claims with evidence, and retain
   unresolved findings. You may explicitly **override** reviewer pushback on
   scope creep, contrived or out-of-scope edge cases, nits or over-engineered
   fixes and proceed without waiting for reviewer `APPROVE`, provided genuine
   reproducible bugs, security flaws or data-loss defects in the intended case
   are fixed (or escalated to the user if disputed) and every booted/overridden
   finding is reported to the user (what, why, and a confidence interval) and
   logged under `REVIEW_OVERRIDE` with lead model, reviewer model, confidence
   interval, and T3 thread (when available) in the PR description and final
   handoff (omit if none).
   Unavailable required independent review stays unresolved: prepare what is
   useful, but give an incomplete handoff unless a scoped user waiver applies.
   Reviewer agreement is not proof. Read [finding triage](references/finding-triage.md)
   when handling findings or forge feedback.
4. **Verify affected behavior.** Reuse eligible recorded checks; commission workers
   for the repo's fast/affected gate and meaningful regression, integration or
   browser checks. The owner never executes gates. Arrange one full gate per head,
   at most two total; gather all failures before one repair pass, following
   [verification](references/verification.md). Bind evidence to base, commit or
   working-diff identity, scope and environment. Recheck changed claims and
   invalidated evidence, whoever authored the change; reuse unaffected evidence.
   A docs edit or mechanical version update does not restart every reviewer.
5. **Audit documentation impact.** Inspect user/developer instructions, examples,
   APIs, configuration, architecture, installation, and skill/workflow docs against
   the final behavior. Follow [docs and verification](references/verification.md).
   Update affected docs or record an evidenced no-change result.
6. **Prepare the release.** Follow the repository's authoritative version sources
   and policy using [release preparation](references/release.md). Preserve one
   logical intent and changelog entry across reruns; keep its number while valid
   against the base, reconcile consumed numbers, and preserve unrelated entries.
   Repairing a check or resuming unchanged work makes no additional bump.
7. **Create or update the PR.** After review and required checks pass, inspect
   the final diff and commit the scoped work. Honor explicit limits here: under
   a local-only or no-push limit, stop with local verification evidence instead
   of pushing or opening a PR; under a draft-only limit, open or preserve the PR
   as a draft. Otherwise push and open a non-draft PR, or update the task's
   existing PR with the correct base. The ship request supplies this authority;
   do not stop at a review summary or ask again to publish the PR. Read
   [PR preparation and handoff](references/pr-handoff.md): a concise problem/result
   description includes validation, docs/release outcomes, any logged lead
   review overrides and material limitations, plus the compact receipt. Link the
   PR to the host thread.
8. **Watch and merge.** On PR open, update both `.context` files and keep
   watching; at about 60 turns, hand off to a fresh thread as the shared policy
   describes. Handle existing feedback first, then watch pending checks and
   reviews through native event delivery (for example `watch_pull_request` with
   `until: "merged"` in T3 Code when `ship` owns landing; `until: "checks"` when
   a no-merge limit applies) and end the turn. Never poll. On wake, address
   actionable failures, feedback or conflicts and recheck affected behavior.
   When a parent workflow such as `full-send` invokes `ship` for filing or
   babysitting, return the open PR and current evidence so the parent applies
   its own merge gate and owns landing. When `ship` owns landing and no no-merge
   limit applies, fetch and verify the branch is not stale against its base,
   confirm the merge gate passes on the latest pushed head (required checks
   green, review bots done, no unresolved human changes-requested reviews, forge
   mergeable), and merge that verified `expectedHeadSha` directly with the
   repository's configured merge method through branch protection (never
   `--admin` or other bypasses). Only enter a merge queue when the repository
   requires one and binds admission to the verified head (stay watched until
   merged); do not arm carry-forward auto-merge that can land later pushes.
   When a no-merge limit applies (`full-stop`, PR-only, draft-only, or explicit
   no-merge) and the PR is open, if the user pushes back in any way, mark it
   draft with a `WIP:` title prefix immediately (confirming auto-merge and merge
   queue are off); after pushing resolved fixes, remove the temporary `WIP:`
   prefix and restore ready status only when `draft-only` does not apply
   (preserving draft status under `draft-only`).
   When a no-merge limit applies or an agent-unactionable blocker remains (such
   as required human approval), unwatch, leave the PR open with one plain ask or
   handoff, and stop.

**Completion:** when `ship` owns landing and no limit applies, the PR is merged
into its target base after passing the merge gate on its latest pushed head
(report the PR link, merge commit SHA, verification, docs/release outcomes and
any material limitations). Under a local-only or no-push limit, completion is
the verified local commits and evidence with no push or PR. Under a draft-only
limit, the PR stays open as a draft, unwatched, free of agent-actionable
blockers, with applicable checks/reviews verified and any checks, reviews or
merge conditions unavailable in draft state reported explicitly. Under a
no-merge limit (`full-stop`, PR-only, or explicit no-merge), the PR is open,
non-draft, unwatched, free of agent-actionable blockers and meets the
repository's required check/review/merge conditions. When invoked by a parent such as `full-send`, return the open PR and
current evidence to that parent. Report external approvals or unavailable
services exactly; never invent approval, bypass branch protection or call a
blocked PR merge-ready. Record a user-waived step as skipped with its scoped
source, never passed; host and externally enforced requirements still apply.
Release publication (tags/releases/artifacts) and deployment still need an
explicit grant in this current task.

**Useful continuation:** another pass needs a concrete next hypothesis, changed
evidence or distinct coverage purpose within the two-full-gate budget. There is
no generic “may I continue?” gate. When useful approaches are exhausted, give an
explicitly incomplete handoff naming the defect, attempts and missing capability/decision.

Keep mutable task/PR/release state only in `.context/STATUS.md` and Will's
verbatim rules in `.context/DECISIONS.md`; grep the latter before asserting rules.
Evidence artifacts and the PR receipt are snapshots, not competing resume stores.
Have a child write the PR body (under 8 KB) and three-line report to files.
Before handoff, self-audit claims against evidence and current Git/forge output.
Reuse independent review only for claims it actually covered; further independent
trail review needs material uncovered claims, not merely later checkpoint rows.
For an explicitly requested stack, read [stacks](references/stacks.md).
