# Subtract before you add

Before adding machinery, identify complexity that the task can safely remove:
proven dead paths, duplicate decisions, obsolete adapters or redundant instructions.
Simplifying the relevant base can make the addition smaller and clearer. Keep
the evidence that the removed behavior is unnecessary or has been replaced.

A simplification mandate does not authorize deletion of unfamiliar, unproven dead
or unrelated behavior, skills or safeguards. Check consumers, compatibility and
operational constraints before cutting them. Avoid speculative validators and
abstractions, while retaining checks that enforce real boundaries. Remove a
reference with no useful content only after checking its callers. The measure is
a complete, simpler result, not the largest deletion count.

Adapted from Lauren Tan's PStack `principle-subtract-before-you-add`; see [provenance](index.md#provenance).
