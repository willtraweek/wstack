# Correspondence, sensitivity and reproducibility

Define the property and relevant harm before choosing a model. State whether it
is safety (bad state never occurs) or liveness (progress eventually occurs);
liveness needs explicit fairness/scheduling assumptions. Choose a small tractable
scope that answers the real change's question rather than an easier unrelated one.

For a model, map each state variable and transition to concrete code/symbols at the
recorded revision and dirty state. Justify atomicity using real transaction, lock
or instruction boundaries. A read/check/write sequence is not atomic simply because
one model action contains it. Name assumptions about crash recovery, retries,
network, storage, inputs and external systems. Explain abstractions and excluded
behavior; code-based verifiers still need entry-point and environment assumptions.

Record tool and solver versions, invocation, configuration, seeds where applicable,
resource/time limits and finite domains: actors, messages, queue size, input length,
steps, state count or other relevant bound. Distinguish exhaustive completion
within those bounds from sampled search, an incomplete search and an unbounded
proof. Confirm the property is reachable/non-vacuous under the preconditions.

Challenge every claimed property with a deliberate failing variant. Use an
isolated copy or owned scratch worktree; do not alter the user's active checkout.
A removed guard, reordered transition or broken retry path should produce a
counterexample told in code terms. For hand models, also mutate the guarded code:
either the code-coupled check fails or an automated correspondence guard flags
that its reviewed implementation assumptions need updating. Model mutation alone
does not establish sensitivity to implementation drift. A source hash guard detects
change; it does not prove semantic correspondence and must never silently bless a
new hash without reviewing the mapping and rerunning sensitivity checks.

Restore only the experiment's changes and rerun the original check. Preserve
baseline, failing variant, commands and counterexample artifacts. A defect in the
current implementation remains a finding; distinguish a validated modeling error
from a property weakened merely to pass. Report timeout, unknown, unreachable or
missing solver honestly.

When maintained reuse earns a project skill, include one reproducible rerun entry,
the mapping, bounds/assumptions, replay instructions, drift signal and relevant
change triggers. Use existing project dependency/version mechanisms instead of
building a new installer. Register through the project's own loader/catalog and
verify its effective path. Run the generated procedure cold, including the real
code mutation and restored baseline. A written but unexecuted procedure is draft.
