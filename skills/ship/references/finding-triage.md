# Finding triage

Adapted from PStack's bugbot-triage, MIT © 2026 Lauren Tan (see ../LICENSE.md).
The PR-size rule comes from tstack's babysit-pr, MIT © 2026 Theo Browne (see
../LICENSE-tstack.md).

Treat human/bot/reviewer claims as leads. Read the cited code at the current tip,
trace callers, permissions and invariants, and reproduce or otherwise verify the
concrete execution path. High severity earns scrutiny, not an automatic question.

- **Fix:** a supported defect within scope. Repair in the owning change, verify
  the affected behavior, and record the commit/evidence and disposition.
- **Dismiss:** a claim disproved by current code, enforced contracts or a passing
  targeted reproduction. Record that proof, not merely a noise-pattern label.
- **Unresolved:** evidence is incomplete, a needed answer is unavailable, or the
  decision exceeds authority. Name the missing fact/capability and continue useful
  independent work. Ask only for information or authority that materially changes
  work and is not already supplied; do not ask based on severity alone.

Keep the PR at the size the user's goal needs. Review loops tend to grow a PR one
cheap-looking fix at a time. Fix real bugs in the intended case. Decline the rest
with a written reason, and list them as follow-ups: unneeded tests, guards for
edge cases that do not matter, extra integration or compatibility, and small
performance costs. Prefer the fix that deletes or narrows code.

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
