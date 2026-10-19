# Type system discipline

Use types to represent actual variants and invariants, distinguish semantic
primitives where confusion matters, and make unhandled variants visible. Prefer
a total signature to an assertion that an optional result cannot be absent.

Annotations and brands establish no runtime fact by themselves. Constructors and
schemas must validate what the named type claims, and mutable aliases can
invalidate a fact after creation. Derive transport representations from their
authoritative schemas, then convert into domain interfaces where meaning or
invariants differ. Do not reuse a generated wire type merely to avoid a domain
model. Check new trust and lifecycle boundaries as needed. Use
`typescript-best-practices` for concrete duration, indexed-array and transport
examples rather than overclaiming what a structural type can guarantee.

Adapted from Lauren Tan's PStack `principle-type-system-discipline`; see [provenance](index.md#provenance).
