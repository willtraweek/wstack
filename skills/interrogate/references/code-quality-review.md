# Code quality lens

Adapted from Lauren Tan's PStack, MIT (see ../LICENSE.md).

Look for structural simplifications that remove unnecessary states, branches or
layers while preserving behavior. Prefer direct, legible implementation to thin
wrappers or mechanisms with no actual consumer. Trace scattered special cases to
their owning boundary and use existing canonical helpers when appropriate.

Flag growing tangles, unclear types/optionality, silent invariant fallbacks and
non-atomic related writes when they create a concrete maintenance or correctness
risk. Large files merit inspection of boundaries, not a universal line-count
blocker. Independent work can run concurrently only when ownership permits it.

Explain the cost and a practical improvement. A personal alternative, hypothetical
future reuse or discretionary style preference is not a supported defect. Keep
ambition proportional to the requested result and demonstrated complexity.
