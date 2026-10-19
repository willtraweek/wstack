# Reproduce, diagnose, repair, verify

Use for debugging and regression repair. A diagnosis-only caller still receives
findings rather than a product change. Keep edits within the assigned scope;
investigating a dependency does not authorize rewriting it.

## Establish the failure

Capture expected versus actual behavior, the original error, trigger, revision,
environment and relevant state. Read the failing path and its callers before
changing it. Reproduce on the matching surface with available repository or host
tools. Preserve a baseline command/artifact and its actual output. A passing mock
of a failing integration is a different observation.

If reproduction is unavailable, inspect the supplied captures and add authorized
instrumentation or construct a smaller equivalent trigger. Label which conditions
it preserves and what it cannot establish. Do not report an unobserved failure as
reproduced. Missing access remains a specific gap while other useful work proceeds.

## Test the mechanism

Write candidate hypotheses explicitly: the cause, the observation it predicts,
and the check that could refute it. Choose a discriminating observation, not an
unexplained patch. Trace the incorrect state to its first producer or the missing
handling of a legitimate state; compare working and failing paths, recent changes,
and relevant history. Use scoped GBrain/history evidence as leads when available,
validating against the current code. `how` can trace a complex path and `why` can
investigate consequential history without taking over the repair.

Run the check and record confirmed, refuted, or inconclusive. Confirm the surviving
mechanism with runtime evidence before calling it a root cause. A green suite or
the disappearance of one error alone does not establish the mechanism. Distinguish
a confirmed cause from a mitigation or remaining hypothesis.

- **Flaky or CI-only:** preserve the seed, order/shard, environment, timing and
  failing output. Compare the same inputs locally and in the failing environment.
  For order dependence, isolate the preceding test/state that pollutes the victim;
  then reproduce the pair. For races, expose the conflicting operations and happens-
  before gap with deterministic scheduling or instrumentation when possible.
  Bounded reruns can measure frequency or test a stated hypothesis; a lucky rerun,
  raised timeout or skip is not a cause or repair.
- **Restart/state failures:** inspect persisted configuration, cache, serialization
  and lock ownership. Preserve the failing state in a disposable copy before tests.
- **Repeated failed premise:** name the premise shared by unsuccessful attempts
  and choose an observation that differs if it is false. Follow that result before
  another variant. No fixed number of failed hypotheses requires stopping, and no
  counter licenses repeating an experiment with no new information.
- **External dependency:** confirm the actual version and official behavior. Search
  with sanitized error classes and library context when needed; do not send private
  logs, tokens, queries or customer data to public search.

## Repair and regress

Apply the smallest change justified by the confirmed mechanism. A guard or retry
can be the right fix when the state is legitimate; do not hide an invalid state's
producer with a blanket catch or retry. Search for the same defect in other scoped
consumers; record out-of-scope findings instead of silently expanding ownership.
Remove only this run's disproven changes and temporary instrumentation, preserving
unrelated work. `architect` is useful for an actual unresolved design choice,
not every function boundary.

Add a meaningful regression check through the public behavior. Use `tdd` when its
test-first cadence helps; provide the known contract and reproduction, not a fresh
interview. Show that the check fails on the unfixed implementation and passes on
the fix. Use an isolated snapshot when comparing revisions; do not reset another
writer's changes. A useful repro script or integration check can serve when a unit
test cannot express the failure. If the old failure cannot be demonstrated, report
the verification gap rather than calling the check a proven regression test.

Repeat the original reproduction on the same surface, then appropriate affected
and required repository checks. Record exact commands, outcomes, scope and remaining
conditions. Test evidence must match the final relevant code and environment;
reuse unaffected evidence instead of rerunning every check without reason.

Return symptom, confirmed cause (or hypothesis), repair/mitigation, before/after
regression evidence, original-surface verification and gaps. A temporary mitigation
does not close an unresolved root-cause investigation. Useful next hypotheses
continue within authority; exhausted approaches get an explicitly incomplete
handoff with evidence and the next missing input.
