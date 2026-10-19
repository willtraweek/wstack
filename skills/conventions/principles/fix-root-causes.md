# Fix root causes

Reproduce the failure and trace actual state to the first incorrect decision or
missing handling. Instrument where evidence is missing. A symptom's location may
be far from the producer of the invalid state; persisted records deserve attention
when failure follows restart.

Ask whether the triggering state is legitimate. If it is, a guard, retry, timeout
or recovery path can be the correct fix. If it should never exist, masking it
leaves the fault intact. Verify the repair through observable behavior and check
for the same cause within the authorized scope. Report related out-of-scope work
without silently expanding the change. Preserve safety rationale until evidence
or replacement enforcement resolves it; a long comment is not proof of a defect.

Adapted from Lauren Tan's PStack `principle-fix-root-causes`; see [provenance](index.md#provenance).
