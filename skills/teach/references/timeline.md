# Optional GBrain learning-event write-back

Use only for an authorized brain-synced workspace with resolved GBrain routing.

### Learning-event write-back (optional)

When the workspace is brain-synced and gbrain is available, mirror real
learning events into the timeline only after a newly committed
`TEACH-RESULT`:

- Fire only when the result says `replayed: false`, `applied: true`, the
  assessment-record effect is `durable`, `graph_commit_state` is `durable` or
  `visible_durability_uncertain`, and `transitions` is non-empty. For those
  transitions, write `to: mastered` from any non-mastered status ("Mastered
  {label} in {Topic}") and `to: stalled` ("Stalled on {label} in {Topic}").
  Routine review passes report no transition and write nothing.
- Before any page or timeline operation, resolve the workspace through
  GBrain's normal routing rules and pin **one brain plus exactly one scalar source**
  for the entire write-back. Resolve the TOPIC-GRAPH page slug only
  inside that pinned pair; use the same scalar context for every read and
  write.
- The timeline parameter `source` is event provenance, not GBrain source
  routing. Under the pinned brain/source context, call `add_timeline_entry`
  with the TOPIC-GRAPH page slug, the result date, the deterministic summary
  above, and deterministic provenance
  `source: "teach:{attempt_id}:{node}:{from}-to-{to}"`. The stable prefix
  `teach:{attempt_id}:{node}` makes a retry idempotent even when graph
  durability was uncertain.
- Do not perform a caller-side read before an exact replay. GBrain already
  enforces uniqueness on `(page_id, date, summary, source)` and both engines
  use `ON CONFLICT ... DO NOTHING`; the deterministic call is idempotent.
- If semantic deduplication is ever needed (for example, display-label drift
  changes the summary for the same transition), any timeline read must use
  the same pinned brain and scalar source as the write. Never deduplicate from
  a federated timeline result.
- If the workspace brain cannot be resolved, exactly one source cannot be
  selected, the TOPIC-GRAPH slug is ambiguous in that source, or a federated
  MCP context cannot be narrowed to it, skip timeline write-back rather than
  guessing. Also skip when gbrain is unavailable. Workspace mastery tracking
  remains unaffected.
- Never write timeline entries for issuance, exact replay, recovery-only,
  effect-uncertain, projection-pending, projection-conflict, or
  inspection-required output. Replays always carry `transitions: []`.
