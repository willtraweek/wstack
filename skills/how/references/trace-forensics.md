# Existing capture forensics

Use when the evidence already exists: trace, CPU profile, heap snapshot, spindump
or structured logs. Preserve the raw file and record its identity/hash, format,
capture interval and build/environment metadata. Analyze a copy. An existing
capture is a fixed dataset; do not overwrite it with a fresh run.

Choose a compatible parser/viewer from actual installed tools. Reduce large files
to a queryable representation in scratch (tables, indexed frames or focused parser
output); a database is useful only if it simplifies the analysis. Retain event IDs,
timestamps, units, sampling and dropped-event information. Do not dump the whole
capture into the main context or send private captures to external services.

Follow the relevant path: inclusive versus self CPU time and repeated stacks,
retainers to a GC root for a leak, wait reason/lock owner for a blocked thread,
or ordering between trace events. Map frames to the captured build's source and
symbols. Current source at another revision can misattribute a frame. If mapping
is unavailable, give the strongest bounded finding and name the gap.

Compare paired captures only when inputs, build differences and capture conditions
make the comparison meaningful. A difference can support a hypothesis but does
not alone prove causation. Without a discriminating comparison or other confirming
evidence, label the mechanism a hypothesis. Report alternative readings and capture
limits rather than rounding up to a diagnosis.

Return artifact identity/paths, format, reduced finding with event/frame/source
locations, confirmation evidence and unresolved checks. Product code stays unchanged
unless a repair was requested; return findings to the caller's existing task owner.
