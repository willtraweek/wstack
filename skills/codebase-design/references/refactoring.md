# Behavior-preserving refactoring

Adapted from Lauren Tan's PStack refactoring playbook at audit pin
`75fabace38ce507ee044546eaca64167c8c1e21b`.

Use this for a scoped structural change. Name the structure that becomes easier
to understand and the behavior/public contracts that must remain. A bug fix or
new feature changes behavior: distinguish it and verify its intended difference
rather than claiming equivalence.

1. Inspect callers, persisted representations, external integrations and relevant
   docs. Reuse adequate existing contract evidence. `how` can resolve unknown
   behavior when needed; it is not a required intake step.
2. Run a behavior pin before moving structure: existing focused tests, a meaningful
   characterization fixture, a baseline replay or an equivalence check. Typecheck
   and lint alone cannot prove unchanged runtime behavior. Use `tdd` when a missing
   behavior test is valuable; a characterization test starts green and must not
   be described as a reproduced bug. Record quirks separately from desired fixes.
3. State the target interface and why it reduces repeated knowledge, indirection
   or hidden state. Explore alternatives with `architect` only if the unresolved
   design warrants it. Crossing a function boundary alone is insufficient.
4. Move in small steps and keep the pin green. Delete only code demonstrated to be
   unnecessary within scope. One caller, apparent redundancy or a broad cleanup
   request is not proof of dead behavior. Keep authorization, persistence and
   concurrency checks that enforce real invariants.
5. For a coordinated internal migration, update callers, tests, string references,
   docs and examples, then remove the unused old API. Public or independently
   deployed clients may need a compatibility path and staged rollout; preserve
   that contract. A rename requires checking actual references, not just symbols.
6. Rerun the pin and affected repository checks. For a substantial reshape, compare
   old and new behavior on representative inputs or replay a recorded baseline.
   Use the relevant browser/runtime surface when the artifact's behavior needs it.

Replace tests only after showing which new checks cover each old meaningful
contract. Retain unique failure, authorization and boundary cases. A simplification
must lower actual reader effort somewhere without losing necessary behavior.

Return the structure changed, preserved contracts, before/after commands and
results, compatibility/deletion evidence and remaining gaps. Return to the task
owner; this reference does not open a PR, rebase someone else's branch or grant
permission for unrelated cleanup. `ship` owns requested PR completion.
