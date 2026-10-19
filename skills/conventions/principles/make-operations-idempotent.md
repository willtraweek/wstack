# Make operations idempotent

Design repeated execution to converge on the intended state, including after a
partial prior attempt. Read actual state and apply the missing difference. Give
external effects stable identity or an explicit reconciliation path when duplicate
execution would matter.

Implement the state handling: atomic replacement for a file where appropriate,
exclusive ownership for shared writes, and evidence-based stale-lock recovery.
Atomic rename alone does not coordinate several writers or several files. Test
repeated success, relevant interruption points and ambiguous external outcomes.
Where exactly-once effects are unavailable, state the actual delivery guarantee
and safe recovery behavior. Prose saying that retries are safe is not evidence
that a duplicate charge, record or PR cannot occur.

Adapted from Lauren Tan's PStack `principle-make-operations-idempotent`; see [provenance](index.md#provenance).
