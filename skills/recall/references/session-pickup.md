# Session pickup

Start with `.context/STATUS.md`, `.context/DECISIONS.md` and the issue; grep
DECISIONS before asserting rules. These alone hold mutable orchestrator state.
Follow evidence pointers to worker `RESULT.md`, trails, release plans and the
PR's `wstack-ship` receipt, never worker transcripts or the newest run folder.
Preserve historical run artifacts without starting/updating another state store.

Validate recorded release intent, base/head, checks/reviews and unresolved/skipped
steps against current Git/forge output. Keep the same PR and logical release
intent; the ship owner reconciles numeric sources mechanically with the base.
Old handoffs, temporary snapshots and prior claims are not fresh proof. Reuse
unchanged relevant evidence only within its covered revision/scope. Preserve the
full-gate attempt count: a successor does not reset the two-gate budget.

State the resume point and route only remaining work to its existing owner. Once
requested alignment is answered, continue within the inherited authorization;
no additional generic "go" is needed. Preserve actual unanswered prerequisites
and user limits. Do not convert a scoped review waiver into a docs waiver.

A cold pickup inherits the human's existing task authorization; losing local run
state does not revoke it. Continue the identified authorized repair/checks, keeping
the same PR, release intent and any explicit merge or no-merge limits. For a recall-only request,
report the resume point and stop. Ask only about a new decision or missing
permission that actually blocks the next action, never a generic launch gate.
