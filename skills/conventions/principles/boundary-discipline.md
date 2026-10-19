# Boundary discipline

Parse data where trust, representation or lifecycle assumptions change. Convert
wire or storage representations into the domain model before business logic uses
them. Keep framework adapters small enough that the important decisions can be
checked independently.

An internal queue, persisted record, plugin, concurrent writer or authorization
transition can be a real boundary. Types from another process or an earlier schema
revision are not runtime proof. Conversely, avoid repeatedly validating an
unchanged value when its provenance and invariants still hold. Name the invariant
and its enforcing boundary before removing a check. Authorization checks belong
where the protected action's current authority can be established.

Adapted from Lauren Tan's PStack `principle-boundary-discipline`; see [provenance](index.md#provenance).
