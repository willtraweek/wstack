# Build the lever

Build a small rerunnable tool when it makes substantial work faster, safer or
easier to verify. A codemod, query, generator or existing verification command can
let a reviewer reproduce the result. First understand a representative unit, then
check that the tool performs the intended transformation and is safe to rerun.

The useful artifact is the point. Do not create a script for every minor edit or
replace a clear direct check with a framework. Reuse an adequate existing tool.
Keep a new helper when its future consumer or audit value justifies maintenance.
Delegation is useful for judgment or distinct coverage; deterministic bulk work
usually needs one tool rather than several hand-applied copies.

Adapted from Lauren Tan's PStack `principle-build-the-lever`; see [provenance](index.md#provenance).
