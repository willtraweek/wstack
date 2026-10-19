# Explain the number

Before acting on a measurement, establish what ran and what the number measures.
Preserve raw run evidence, revision, environment, workload, settings, trial count
and spread. Compare equivalent work with fair tuning and account for errors,
skips, caches and measurement overhead.

For performance, locate the observed limiter with a profile or counters and map
it to the work. A plausible bottleneck from reading source is a hypothesis. For
evals, confirm that every arm attempted the intended task and that scoring
captures a useful outcome. A faster result that omits work is not success. Report
uncertain attribution instead of turning one run into a general claim. Use
`benchmark-checklist` for a fuller measurement procedure when relevant.

Adapted from Lauren Tan's PStack `principle-explain-the-number`; see [provenance](index.md#provenance).
