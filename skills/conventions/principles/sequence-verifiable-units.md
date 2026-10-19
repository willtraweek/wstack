# Sequence verifiable units

Choose increments that end in a state whose important claims can be checked.
Establish a baseline, make the coherent change and verify its boundary before
building on it. Localize failures while their cause is still close. For a planned
migration, a unit can span intermediate edits that the plan explicitly permits.

Order commits so the evidence is understandable: a regression demonstration and
repair, or an old-path removal followed by a simpler replacement. Follow the
actual branch and worktree contract. Do not rebase a lane or rewrite shared history
under a generic instruction to start from trunk. Required checks and delivery
policy determine what each commit must satisfy; the final outcome still needs its
full relevant verification.

Adapted from Lauren Tan's PStack `principle-sequence-verifiable-units`; see [provenance](index.md#provenance).
