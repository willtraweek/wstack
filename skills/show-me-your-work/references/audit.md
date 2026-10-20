# Audit a run's trail

Read `handoff.md` and recent trail rows first. Follow evidence pointers relevant
to the claims being handed back. Load the whole trail only when that helps.

Use the host's scoped access to **this run's own transcript** if it provides it.
Hosts own transcripts; do not scan or glob other sessions or infer permission
from a nearby directory. If scoped transcript access is unavailable, say so and
audit against the run's artifacts, recorded command results and current state.
A predecessor's handoff is a lead, not proof that its checks remain valid.

Check that decisions happened, reported checks actually ran, and evidence shows
what the row claims at the relevant revision. Fill meaningful gaps, including a
pivot or discarded approach that shaped the result. Correct errors by appending
a row using `--supersedes <data-row-number>`. Row 1 is the first row after the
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

For cold pickup without the old state folder, use the task's shared evidence
index (ship's PR receipt when present) and current Git/forge state. Start a new
local run. Record the predecessor's external reference in the first trail row;
do not invent a local predecessor ID or treat the receipt as fresh authority.
