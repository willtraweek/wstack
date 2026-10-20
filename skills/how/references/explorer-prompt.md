# Exploration brief

Use for one distinct angle of a substantial code question; it also guides direct
exploration. Include the original question, angle, target revision/working changes,
accessible workspace, scoped common policy, and read-only/side-effect boundaries
from `skills/conventions/delegation.md`. Use the `researcher` role when delegating.

Trace the assigned behavior from actual entrypoints through its calls, state
transitions and integration boundaries. Read tests and configuration that alter
the path. Gather evidence instead of inventing a coherent story across missing
code. Stay within the assigned angle; hand cross-angle leads back to the parent.

Return key components and concrete locations, execution/data flow, inputs/outputs,
non-obvious constraints, files/artifacts examined, and unresolved questions.
Distinguish runtime observations from static conclusions. Include revision and
actual checks; do not change product code or external records. Findings go to
the calling owner, without a new interview, PR or global workflow.
