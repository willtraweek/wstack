# Minimize reader load

Consider both what the reader must trace and what state they must remember.
Locate a value's source, the invariant that permits its use and the writers that
can change it. Narrow mutable scope and derive values rather than synchronizing
duplicated state when possible.

Keep an abstraction when it hides meaningful complexity or decisions. Collapse a
pass-through layer when learning it costs more than it saves. Wrapper count and
line count are clues, not quality scores; one caller can still justify a useful
module boundary. In documentation, connect the question to its answer without
forcing the reader to reconstruct missing conditions or decode compressed prose.
Prefer one stable name per concept and evidence near the claim it supports.

Adapted from Lauren Tan's PStack `principle-minimize-reader-load`; see [provenance](index.md#provenance).
