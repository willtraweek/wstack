# Foundational thinking

Choose data shapes and ownership around the task's actual access patterns and
invariants before scattering decisions across callers. Gather related domain
knowledge so later work can use one coherent interface. Prefer explicit local
code when an abstraction would only rename repetition.

Sequence shared prerequisites early when they concretely help subsequent steps:
an existing test harness, a required type or a real isolation boundary. Do not
build speculative infrastructure because it might help a future project. Consider
concurrent actors and separate their mutable state when possible. Each increment
should establish useful behavior or a necessary foundation, with checks that show
what it enables. See [Model the domain](model-the-domain.md).

Adapted from Lauren Tan's PStack `principle-foundational-thinking`; see [provenance](index.md#provenance).
