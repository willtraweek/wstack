# Redesign from first principles

When a new requirement strains the existing design, consider what the design
would look like if that requirement had been present from the start. Read affected
callers and invariants, compare that shape to the current one, and identify the
smallest justified changes that remove awkward coordination.

Considering a clean design does not authorize a wholesale rewrite. Preserve
contracts and task scope, reuse settled decisions, and deliver coherent increments
with evidence. Propagate an accepted change through its relevant types, callers,
examples and documentation. Record broader opportunities separately when the
current task cannot justify their risk or cost. `architect` can provide a sketch
for a real unsettled design choice without taking implementation ownership.

Adapted from Lauren Tan's PStack `principle-redesign-from-first-principles`; see [provenance](index.md#provenance).
