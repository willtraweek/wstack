# Prove it works

Check the real output against the promised behavior. Run the affected operation,
read the resulting state or inspect the delivered artifact through its actual
consumer. A compile result, log link, screenshot timestamp or worker report can
support investigation without proving the claim by itself.

Bind evidence to the relevant revision or working changes, scope and environment.
State what was exercised and what remains untested; distinguish a mock from a
live result. Reuse evidence while those conditions remain valid and repeat checks
when changed claims invalidate it. A deterministic check is useful when it earns
its cost, but an artifact need not be created for a trivial observation. Diagnose
a failing observation before drawing a conclusion from it.

Adapted from Lauren Tan's PStack `principle-prove-it-works`; see [provenance](index.md#provenance).
