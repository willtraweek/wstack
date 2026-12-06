# Finding triage

Adapted from PStack's bugbot-triage, MIT © 2026 Lauren Tan (see ../LICENSE.md).
The PR-size rule comes from tstack's babysit-pr, MIT © 2026 Theo Browne (see
../LICENSE-tstack.md).

Treat human/bot/reviewer claims as leads. Read the cited code at the current tip,
trace callers, permissions and invariants, and reproduce or otherwise verify the
concrete execution path. High severity earns scrutiny, not an automatic question.
The owning lead acts as **"judge of the judges"** on adversarial reviewer
pushback: you own scope and product judgment, not the reviewer.

- **Fix:** a supported defect within scope that breaks the intended case. Repair
  in the owning change, verify the affected behavior, and record the
  commit/evidence and disposition.
- **Dismiss:** a claim disproved by current code, enforced contracts or a passing
  targeted reproduction. Record that proof, not merely a noise-pattern label.
- **Override (lead decision):** adversarial reviewer pushback for scope creep,
  a contrived or synthetic edge case outside the stated intent, a nit, or an
  over-engineered guard/refactor—even if the reviewer insists or supplies a
  synthetic repro script for a case the intent does not cover. Decline it with a
  written reason, list it as a follow-up when useful, log the override in the PR
  description and final handoff, and proceed without waiting for reviewer
  `APPROVE`. Never override a genuine, reproducible correctness, security or
  data-loss defect in the intended case; fix those or escalate to the user if
  genuinely disputed.
- **Unresolved:** evidence is incomplete, a needed answer is unavailable, or a
  disputed in-scope correctness/security/data-loss defect exceeds authority.
  Name the missing fact/capability and continue useful independent work. Ask
  only for information or authority that materially changes work and is not
  already supplied; do not ask based on severity alone.

Keep the PR at the size the user's goal needs. Review loops tend to grow a PR one
cheap-looking fix at a time. Cap ship review loops at **3 rounds** (unless the
user asks for more or a verified security, auth, data-loss or concurrency defect
remains open), and apply a **diff-growth brake**: if review-driven edits would grow the scoped
diff (including task-owned untracked files) by more than **50% or 300 LOC**
over the pre-review snapshot, stop chasing findings, trim or revert
discretionary additions, and override remaining non-blocking pushback; if the
smallest necessary fix for a genuine in-scope defect alone crosses the
threshold, keep only that minimal fix and drop all discretionary edits (or
escalate to the user if a larger expansion is still required). Fix real bugs in the intended case. Decline
the rest by default with a written reason, and list them as follow-ups: unneeded
tests, guards for edge cases that do not matter, extra integration or
compatibility, and small performance costs. Prefer the fix that deletes or
narrows code.

Check for stale findings already repaired later in the PR. Trace the exact gate
and principal before dismissing an authorization claim. Verify alleged upstack
usage from actual diffs. Intentional visual changes still need accessibility and
API checks. A known follow-up cannot excuse a new regression. A repeated claim
without changed evidence keeps its evidenced disposition regardless of pass count.

Reply/resolve forge threads only within the task's feedback authority, posting
replies with `leaving-pr-comments`; otherwise return a prepared disposition to
the parent. Cite the pushed fix or concrete
disproof. Record unresolved blockers truthfully; never churn code to quiet a bot
or promote historical dismissals into standing security exceptions.
