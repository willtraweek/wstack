# Audit a run's trail

Read the two `.context` files and issue first, then relevant evidence/trail
rows. Follow evidence pointers relevant to the claims being handed back. Load
the whole trail only when that helps.

Use the host's scoped access to **this run's own transcript** if it provides it.
Hosts own transcripts; do not scan or glob other sessions or infer permission
from a nearby directory. If scoped transcript access is unavailable, say so and
audit against the run's artifacts, recorded command results and current state.
A predecessor's handoff is a lead, not proof that its checks remain valid.

Check that decisions happened, reported checks actually ran, and evidence shows
what the row claims at the relevant revision. Fill meaningful gaps, including a
pivot or discarded approach that shaped the result. Correct errors by appending
a row naming the superseded data-row number. Row 1 is the first row after the
header; row references stay stable because the trail is append-only.

Reuse an independent review only when it had access to this run's trail or its
claims and supporting evidence, covered the relevant changes, and has no later
change invalidating those findings. Record the reviewer identity and evidence
scope. A prior reviewer label alone establishes no coverage. A scoped review may
leave uncovered claims; audit those explicitly, obtaining further independent
review when the task warrants it and delegation is available and authorized.

Report unresolved weak evidence, skipped verification, risky choices, and gaps
that matter to trusting the result. Link specific rows and artifacts. If review
was unavailable, report that limitation; never label self-audit independent.

For cold pickup, use `.context/STATUS.md`, `.context/DECISIONS.md` and the issue,
then indexed evidence (including a PR receipt snapshot) and current Git/forge
state. Do not create another local resume store or treat a receipt as authority.
The orchestrator reads worker RESULT files, never worker transcripts.
