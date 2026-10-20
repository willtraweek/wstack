# Conditional design rules

Load the canonical principle for the interface decision at hand:

- [Boundary discipline](../../conventions/principles/boundary-discipline.md) when
  trust, representation or lifecycle assumptions change across an interface.
- [Foundational thinking](../../conventions/principles/foundational-thinking.md)
  when data shape, ownership or shared prerequisites determine the module seam.
- [Make operations idempotent](../../conventions/principles/make-operations-idempotent.md)
  when a command can be retried or interrupted. Existing ship/setup/state owners
  retain their concrete recovery mechanisms; do not build a second store here.
- [Migrate callers, then delete legacy APIs](../../conventions/principles/migrate-callers-then-delete-legacy-apis.md)
  for a coordinated interface replacement.
- [Subtract before you add](../../conventions/principles/subtract-before-you-add.md)
  when deciding which existing paths the scoped change can remove.

Use [refactoring](refactoring.md) for the behavior pins and coverage evidence
specific to a structural change. Load only principles needed for the decision.
