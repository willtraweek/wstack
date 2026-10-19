# Conditional design rules

Adapted from Lauren Tan's PStack boundary-discipline, foundational-thinking,
make-operations-idempotent, migrate-callers-then-delete-legacy-apis and
subtract-before-you-add principles at `75fabace38ce507ee044546eaca64167c8c1e21b`.

## Boundaries and data shape

Find where data, ownership or trust actually changes. Parse and narrow raw config,
network and stored representations into useful domain types. Avoid repeating a
check only when the same invariant is already guaranteed. Queues, persisted data,
authorization changes and concurrent actors may invalidate earlier guarantees
inside the application. Static types do not make these boundaries disappear.
Keep transport details out of domain interfaces unless they are part of the
caller's contract; preserve meaningful external effects and errors.

Choose the simplest data structure that expresses the required states and access
patterns. Consolidate duplicated decisions where it removes conflicting state.
Shared types or test infrastructure can earn early work when subsequent steps
actually need them; an accepted feature does not authorize speculative scaffolding.
Before sharing mutable state, identify actors and what concurrent updates can break.

## Retry and interruption contracts

For a retryable command or lifecycle step, specify what happens on a second run
and after interruption. Read current state and apply the needed difference. Name
how partial artifacts, claimed jobs and stale locks are recognized. Atomic rename,
transactional changes or an idempotency key solve different problems; choose based
on the operation and its external effects. A local marker cannot by itself prove
that a remote side effect did not happen.

Require evidence: run the operation twice and compare final state; inject failures
at meaningful persistence/side-effect boundaries, resume and verify convergence,
including no duplicate effect. Test concurrency when writers can overlap. Prose
claiming retry safety is not implementation proof. Existing ship/setup/state owners
retain their concrete recovery mechanisms; do not build a second store here.

## Subtraction and migration

Remove supported dead paths before adding machinery when that simplifies the
actual change. Preserve useful abstractions, checks and unrelated behavior.
For internal APIs whose callers can move together, migrate the callers and remove
the unused entrypoint in the same scoped change. Respect external consumers,
public compatibility and independent deployments; record any staged transition.
See [refactoring.md](refactoring.md) for behavior pins and coverage preservation.
