# Model the domain

Use a structure that gathers real concepts and invariants instead of repeating
their assumptions across branches. A state machine can replace coordinated flags;
a union can express variants; an index or queue can reflect the actual access
pattern. Prefer modules that own domain knowledge over modules that merely split
execution into load, transform and save phases.

Compose with `domain-modeling` when shared terminology, glossary changes or
consequential decisions need a durable record. Do not force a model onto clear
local code. The structure should remove duplicated rules, invalid states,
lifecycle risk or tracing work. If it only adds indirection and speculative
generality, the existing code may already be the right model.

Adapted from Lauren Tan's PStack `principle-model-the-domain`; see [provenance](index.md#provenance).
