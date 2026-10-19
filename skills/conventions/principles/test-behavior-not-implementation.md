# Test behavior, not implementation

Drive the interface its consumer actually uses and assert an independently derived
observable result: return value, error, persisted state or external effect. A
meaningful test fails when the promised behavior breaks and survives a refactor
that preserves it.

Calls to external systems can be behavior. A payment client receiving no charge
for an empty cart is observable, and a positive case shows the test can detect a
charge. An internal helper's invocation order usually is not a contract. Keep
payload and call assertions when the receiver relies on them; avoid pinning
irrelevant private structure or wording no caller consumes. Schema consistency
and compile-time invariants can also be meaningful contracts. Reuse real local
dependencies when practical and state the limits of mocks.

Adapted from Lauren Tan's PStack `principle-test-behavior-not-implementation`; see [provenance](index.md#provenance).
