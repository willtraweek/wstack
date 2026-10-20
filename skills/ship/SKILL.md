---
name: ship
version: 0.3.0
description: Review and finish the current change, update affected documentation and release metadata, and open or update a pull request ready for the user to merge. Use when asked to ship, prepare a PR, or finish a change for merge.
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
  notes: Owned PR handoff workflow adapted from opening-a-pr, babysit, shipping and autopilot-stack. No automatic landing.
---

# Ship

One owner finishes the authorized change and hands the user a PR ready to merge.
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
2. **Review independently.** Reuse eligible recorded reviews first; use
   `interrogate` for remaining coverage of the actual diff and relevant
   callers/invariants, with reviewer models from `skills/conventions/models.md`.
   Extra seats need a distinct purpose. Validate objections; fix supported defects,
   dismiss unsupported claims with evidence, and retain unresolved findings.
   Unavailable required independent review stays unresolved: prepare what is
   useful, but give an incomplete handoff unless a scoped user waiver applies.
   Reviewer agreement is not proof. Read [finding triage](references/finding-triage.md)
   when handling findings or forge feedback.
3. **Verify affected behavior.** Reuse eligible recorded checks; run remaining
   appropriate repository checks and meaningful regression, integration or browser
   tests. Bind evidence to base, commit or
   working-diff identity, scope and environment. Recheck changed claims and
   invalidated evidence, whoever authored the change; reuse unaffected evidence.
   A docs edit or mechanical version update does not restart every reviewer.
4. **Audit documentation impact.** Inspect user/developer instructions, examples,
   APIs, configuration, architecture, installation, and skill/workflow docs against
   the final behavior. Follow [docs and verification](references/verification.md).
   Update affected docs or record an evidenced no-change result.
5. **Prepare the release.** Follow the repository's authoritative version sources
   and policy using [release preparation](references/release.md). Preserve one
   logical intent and changelog entry across reruns; keep its number while valid
   against the base, reconcile consumed numbers, and preserve unrelated entries.
   Repairing a check or resuming unchanged work makes no additional bump.
6. **Publish the PR.** Inspect the final diff after all updates, rerun affected
   checks, commit/push the authorized work, and reuse the task's PR with the correct
   base. Read [PR preparation and handoff](references/pr-handoff.md): a concise
   problem/result description includes validation, docs/release outcomes and material
   limitations, plus the compact receipt. Link the PR to the host thread.
7. **Finish the handoff.** Handle existing feedback first. The parent uses the
   native watcher for pending checks/feedback, fixes agent-actionable failures and
   conflicts within scope, then verifies checks and mergeability on the latest
   pushed head. Unwatch before returning control. Follow the host reference for
   operations and the supported-forge fallback when native watching is unavailable.

**Completion:** the PR is open, non-draft, free of agent-actionable blockers and
meets the repository's required check/review/merge conditions. Report external
approvals or unavailable services exactly; never invent approval or call a blocked
PR merge-ready. Record a user-waived step as skipped with its scoped source,
never passed; host and externally enforced requirements still apply. Stop at the
handoff; merge, release publication and deployment need their own requested scope.

**Useful continuation:** another pass needs a concrete next hypothesis, changed
evidence or distinct coverage purpose. There is no cycle counter or generic
“may I continue?” gate. When useful approaches are exhausted, give an explicitly
incomplete handoff naming the defect, attempts and missing capability/decision.

Use `show-me-your-work` for meaningful checkpoints and the shared state helper
for atomic resume updates under `run.json` → `state.ship` via `update --namespace ship`. Keep the task identity,
PR, release intent/plan, evidence index and next action there; do not create a
second state store. The PR receipt supports cold recovery without that folder.
Before handoff, self-audit the final trail against its evidence and receipt.
Reuse independent review only for claims it actually covered; further independent
trail review needs material uncovered claims, not merely later checkpoint rows.
For an explicitly requested stack, read [stacks](references/stacks.md).
