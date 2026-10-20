# Session pickup

Read the identified task's handoff and recent trail first. Use `show-me-your-work`
and its helper usage reference for run identity and state operations. Resolve an
explicit run ID or verified task/host/workspace association; never choose the
newest folder. The same conversation may reuse its run. A replacement starts a
linked successor with a known local predecessor; preserve the original history.

If local state is absent on this machine, recover from the task's identified PR,
its `wstack-ship` receipt, scoped host history and available GBrain sources. Read
the receipt's release intent, base/head, checks/reviews and unresolved or skipped
steps. Validate against current Git/forge state. Keep the same PR and logical
release intent; the ship owner reconciles its version with the current base.
A missing local predecessor cannot be passed to the helper: start a new run if
needed and log the external receipt/source pointer through the existing helper.

Inspect `run.json`, `handoff_current` and `trail_complete` when using local state.
A stale handoff or interrupted temporary snapshot is not fresh evidence. Compare
the goal and decisions with what actually landed and the current dirty diff.
Do not call old code, passed checks, reverted fixes or review resolutions current
merely because the prior agent said so. Unchanged, relevant proof can be reused.

State the resume point and route only remaining work to its existing owner. Once
requested alignment is answered, continue within the inherited authorization;
no additional generic "go" is needed. Preserve actual unanswered prerequisites
and user limits. Do not convert a scoped review waiver into a docs waiver.

A cold pickup inherits the human's existing task authorization; losing local run
state does not revoke it. Continue the identified authorized repair/checks, keeping
the same PR, release intent and no-merge boundary. For a recall-only request,
report the resume point and stop. Ask only about a new decision or missing
permission that actually blocks the next action, never a generic launch gate.
