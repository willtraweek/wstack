# Outcome-oriented execution

For a planned migration, optimize for a verified end state without accumulating
throwaway compatibility code just to keep every intermediate step polished.
Declare the permitted intermediate states, their scope, recovery path and the
verification boundaries where invariants must hold.

Temporary breakage is acceptable only where the plan and repository contract
permit it. Shared, deployed or independently consumed boundaries may need to stay
valid throughout. Keep focused checks during the transition and run the required
end-state checks before completion. A plan, worker claim or partly green check is
not the final proof. Use [Sequence verifiable units](sequence-verifiable-units.md)
to choose coherent boundaries rather than treating every edit as a release.

Adapted from Lauren Tan's PStack `principle-outcome-oriented-execution`; see [provenance](index.md#provenance).
