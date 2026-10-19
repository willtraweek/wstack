# Candidate brief

Supply the requested design, shared grounding, exact source revision/working
changes, owned output path and caller constraints through the conventions
delegation capsule. Ask for usage first, then types/signatures, state owners,
data flow, validation/error boundaries and a short rationale using
[rationale](rationale.md). The design must fit the same acceptance constraints as
every other arm; an assigned alternative approach may differ explicitly.

Keep candidates independent. State whether this is a sketch, disposable prototype
or authorized implementation. No production edits from a sketch-only child.
Include enough concrete access patterns to test the proposed data structures;
“add an index later” needs an identified requirement, not an automatic rejection.
Ask what happens on concurrent writes, retries and interruption when relevant.
Each output records its input identity, model, assumptions, tradeoffs and missing
evidence. Candidate claims remain subject to the parent's comparison and checks.
