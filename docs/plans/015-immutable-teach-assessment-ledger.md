# Plan 015: Make every applied assessment an immutable, replay-safe, recoverable ledger event

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. Do not update `plans/README.md` — the reviewer
> maintains the index.
>
> **Drift check (run first)**: this plan's evidence was recorded at
> `bb1c802f`, but implementation must start only after the corrected plan 011
> and plans 012–014 have landed. Run:
>
> ```bash
> git diff --stat bb1c802f..HEAD -- \
>   skills/teach/scripts/teach-graph.mjs \
>   skills/teach/SKILL.md \
>   skills/teach/TEACH-RESULT-FORMAT.md \
>   skills/teach/TOPIC-GRAPH-FORMAT.md \
>   test/teach-graph.test.ts
> ```
>
> Expected drift is the corrected plan 011 plus plans 012–014. Before editing,
> confirm all four prerequisite contracts listed under "Required starting
> state" below. Missing prerequisite behavior, unrelated drift in these paths,
> or a mismatch with those contracts is a STOP condition.

## Status

- **Status**: DONE — original commit `711da512`; effective replay `c12b19eb` on `codex/teach-improvements-ship` after rollback `a4d83a00`; follow-up append-only topology correction is included in this branch
- **Priority**: P1
- **Effort**: XL
- **Risk**: HIGH
- **Depends on**:
  - corrected `plans/011-teach-pull-integration.md` (must land first)
  - `plans/012-fail-closed-teach-state-boundary.md`
  - `plans/013-transactional-confined-teach-writes.md`
  - `plans/014-versioned-teach-graph-schema.md`
- **Category**: migration / correctness
- **Planned at**: commit `bb1c802f`, 2026-07-09

## Why this matters

At the planning commit, `result` mutates `TOPIC-GRAPH.md` every time the same
line is pasted. An exact replay therefore adds duplicate evidence, increments
counters again, and compounds review intervals. The graph keeps only a lossy
`last_result` string, so it also discards `closed_book`, `timed`, `hints`, the
full exercised/missed scope, provenance, and earlier attempts.

Plans 012–014 make one graph update valid, confined, atomic, and explicitly
versioned. This plan adds the remaining durable boundary: one immutable,
hash-chained record per applied assessment, a caller-issued identity, and a
write-ahead protocol that can finish a graph projection after a crash without
applying the attempt twice. It deliberately does not change mastery math.

## Current state

### Evidence at `bb1c802f`

`skills/teach/scripts/teach-graph.mjs:429-465` parses a result with no stable
attempt identity or provenance:

```js
export function parseResult(line) {
  if (!line.startsWith('TEACH-RESULT ')) throw new Error('result line must start with TEACH-RESULT');
  const fields = {};
  // ... tokens are parsed into fields ...
  const required = ['node', 'score', 'mode', 'closed_book', 'timed', 'missed', 'exercised', 'hints', 'date'];
  // ...
  return {
    raw: line,
    node: fields.node,
    correct,
    total,
    mode: fields.mode,
    closed_book: fields.closed_book === 'true',
    timed: fields.timed === 'true',
    missed: parseIds(fields.missed),
    exercised: parseIds(fields.exercised),
    hints,
    date: fields.date,
  };
}
```

`skills/teach/scripts/teach-graph.mjs:494-528` mutates the graph directly and
returns no identity that can distinguish a new attempt from a replay:

```js
export function applyResult(graph, result) {
  // validation omitted
  const pass = result.correct / result.total >= 0.8 && result.closed_book && result.hints === 0;
  node.evidence.push(`result:${result.date}:${result.mode}:${result.correct}/${result.total}`);
  if (pass) applySuccess(node, result, 2);
  else applyFailure(node, result, 'failed target mastery gate');
  // implicit-credit / missed-subskill mutation omitted
  return { pass, updated_node: node.id };
}
```

`skills/teach/scripts/teach-graph.mjs:631-636` immediately rewrites the graph;
there is no durable evidence between state calculation and replacement:

```js
if (command === 'result') {
  const line = options.positional.join(' ');
  const parsed = parseResult(line);
  const applied = applyResult(loaded.graph, parsed);
  saveGraph(loaded);
  console.log(JSON.stringify({ ok: true, ...applied, frontier: computeFrontier(loaded.graph, workspace, today) }, null, 2));
  return;
}
```

`skills/teach/TEACH-RESULT-FORMAT.md:9-17` documents the same identity-free
line:

```text
TEACH-RESULT node=<id> score=<correct>/<total> mode=<lesson|review|quiz> closed_book=<true|false> timed=<true|false> missed=<ids> exercised=<ids> hints=<n> date=<YYYY-MM-DD>
```

The current test harness already has the right shape for this work:
`test/teach-graph.test.ts:46-63` creates disposable workspaces and invokes the
real CLI, while the tests at lines 480–500 snapshot the graph and prove a
rejected result does not mutate it. Extend those helpers and conventions;
do not create a second test harness.

### Required starting state after the prerequisite plans

Do **not** implement this plan directly on `bb1c802f`. The live tree must first
provide all of these contracts:

1. Corrected plan 011: `applyResult` reports deterministic
   `{ node, from, to }` transitions, and routine review passes report an empty
   transition list.
2. Plan 012: exactly-one-YAML-block and raw graph-schema validation, complete
   TEACH-RESULT topology validation, a duplicate-free mutation scope, and the
   invariant that every rejected result leaves graph bytes unchanged.
3. Plan 013: one workspace lock around read/validate/write, symlink-safe
   confinement, durable same-directory atomic replacement, explicit graph
   `commit_state`, no automatic stale-lock removal, and failure-injection
   tests. Reuse these helpers; do not add a competing lock or graph writer.
4. Plan 014: `schema_version: 1`, a sequential migration registry, explicit
   `migrate --dry-run`, refusal of unsupported/future schemas, and no implicit
   migration inside mutating commands.

The repository patterns to follow are references, not new dependencies:

- `src/core/schema-pack/mutate.ts:1-31,261-281` — validate under a lock, write
  and `fsync` a temporary file, then atomically rename; the original remains
  intact on failure.
- `src/core/schema-pack/pack-lock.ts:8-25,136-146` — acquire with `openSync(...,
  'wx')` (`O_CREAT|O_EXCL`) rather than check-then-write.
- `src/core/path-confine.ts:25-47,96-120` — resolve existing paths and the
  deepest existing ancestor of new write targets before containment checks.

Keep the teach helper portable: Node builtins only. Do not import from `src/`
or introduce an npm dependency.

## Target invariants and data contract

These are requirements, not suggestions. If an implementation detail cannot
preserve all of them, stop and report.

### Attempt issuance and identity

- Add an `issue-attempt` command that uses `randomUUID()` from `node:crypto`
  and emits a canonical lower-case UUID v4 before an assessment is delivered.
- A static lesson/quiz or in-chat assessment embeds that issued ID in its
  eventual result line as `attempt_id=<uuid>`.
- Issuance is durable, not advisory. While holding plan 013's workspace lock,
  `issue-attempt` creates one immutable reservation bound to the target node,
  mode, and intended provenance. It retries UUID generation on the
  astronomically unlikely filename/ledger collision. Only a durable effect
  receipt makes the attempt ready for delivery; a visible-uncertain receipt
  returns `attempt_ready: false` and no usable result prefix.
- `parseResult` requires and validates `attempt_id`; `result` never generates,
  repairs, substitutes, or defaults it at apply time.
- A new result must present an existing valid reservation whose target, mode,
  and provenance exactly match. A syntactically valid but unreserved/fabricated
  UUID fails without graph or assessment-record writes.
- Every real retake receives a new ID. Re-pasting the same result retains the
  original ID and is a replay.
- Add `provenance=<in-chat|workspace-relative-artifact-path>` to the line. It
  is part of the canonical result payload.

The v2 line is:

```text
TEACH-RESULT attempt_id=<uuid-v4> node=<id> score=<correct>/<total> mode=<lesson|review|quiz> closed_book=<true|false> timed=<true|false> missed=<ids> exercised=<ids> hints=<n> date=<YYYY-MM-DD> provenance=<in-chat|relative-path>
```

Legacy lines without `attempt_id` or `provenance`, and lines with an
unreserved ID, fail with a paste-ready message explaining that identity must
be issued before an attempt. There is no "accept once" compatibility bypass.

### Workspace layout

Use one confined, non-symlink directory:

```text
<workspace>/assessment-ledger/
  issued/
    550e8400-e29b-41d4-a716-446655440000.json
  000000000001-legacy-baseline.json
  000000000002-550e8400-e29b-41d4-a716-446655440000.json
```

- Reservation files use `issued/<attempt_id>.json`; they are immutable but do
  not consume the assessment sequence or graph cursor because issuance has no
  mastery projection.
- Sequence numbers are 12-digit, zero-padded, contiguous, and assigned while
  holding plan 013's workspace lock.
- Assessment records use `<sequence>-<attempt_id>.json`.
- A migrated v1 workspace has one sequence-1 `legacy_baseline` genesis record;
  its first assessment is sequence 2.
- A workspace created directly at v2 begins with cursor 0/head `null`; its
  first assessment is sequence 1. Do not create a fake baseline for new state.
- Final reservation and record files are regular, non-symlink, single-link
  (`nlink === 1`), read-only files. Application code never edits, replaces, or
  deletes an existing final file. The temporary hard link used during
  publication must be removed before the transaction proceeds.

### Graph schema v2

Extend plan 014's schema through its migration registry:

```yaml
schema_version: 2
ledger_cursor: 2
ledger_head_hash: "<64 lower-case hex SHA-256>"
nodes:
  # existing node schema and order remain unchanged
```

- `ledger_cursor` is the highest record sequence projected into the graph.
- `ledger_head_hash` is that record's `record_hash` (`null` only at cursor 0).
- These fields are projection metadata, not assessment history. The immutable
  files are the evidence source.
- Hash semantic graph state with `ledger_cursor` and `ledger_head_hash`
  omitted. This avoids a circular dependency: the record hash becomes the
  graph head, so a record cannot also include a hash of graph bytes containing
  that same head.

### Issued-reservation schema

Every file under `assessment-ledger/issued/` has this exact canonical JSON
shape; no key is optional and unknown keys are rejected:

```json
{
  "reservation_schema": "teach.attempt-reservation.v1",
  "attempt_id": "550e8400-e29b-41d4-a716-446655440000",
  "issued_at": "2026-07-09T18:10:00.000Z",
  "target_node": "advanced",
  "mode": "lesson",
  "provenance": "lessons/0001-advanced.html",
  "graph_at_issue": {
    "schema_version": 2,
    "ledger_cursor": 1,
    "ledger_head_hash": "<64 lower-case hex SHA-256, or null at cursor 0>"
  },
  "reservation_hash": "<SHA-256 of this canonical object without reservation_hash>"
}
```

Cross-field invariants: filename stem equals `attempt_id`; UUID is canonical
lower-case v4; `issued_at` is a valid UTC ISO instant; mode is one of the three
TEACH-RESULT modes; target exists at issuance; provenance is `in-chat` or a
lexically safe workspace-relative path; graph cursor/head obey the v2 graph
invariant. `graph_at_issue` is audit context, not a promise that state cannot
change before submission. Reservations are not in the assessment hash chain,
but every assessment record stores and verifies its reservation hash.

### Assessment record schema

Create `skills/teach/ASSESSMENT-LEDGER-FORMAT.md` and implement a strict
validator for `ledger_schema: "teach.assessment.v1"`. An assessment record must
contain, at minimum:

```json
{
  "ledger_schema": "teach.assessment.v1",
  "kind": "assessment",
  "sequence": 2,
  "attempt_id": "550e8400-e29b-41d4-a716-446655440000",
  "recorded_at": "2026-07-09T18:12:34.567Z",
  "assessment_date": "2026-07-09",
  "raw_result": "TEACH-RESULT ...",
  "canonical_result": {
    "attempt_id": "...",
    "node": "advanced",
    "correct": 4,
    "total": 5,
    "mode": "lesson",
    "closed_book": true,
    "timed": false,
    "missed": [],
    "exercised": ["basics"],
    "hints": 0,
    "date": "2026-07-09",
    "provenance": "lessons/0001-advanced.html"
  },
  "result_sha256": "<sha256 of canonical_result>",
  "reservation_hash": "<hash of the matching immutable issued reservation>",
  "provenance": {
    "kind": "artifact",
    "path": "lessons/0001-advanced.html",
    "sha256": "<sha256 of exact file bytes>",
    "size_bytes": 1234
  },
  "graph": {
    "schema_version": 2,
    "file_sha256_before": "<sha256 of exact TOPIC-GRAPH.md bytes>",
    "state_sha256_before": "<semantic graph hash before>",
    "state_sha256_after": "<semantic graph hash after>"
  },
  "mutation_scope": ["advanced", "basics"],
  "nodes_before": [{ "id": "advanced" }],
  "nodes_after": [{ "id": "advanced" }],
  "outcome": {
    "pass": true,
    "updated_node": "advanced",
    "transitions": [{ "node": "advanced", "from": "untaught", "to": "mastered" }]
  },
  "previous_hash": "<prior record hash, or null for genesis>",
  "record_hash": "<this record hash>"
}
```

The abbreviated node objects above are illustrative; records store complete
pre/post snapshots for every node in `mutation_scope`, in that scope's stable
order. `in-chat` provenance is encoded as `{ "kind": "in_chat" }` and has no
invented file hash.

Canonical JSON recursively sorts object keys, preserves array order, uses no
insignificant whitespace, and hashes UTF-8 bytes with SHA-256. Compute
`record_hash` over the complete canonical record except the `record_hash`
property itself. Each record includes the preceding record's exact hash.
This detects accidental corruption and broken history; it is not a signed
authenticity guarantee and must not be documented as one.

### Legacy-baseline record schema

The v1-to-v2 migration publishes exactly this immutable sequence-1 record. No
key is optional; unknown keys are rejected:

```json
{
  "ledger_schema": "teach.assessment.v1",
  "kind": "legacy_baseline",
  "sequence": 1,
  "recorded_at": "2026-07-09T18:12:34.567Z",
  "migration": {
    "from_graph_schema": 1,
    "to_graph_schema": 2,
    "source_file_sha256": "<SHA-256 of exact persisted v1 TOPIC-GRAPH.md bytes>"
  },
  "graph": {
    "source_snapshot": {
      "schema_version": 1,
      "nodes": ["<complete normalized nodes in graph order>"]
    },
    "source_state_sha256": "<semantic hash of source_snapshot>",
    "target_state_sha256": "<semantic hash after schema 2, excluding cursor/head>"
  },
  "chronology_floors": [
    {
      "node": "advanced",
      "date": "2026-07-08",
      "source": "last_result"
    }
  ],
  "previous_hash": null,
  "record_hash": "<SHA-256 of this canonical object without record_hash>"
}
```

For `chronology_floors`, emit exactly one entry per source node in source graph
order. `node` must equal that node's ID. `date` is `YYYY-MM-DD` or null, and
`source` is exactly `last_result`, `last_success`, or `none`; select the first
valid date prefix from `last_result`, otherwise valid `last_success`, otherwise
`date: null, source: none`. The filename is exactly
`000000000001-legacy-baseline.json`; sequence is 1; previous hash is null; the
source snapshot/version/file hash must match the persisted locked v1 graph;
the target semantic hash uses identical nodes at schema 2 with cursor/head
excluded. A baseline has no attempt ID, reservation, result, provenance, or
outcome fields. Compute `record_hash` with the same canonical-JSON rule as an
assessment record.

### Replay and collision behavior

While holding the workspace lock, verify the full ledger before any mutation:

- Parse and syntactically validate the exact result fields, then canonicalize
  them to compute `result_sha256`. Perform attempt-ID replay/collision lookup
  at that point, before plan 012's graph-dependent topology/mode/eligibility
  validation. A legitimate old lesson commonly targets a node that is now
  mastered and therefore no longer lesson-eligible; that must not prevent its
  exact replay from being recognized.
- If `attempt_id` is absent from assessment records, require a valid immutable
  reservation with matching target/mode/provenance, then continue as a new
  attempt.
- If it exists and `result_sha256` matches, return a replay result without
  validating current artifact existence, appending a record, changing the
  graph, or emitting new transitions. The original ledger already preserves
  the artifact hash captured at first application.
- If it exists and `result_sha256` differs, fail with an attempt-ID collision.
  No files change.
- Check replay/collision **before** new-attempt chronology checks. An old exact
  replay remains an idempotent no-op even after newer attempts exist.

Replay JSON must include at least:

```json
{
  "ok": true,
  "replayed": true,
  "attempt_id": "...",
  "sequence": 2,
  "record_hash": "...",
  "pass": true,
  "updated_node": "advanced",
  "transitions": []
}
```

Returning `transitions: []` is load-bearing: plan 011's optional timeline
write-back must not fire again for a replay.

### Chronology policy

For a **new** attempt:

- Compare `result.date` with `todayString(new Date())`, the actual local
  wall-clock calendar date. Reject a future assessment date.
- The existing `--today` option may control frontier display in command
  output, but it must never authorize a future assessment.
- Reject a date older than the latest committed assessment date for **any**
  node in the unique mutation scope. Same-day attempts are legal and are
  ordered by ledger sequence.
- Derive latest dates from verified assessment records. For the migrated
  baseline, seed a per-node chronology floor from a valid date prefix in
  `last_result`, falling back to `last_success`, otherwise `null`.
- Reject out-of-order backfill with an explicit "rebuild/import required"
  message. Do not silently recalculate later intervals or rewrite history.

### Provenance policy

- `provenance=in-chat` is the only non-file sentinel.
- Every other value is a normalized workspace-relative path. Reject absolute
  paths, `..`, control characters, backslashes, missing paths, directories,
  final-component symlinks, and an intermediate symlink that escapes the
  canonical workspace.
- Use plan 013's confinement helper and re-check immediately before reading.
- Hash the exact artifact bytes and store size + SHA-256 in the new record.
- `issue-attempt` may validate an intended artifact path lexically before the
  artifact exists; `result` must require the final regular file and perform
  realpath/lstat confinement before committing.

### Commit-state planes and transaction effect hook

Plan 013's `commit_state` describes only `TOPIC-GRAPH.md`. This plan adds a
second independently durable plane for an issued reservation, assessment
record, or legacy baseline. Multi-plane CLI output renames the plan-013 field
to `graph_commit_state` and reports an optional effect receipt. After this plan,
`issue-attempt`, `result`, recovery, and every `migrate` stage use that graph-
namespaced field (including dry-run or v0→v1 stages with no effect); do not emit
both names in one response.

```json
{
  "graph_commit_state": "not_written|durable|visible_durability_uncertain",
  "effect": {
    "kind": "reservation|assessment_record|legacy_baseline",
    "commit_state": "not_written|durable|visible_durability_uncertain",
    "path": "<workspace-relative-final-path>",
    "sha256": "<SHA-256 of exact canonical effect bytes>",
    "warning": "<optional>"
  }
}
```

Extend plan 013's existing mutator envelope once, rather than adding a second
lock or writer:

```js
{
  value,
  write,
  graph?,
  beforeCommit?: {
    expected: { kind, path, bytes, sha256 },
    publish: (privateExpected) => (
      { status: 'ok', effect } |
      { status: 'pending', effect, error } |
      { status: 'inspection', expected, observed, error }
    )
  }
}
```

`beforeCommit` is the sole production effect hook and is invoked at most once;
the transaction never auto-retries it. Before the hook is installed, compute
and validate immutable expected effect bytes plus kind, final path, and SHA-256.
The hook may publish only that descriptor and may not mutate the loaded or
candidate graph. `write: false + beforeCommit` is permitted only for reservation
issuance; assessment/baseline effects require `write: true`.

Immediately before invocation, re-run plan 013's lock, canonical workspace,
and original graph device/inode/mode/raw-hash checks. For `write: true`, invoke
only after the graph candidate is fully serialized, reparsed, validated, and
fsynced to its owned temp. For `write: false` issuance, invoke after all locked
validation and the same original-graph check. Recheck lock/workspace/original
graph immediately afterward and again before graph rename. Upgrade the final
graph-temp fence to re-read its held descriptor and require exact candidate
bytes/SHA-256/mode/size immediately before rename; inode identity alone cannot
protect ledger-to-projection consistency after hooks.

The transaction validates `beforeCommit.expected` before any effect runs:
copy the byte buffer, recompute and match SHA-256, validate kind/path, and keep
that private copy-fenced descriptor so later caller mutation cannot change the
publication contract. Pass a separate publisher copy as needed; never expose
the transaction's private Buffer/value to fault hooks or caller-owned objects.
The publisher's return is not self-attesting: the transaction compares returned
kind/path/SHA-256/state to its private expected descriptor. `bytes` never enter
public JSON.

The publisher returns a discriminated union, never an ambiguous bare result:

```js
{ status: 'ok', effect }
// or, only after a final name became visible:
{ status: 'pending', effect, error: { code, message } }
// or, after publication when no truthful exact-content receipt can be made:
{
  status: 'inspection',
  expected: { kind, path, sha256 },
  observed: { final_visible, sha256 },
  error: { code, message }
}
```

`error` is a stable JSON-serializable code/message object, never a raw `Error`.
Post-link normalization is total even for arbitrary thrown values, proxies, or
throwing `code`/`message` getters; fixed fallbacks must still return the pending
receipt rather than letting normalization throw.
The publisher may throw normally only before the final link, after cleaning its owned
temp. The publisher catches every post-link I/O fault and every post-effect
test-hook fault and converts it to `status: 'pending'` with the exact
visible-uncertain or durable receipt. The transaction validates that the
receipt matches the expected kind/path/content hash; it never infers effect
state from an exception message. Keep plan 013's `beforeRename` test hook
separate and internal.

`status: 'inspection'` is the mandatory post-link escape hatch when the final
path is absent, unreadable, or has bytes/hash that do not match the private
expected descriptor. It is not an effect receipt and must not contain `bytes`
or claim the expected SHA-256 as observed. `observed.sha256` is the safely
re-read lower-case SHA-256 when available and `null` otherwise;
`final_visible` reports only the current fenced observation. This branch is
always JSON-safe, sets inspection/verification required, leaves the graph
unchanged, and never permits projection or an automatic retry. The immutable
final path is never unlinked or repaired automatically. A transaction wrapper
that detects a malformed/mismatched publisher receipt performs the same
independent observation and returns this branch instead of throwing a generic
error after publication.

If an effect is required, graph rename may proceed only after the receipt says
`durable`. A failure before the final effect name becomes visible is an
ordinary no-publication failure. A record/baseline effect that is visible but
not directory-durable returns `visible_durability_uncertain`; discard only the
owned graph temp, leave the graph unchanged, and return
`projection_pending: true`, `verification_required: true`,
`retry_required: false`. Issuance has no projection: its corresponding outcome
is `effect_pending: true`, `projection_pending: false`,
`attempt_ready: false`.

After a durable record/baseline effect, classify a later pre-rename failure by
what is durably distinguishable. A safely re-read raw-byte or semantic pre-state
hash mismatch is `projection_conflict: true`, `projection_pending: false`,
`retry_required: false`, and requires operator rebuild/import; persisted
recovery checks cannot accept it. Inode-only replacement, chmod, workspace
identity loss, or lock ownership loss is not a durable conflict marker. Preserve
the effect and return structured `projection_pending`/inspection metadata; a
later safely locked invocation may recover only if the persisted raw+semantic
pre-state checks then match, preserving the then-current file mode. Do not store
or trust inode identity across backup/restore. A durable reservation followed
by lock/workspace/graph loss is likewise not ready: return
`attempt_ready: false`, `effect_pending: true`, and require inspection. The tiny
same-user path race during path-based effect publication is the same residual
boundary documented in plan 013. A graph rename that has happened uses plan 013's normal
durable/visible-uncertain semantics and is never converted into a retryable
error. Namespace its optional warning as `graph_durability_warning`; keep
effect warnings inside `effect.warning`.

Required operation outcomes:

| Operation | Effect state | Graph state | Required output/action |
|---|---|---|---|
| `issue-attempt` success | reservation durable | not_written | `attempt_ready: true`; usable result prefix |
| `issue-attempt` post-link uncertainty or post-effect identity loss | reservation visible uncertain or durable | not_written | `attempt_ready: false`, `effect_pending: true`, `projection_pending: false`; omit usable prefix |
| `issue-attempt` final missing/unreadable/content mismatch | no valid receipt; structured inspection observation | not_written | `attempt_ready: false`, inspection + verification required, no usable prefix or automatic retry |
| exact result replay | existing record durable | not_written | `replayed: true`, `applied: false`, no mutation |
| new result success | record durable | durable | `replayed: false`, `applied: true` |
| new result graph durability uncertainty | record durable | visible uncertain | applied/visible success, warning, no blind retry |
| record visible uncertainty | record visible uncertain | not_written | projection pending; no graph projection |
| record/baseline final missing/unreadable/content mismatch | no valid receipt; structured inspection observation | not_written | graph unchanged, projection disabled, inspection + verification required, no automatic retry |
| durable record + pre-rename failure | record durable | not_written | projection pending; later locked recovery |
| durable record + post-effect raw/semantic mismatch | record durable | not_written | `projection_conflict: true`; fail closed for rebuild/import |
| durable record + identity/mode/lock loss only | record durable | not_written | projection pending + inspection; later locked recovery still requires persisted pre-state match |
| recovery success | existing record durable | durable | recovery-only; incoming attempt unconsumed and may be retried |
| recovery graph durability uncertainty | existing record durable | visible uncertain | recovery visible; verification required; incoming attempt must not yet be retried |
| stale workspace lock | no new effect | not_written | `TEACH_LOCK_STALE`; zero helper cleanup/recovery |

Pin `ok` semantics: `ok: true` means the requested operation is terminally
usable/visible (ready issuance, exact replay, applied new result, or visible
recovery), even when a visible graph carries durability uncertainty.
Effect-pending, structured inspection, projection-pending,
projection-conflict, and not-ready issuance return `ok: false` with a stable
code plus the structured receipt/observation/flags; the CLI exits nonzero but
must not reduce them to a generic retryable error. Stale lock remains plan
013's nonzero `TEACH_LOCK_STALE` error.

`verify-ledger` is read-only. It reports observable temp/final/pending shapes
and any receipt from the current invocation, but it cannot reconstruct whether
a historic final-only directory entry was fsynced and cannot promote it to
durable. Only a later successfully locked mutating reconciliation may reopen
and fsync the relevant `issued/`, ledger, or workspace directory before
treating a visible reservation/record/baseline/graph as durable.

### Write-ahead publication and recovery protocol

The result transaction runs entirely under plan 013's workspace lock:

1. Load the locked v2 graph snapshot first. Scan recognized hard-link temps
   without mutating. Verify all existing final reservations/records and the
   chain while excluding only those recognized temps. Validate at most one
   temp against that verified context and expected final name: an assessment
   must be exactly cursor+1, previous-head/reservation/raw/semantic-pre-state
   compatible; a baseline must match exact persisted v1 bytes; a reservation
   must match its loaded target/mode/provenance/audit graph. Only then complete
   publication/cleanup, and finally reload/reverify the full ledger. A merely
   shape-valid or stale temp is never promoted.
2. If exactly one valid record exists at `ledger_cursor + 1`, recover only that
   record in this transaction. Do not fully parse, reserve, publish, or apply
   the incoming attempt. A narrow pure `peekAttemptId(raw)` may scan for exactly
   one canonical `attempt_id` token solely to report the unconsumed input; it
   returns null/omits the field for missing, duplicate, or malformed IDs and
   never blocks recovery. Durable graph recovery returns
   `{ recovered: true, retry_required: true, verification_required: false,
   not_processed_attempt_id, transitions: [] }`. If graph commit is visible-
   uncertain, return `retry_required: false`, `verification_required: true`,
   and preserve `not_processed_attempt_id`; do not advise resubmission yet.
3. When no pending record exists, parse/syntactically validate/canonicalize the
   result and handle replay/collision before evaluating it against current
   graph state.
4. For a new attempt only, run plan 012's topology/mode/eligibility boundary,
   then validate chronology and provenance.
5. Clone the graph, call the existing validated `applyResult` once, and build
   complete pre/post snapshots plus semantic before/after hashes. Do not
   mutate the loaded graph while preparing the record.
6. Return the fully validated graph candidate plus one `beforeCommit` effect
   hook to the extended plan-013 transaction primitive.
7. After that primitive has flushed its graph temp, the hook creates and
   returns the immutable assessment-record receipt.
8. Only a durable receipt permits the primitive to recheck original graph and
   lock identity and atomically replace the graph with projected state plus
   cursor/head.
9. Emit success JSON with both state planes; never infer one plane from the
   other.

For step 7, a direct `openSync(final, 'wx')` followed by writes is insufficient:
a crash can leave a partial final file. Instead, create a confined unique temp
file with `wx`, write it completely, set the temp inode read-only, and `fsync`
it before publication. Keep that descriptor open and retain bigint
`fstat` device/inode. Immediately before `linkSync`, require confined
`lstat(temp)` to match the held descriptor, recheck the opened parent-directory
path against its held descriptor/inode, re-read the held inode and require
exact expected bytes/SHA-256/read-only mode/size, and require the final path to be
absent. Any pre-link test hook runs before these final checks, never between
them and `linkSync`. Hard-link the temp path to the final name (atomic no-overwrite), then
require confined `lstat(final)` to match the held descriptor before any receipt
may say the effect is visible. Close only after link verification. Cleanup may
unlink only the temp path while it still matches the held inode. The immutable
final path is never unlinked by application cleanup; it is only inspected and
fenced. A surprising different final inode is fail-closed
collision/corruption, never success.

After link verification, `fsync` the directory, remove the temp link, and
`fsync` the directory again. Reverify final path == held temp inode after any
post-link hook and immediately before removing the temp link; on mismatch,
preserve the owned temp as the only remaining recovery evidence and fail
closed. Re-read and hash the final no-follow inode after the last fault hook and
before returning a durable receipt; inode/mode/link-count checks alone cannot
attest the receipt's expected content hash. The verified final link is the effect publication
point. Any failure before it means `not_written`; any failure after it but
before both required directory flushes means
`visible_durability_uncertain`, even if final bytes are readable. The effect
receipt includes expected content hash. Keep bigint observed device/inode in a
private in-process fencing receipt; public CLI JSON either omits it or renders
decimal strings, because canonical JSON rejects bigint and `JSON.stringify`
cannot encode it. Persistent validation trusts bytes/hash/chain, not inode
stability across backup/restore. Never project the graph from an uncertain
receipt. Node has no fd-relative conditional hard-link operation, so document
the same residual same-user hostile-directory race as plan 013. If this
platform/filesystem cannot provide atomic no-overwrite publication, STOP; do
not fall back to an overwriting rename.

Before strict final-file `nlink === 1` verification, a locked reconciliation
pass handles only recognized confined effect temps:

- final absent + one valid temp: validate it and complete publication;
- final + temp naming the same inode: fsync the directory, unlink the temp,
  fsync again, then validate the final;
- final present + temp absent: validate final bytes/hash and fsync its directory
  before promoting an earlier uncertain observation to durable;
- mismatched inode, multiple candidates, malformed temp, or conflicting final:
  fail closed without deleting anything.

Require the link topology too: temp-only/final-absent must have `nlink === 1`;
final+same-temp must have exactly the expected two links before cleanup. Every
reservation's `graph_at_issue` cursor/head must name a verified **projected**
ledger-chain prefix at or before the current graph cursor, never an unprojected
pending record.

Only after that pass require final records to be read-only regular non-symlinks
with one link. An identical existing final at the expected name is pending
recovery when graph cursor is behind, replay/no-op when cursor/head match, and
collision/corruption when bytes/hash or chain position differ. Never recreate
or overwrite it.

When first creating `assessment-ledger/` or its `issued/` child, create it with
mode `0o700`, verify it is a confined regular directory and not a symlink, then
fsync its parent directory before publishing files inside it. Fsync the ledger
directory after every final-link creation/removal. A later mutating invocation
also preflight-fsyncs the already-existing parent directories before
publication so it can settle a prior mkdir/parent-fsync failure; existence alone
is not proof that a directory entry is durable. Recheck held parent-directory
identity before and after every path-based mkdir and its parent fsync, prove the
opened child's current dirname is that held parent inode, and recheck the full
root→ledger→issued chain before publication. Apply the same fences around every
path-based link/unlink/fsync phase. Directory
creation is part of the write-ahead durability boundary, not an unflushed setup
detail.

Recovery accepts only one shape: ledger sequence is exactly cursor + 1,
`previous_hash` equals the graph head, the current raw graph hash equals the
record's `file_sha256_before`, and current semantic state equals
`state_sha256_before`. Apply the record's stored full `nodes_after` snapshots,
verify `state_sha256_after`, set cursor/head, and use plan 013's atomic graph
replacement. Never rerun mastery math during recovery. More than one pending
record, a cursor ahead of the ledger, a gap, a hash mismatch, or a pre-state
mismatch is corruption and must fail closed.

Actual process-death recovery has two gates. A killed holder leaves plan 013's
lock; the first invocation must return `TEACH_LOCK_STALE` and perform zero
lock/temp/effect/graph cleanup. An operator inspects and explicitly removes
that known stale lock outside the helper. Only a subsequent successfully
locked invocation may reconcile effect temps/finals and project exactly once.
A test hook that throws after effect publication is not a crash simulation: it
exercises structured pending output while normal `finally` releases the lock.
Keep both tests.

The crash windows are therefore:

- before final effect link: graph unchanged; a recognized temp is reconciled
  only after a later lock is safely acquired;
- after final link but before effect durability: graph unchanged, effect
  visible-uncertain, verification/reconciliation required;
- after durable record but before graph replacement: exactly one pending
  record is projected once after the stale-lock gate, if any, is cleared;
- after graph replacement but before CLI output: the exact attempt-ID retry
  first revalidates/fsyncs state as needed, then returns `replayed: true`
  without another mastery mutation.

## Commands you will need

Run commands from the repository root.

| Purpose | Command | Expected on success |
|---|---|---|
| Prerequisite teach baseline | `bun test test/teach-graph.test.ts > /tmp/plan015_teach_before.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/plan015_teach_before.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/plan015_typecheck.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/plan015_typecheck.txt` | `EXIT=0` |
| Teach tests | `bun test test/teach-graph.test.ts > /tmp/plan015_teach.txt 2>&1; echo "EXIT=$?"; tail -30 /tmp/plan015_teach.txt` | `EXIT=0`, 0 fail |
| Skill conformance | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts > /tmp/plan015_conformance.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/plan015_conformance.txt` | `EXIT=0` |
| Resolver integrity | `bun src/cli.ts check-resolvable --strict --skills-dir skills/` | exit 0 |
| Diff hygiene | `git diff --check` | exit 0, no output |

Do not run the full E2E/database suite for this plan; the implementation is a
Node-builtins-only workspace helper and has no database path.

## Scope

**In scope** (the only files the executor may modify/create):

- `skills/teach/scripts/teach-graph.mjs`
- `skills/teach/SKILL.md`
- `skills/teach/TEACH-RESULT-FORMAT.md`
- `skills/teach/TOPIC-GRAPH-FORMAT.md`
- `skills/teach/ASSESSMENT-LEDGER-FORMAT.md` (new)
- `test/teach-graph.test.ts`

**Out of scope** (do NOT touch):

- Anything under `src/`; the existing files named above are design exemplars,
  not imports or edit targets.
- `plans/README.md` or any other plan.
- `skills/RESOLVER.md`, `skills/teach/routing-eval.jsonl`, or any other
  skill's routing fixtures.
- `skills/manifest.json`; the skill description and triggers do not change.
- `STATUS-FORMAT.md` or automatic `STATUS.md` projection.
- A standalone lesson/quiz artifact validator or HTML generator rewrite.
- The `writes_pages: false` frontmatter decision.
- Review-interval/multipliers, pass threshold, mastery rules, or adaptive
  spacing.
- An out-of-order import/backfill/rebuild command.
- Database tables, gbrain operations, cron, active reminders, or changes to
  timeline storage.
- Cryptographic signatures, user authentication, or claims that the unkeyed
  hash chain proves authorship.

## Git workflow

- Branch: `codex/teach-plan-015` from the completed plan 014 commit.
- Record the starting SHA before editing; use it for the final scope check.
- Commit in logical units if desired, with conventional messages such as
  `feat(teach): add immutable assessment ledger`.
- Do NOT push or open a PR.

## Steps

### Step 1: Verify prerequisite contracts and record the baseline

1. Run the drift check and the prerequisite teach baseline command.
2. Read the live plan 011–014 implementations and locate the exact exported
   lock, confinement, atomic graph writer, raw validator, result validator,
   schema-version constant, and migration registry names.
3. Confirm `applyResult` emits transitions, plan 012 computes a unique
   mutation scope before mutation, plan 013 owns the full result read/write
   lock, and plan 014 reports current schema version 1.
4. Record `START_SHA=$(git rev-parse HEAD)` and the baseline teach-test count in
   the implementation notes/commit message.

Do not duplicate a prerequisite helper because its name differs from this
plan's prose. Reuse the live helper and keep one write path.

**Verify**: prerequisite teach baseline and typecheck commands both exit 0.

### Step 2: Add issued identity and the v2 result contract

In `skills/teach/scripts/teach-graph.mjs`:

1. Import only needed Node builtins from `node:crypto`, `node:fs`, and
   `node:path`.
2. Add strict UUID-v4 validation and export a pure `issueAttempt` helper. Wire
   `issue-attempt <workspace> --node <id> --mode <mode> --provenance <value>`
   into `usage()` and `main()`.
3. Make issuance load and validate a current v2 workspace, validate the target
   node/mode and intended provenance syntax, then publish the exact immutable
   issued-reservation schema through the transaction's `beforeCommit` effect
   hook while holding plan 013's lock. A durable receipt emits
   `graph_commit_state: not_written`, reservation effect `durable`,
   `attempt_ready: true`, `attempt_id`, `reservation_hash`, and a canonical
   result prefix. A post-link uncertain receipt emits the attempted ID for
   audit but `attempt_ready: false`, omits the usable prefix, and requires
   locked reconciliation before the ID could be trusted. A later issuance
   reconciles recognized prior issued temps/finals first, then may create a new
   ID; unused immutable reservations are legal. Issuance never mutates graph
   state or consumes an assessment sequence/cursor.
4. Extend the existing option parser only for the named issuance options; keep
   unknown-option rejection from the prerequisite plans.
5. Extend `parseResult`'s exact field set with required `attempt_id` and
   `provenance`. Reject non-canonical UUIDs and invalid provenance tokens.
6. Implement one canonical result-object function whose output contains only
   the documented fields/types in documented order. Hashing later must consume
   this object, never the raw line.
7. Update the central `resultLine()` test helper so all existing assessment
   tests receive a fixed valid attempt ID and `provenance=in-chat` by default.

Update `TEACH-RESULT-FORMAT.md` in the same step: document issuance-before-
assessment, the new exact line, one-ID-per-real-attempt, replay semantics, and
the breaking rejection of identity-free legacy lines.

**Verify**: targeted `parseResult` and `issue-attempt` tests pass; existing
mastery-math tests remain green without expectation changes other than the
central fixture line.

### Step 3: Implement strict immutable-ledger primitives

Add small exported helpers to `teach-graph.mjs` and test them directly before
wiring `result`:

1. `canonicalJson(value)` — recursively sort object keys, preserve array
   order, reject unsupported values (`undefined`, non-finite numbers,
   functions, symbols, bigint), and return one stable JSON string.
2. `sha256Hex(bytesOrString)` — full 64-character lower-case SHA-256.
3. A ledger-path resolver that uses plan 013's canonical workspace and
   confinement checks for the directory, temp file, and final file.
   Its directory initializer creates `assessment-ledger/` and `issued/` with
   mode `0o700`, fsyncs each parent after creation, and rejects pre-existing
   symlinks/non-directories.
4. Strict record-shape validators for `assessment` and `legacy_baseline`
   records. Reject missing/unknown keys, wrong types, unsafe filenames,
   sequence/filename disagreement, or malformed hashes. Check final-file
   read-only/link-count invariants only after the locked recognized-temp
   reconciliation described above.
5. `loadAndVerifyLedger` — verify the `issued/` directory separately against
   the exact reservation schema, then list only the documented root final-
   record naming pattern, require contiguous sequence/order, recompute every
   record hash, verify every `previous_hash`, enforce unique assessment attempt
   IDs, require each assessment's matching reservation hash, and reconcile
   cursor/head with the graph. Unknown non-temp files/directories fail closed.
6. `createImmutableLedgerRecord` — publish through the temp + `fsync` + atomic
   no-overwrite hard-link protocol. Clear all write bits and flush the temp
   inode before linking the final name. If the final exists, return an explicit
   exists outcome for caller reconciliation; never overwrite it.
7. A read-only `verify-ledger <workspace>` command. It returns structured JSON
   with `ok`, reservation count, record count, cursor/head, and pending sequence
   if one valid pending record exists; invalid reservations/chains exit nonzero
   with no graph mutation.

Orphaned temp files matching this helper's exact temp-name pattern may be
reconciled only while holding the workspace lock and only after the exact
identity/confinement/content rules in the publication protocol. If a process
death left both a final record and its owned temp hard link, confirm they have
the same device/inode, fsync, unlink only that temp, fsync again, then require
the final record's link count to become one. Any remaining extra link fails
closed. Do not delete an unknown file to make verification pass, and do not
run reconciliation from read-only `verify-ledger`.

Create `ASSESSMENT-LEDGER-FORMAT.md` with the schemas, canonical hashing rule,
directory/file naming, append-only invariant, pending-record definition, and
the explicit warning that the hash chain is tamper-evident rather than signed.

**Verify**: unit tests prove canonicalization is independent of object-key
insertion order; an altered record, broken previous hash, gap, duplicate
attempt ID, filename mismatch, writable/symlink/extra-hard-link record, and
unknown file all fail verification without changing graph bytes.

### Step 4: Add schema v2 and a recoverable legacy-baseline migration

Extend plan 014's migration registry; do not bypass it with a one-off version
rewrite.

1. Advance `CURRENT_GRAPH_SCHEMA_VERSION` from 1 to 2 and add a pure v1→v2
   graph transform that introduces `ledger_cursor` and `ledger_head_hash`
   while preserving every node field/order. Extend plan 012's strict
   top-level raw allowlist/version rules for exactly this v2 shape.
2. Keep plan 014's `migrateGraph` pure. Extend the registry-entry shape to
   `{ migrate, prepareCommit?, requiresPersistedSource? }`: `migrate(graph)`
   remains the pure adjacent transform, and optional pure
   `prepareCommit({ before, after, loaded, now })` returns a typed effect
   descriptor. Mark v1→v2 `requiresPersistedSource: true` because its baseline
   hashes exact v1 bytes. `migrateGraph` must refuse an in-memory v0→v2 chain
   that crosses this durable barrier; the locked CLI runner stops before it.
   No registry function performs filesystem I/O.
3. For a v1 workspace, build one `legacy_baseline` sequence-1 record containing:
   - exact v1 graph-file SHA-256;
   - canonical v1 graph snapshot and semantic hash;
   - canonical v2 state hash before ledger projection;
   - a per-node chronology floor: valid `last_result` date prefix, else valid
     `last_success`, else `null`;
   - `previous_hash: null`, its own `record_hash`, and migration timestamp.
4. Define staged legacy migration exactly:
   - v0 at current-version 2 → atomically commit only plan 014's v0→v1 graph,
     create no ledger directory/baseline, and return
     `migration_incomplete: true`, `from_version: 0`, `to_version: 1`. Only a
     durable graph commit includes a paste-ready instruction for the second
     stage. A visible-durability-uncertain v1 commit instead sets
     `verification_required: true` with no automatic next-stage instruction;
     the next locked migrate must inspect actual persisted version and fsync
     the workspace directory before deciding which stage is safe;
   - persisted v1 → hash those exact locked bytes, then perform the baseline
     plus v2 projection below;
   - `migrate --dry-run` from v0 reports both required durable stages and writes
     nothing.
   This is two command invocations and one graph rename per invocation; never
   synthesize a baseline from an in-memory v1 state that did not exist on disk.
5. Publish the baseline through `beforeCommit`, then atomically write schema v2
   with cursor 1 and head = baseline hash only after the effect receipt is
   durable. An uncertain baseline leaves v1 unchanged and returns structured
   projection-pending/verification metadata. A durable baseline followed by a
   pre-rename failure remains a pending baseline for later locked recovery. A
   visible-uncertain v2 graph is already applied and must not be blindly
   migrated again.
6. Make migration recovery idempotent:
   - v1 + no ledger → create baseline, then project v2;
   - v1 + exactly one matching pending baseline → reconcile/fsync the baseline
     to durable, then finish v2 projection;
   - v2 + matching cursor/head → no-op;
   - any conflicting ledger content/hash → fail closed.
7. `migrate --dry-run` must report the proposed v1→v2 migration and baseline
   path/hash inputs without creating a directory, temp, record, or graph edit.
8. Update new-workspace serialization/templates to write schema v2 with cursor
   0/head null. Do not create a baseline for a graph born at v2.

Document the two new top-level keys and v1→v2 behavior in
`TOPIC-GRAPH-FORMAT.md`.

**Verify**: migration tests cover v0 dry-run reporting two stages; first real
run persisting only v1; second real run creating baseline + v2 projection;
direct pure v0→v2 refusal at the durable barrier; durable and visible-uncertain
outcomes at each graph/effect boundary; pending-baseline reconciliation after
an injected post-publication failure; the real-process stale-lock gate before
recovery; idempotent rerun; exact baseline wire schema/chronology floors; and
refusal of a conflicting pre-existing ledger.

### Step 5: Build pure assessment previews and chronology/provenance checks

Before adding I/O orchestration, isolate the deterministic calculation:

1. For a syntactically valid result whose attempt ID is absent from the replay
   index, run plan 012's graph-dependent topology/mode/eligibility validator
   and obtain its unique mutation scope. Do not run this gate for an exact
   replay or ID collision.
2. Clone the validated graph (do not mutate the loaded object), then apply the
   plan-012-validated new result exactly once to the clone.
3. Capture complete pre/post snapshots for the unique mutation scope and the
   corrected plan-011 transitions.
4. Compute semantic state hashes with only ledger cursor/head excluded.
5. Build and strictly validate the complete assessment-record candidate,
   including exact raw line, canonical result/hash, provenance, raw graph hash,
   matching reservation hash, scope/snapshots, outcome, previous hash, and
   sequence.
6. Compute `record_hash` last from canonical JSON without that property.

Add pure policy helpers:

- `validateAssessmentChronology` takes an explicit wall-clock date for tests,
  ledger-derived per-node latest dates, result date, and mutation scope.
- `resolveAssessmentProvenance` returns either `{ kind: 'in_chat' }` or a
  confined artifact descriptor after final lstat/realpath/hash checks.
- A replay index maps attempt ID to verified record and compares canonical
  `result_sha256` before graph-dependent plan-012 validation or either policy
  helper runs.
- For a new attempt only, a verified reservation index must contain the ID and
  match target/mode/provenance exactly before graph-dependent validation.

Do not change `applySuccess`, `applyFailure`, pass threshold, transition rules,
or the mutation-scope semantics delivered by plan 012.

**Verify**: pure tests cover a future date, an older target date, an exercised
subskill with a newer prior date, legal same-day attempts, lexical and symlink
path escapes, a regular confined artifact with exact byte hash, and in-chat
provenance.

### Step 6: Replace the `result` write path with the write-ahead transaction

Create one exported orchestration function (for example,
`applyResultTransaction(workspace, rawLine, options)`) and make the CLI handler
delegate to it. The function must own the entire lock-scoped sequence from the
"Write-ahead and recovery protocol" section.

Extend plan 013's `withWorkspaceMutation` mutator/return envelopes with the one
`beforeCommit` effect hook and receipt defined above; do not add another
transaction wrapper. After a durable receipt, recheck the lock, workspace,
original graph device/inode/mode/hash, and graph temp before the existing
atomic rename. Recovery supplies no new effect because its immutable record
already exists. Pre-publication failure cleans the graph temp and leaves no
final effect; post-publication failure follows the structured pending matrix
and never masquerades as a side-effect-free callback error.

Implementation requirements:

1. If one pending record exists, apply its stored `nodes_after` snapshots,
   verify the after-state hash, and advance cursor/head in the transaction's
   sole atomic graph replacement. Return a recovery-only response with
   `transitions: []`; do not continue to the incoming line. Durable recovery
   sets `retry_required: true` for `not_processed_attempt_id`. Visible-
   uncertain recovery sets `retry_required: false` and
   `verification_required: true`; do not advise resubmission until a locked
   reconciliation verifies/fsyncs the graph state.
2. For an exact existing attempt, return `replayed: true` with the original
   sequence/hash/outcome, `transitions: []`, and the current frontier. Do not
   read/hash a now-missing artifact and do not call the graph writer. Because
   historic graph directory-fsync uncertainty is not persisted, the locked
   replay path must open/fsync the canonical workspace directory before
   returning; read-only verification is insufficient.
3. For a collision, chronology error, provenance error, ledger error, or graph
   validation error before publication, leave graph bytes and every final
   ledger record unchanged. After publication, use the pending outcome matrix
   instead of this zero-write claim.
4. For a new attempt, publish the record first and graph projection second.
5. Return `replayed: false`, `applied: true`, attempt ID, sequence, record hash,
   pass, `updated_node`, newly committed transitions, current frontier,
   durable record receipt, and graph commit state after the visible graph
   commit. A graph `visible_durability_uncertain` result is applied success
   with warning/verification guidance, not a retryable failure.
6. Accept an internal test-only hook object on the exported orchestration
   function, defaulting to no hooks. The publisher invokes a phase-specific
   post-effect hook only after storing the verified receipt; it catches the
   injected throw and returns the discriminated pending union with that
   receipt. Use it to model post-publication failure with normal lock release.
   Separately spawn and kill a child after publication to test real process
   death and the mandatory stale-lock/operator-clear gate. Do not add an
   environment variable or public CLI flag that can crash production writes.

**Verify**: the thrown post-record hook leaves old graph bytes plus one valid
pending record and releases the lock; the next call (even with attempt B)
recovers A only according to graph commit state and never creates B's record.
The real killed child leaves a stale lock, the first next call performs zero
recovery, the test explicitly removes only its scratch lock, and a later call
recovers exactly once. Resubmitting B after durable recovery commits against
A's persisted state; resubmitting A returns an exact replay. Injected
pre-link, post-link/pre-fsync, post-effect/pre-rename, and post-rename faults
match the documented outcome matrix. A fault/edit before `beforeCommit` creates
no effect. After an effect, raw/semantic pre-state mismatch produces permanent
`projection_conflict`; identity/mode/lock loss alone produces inspection-gated
pending state and can recover later only if persisted hashes match.

### Step 7: Update the teach operating contract and timeline provenance

In `skills/teach/SKILL.md`:

1. Add `issue-attempt` and `verify-ledger` to the helper command list.
2. Require the teacher to issue/embed an attempt ID before delivering every
   static or in-chat assessment. A retake gets a new ID; a paste retry does not.
3. State that a new result is applied only after the immutable record is
   durable and graph projection is visible (`durable` or
   `visible_durability_uncertain`), or that an exact replay is confirmed.
   Document `projection_pending`, `verification_required`, and both commit
   planes so an effect-only outcome is never mistaken for applied mastery.
4. Update optional plan-011 timeline write-back:
   - fire only for `replayed: false`, `applied: true`, a durable assessment
     record, graph commit state `durable` or
     `visible_durability_uncertain`, and a non-empty transition list;
   - use deterministic provenance
     `teach:{attempt_id}:{node}:{from}-to-{to}`;
   - attempt-ID provenance makes a timeline retry idempotent when graph
     durability was uncertain;
   - never write timeline events for effect-uncertain, projection-pending,
     recovery-only, replay, or issuance output.
5. Link `ASSESSMENT-LEDGER-FORMAT.md` as the machine-history contract.

In `TEACH-RESULT-FORMAT.md`, document the full two-plane outcome matrix, new
commit versus replay, collision behavior, actual-wall-clock date policy,
same-day ordering, and the explicit refusal of out-of-order backfill. Mirror
effect publication/reconciliation states in `ASSESSMENT-LEDGER-FORMAT.md`. In
`TOPIC-GRAPH-FORMAT.md`, state that cursor/head are projections and manual
ledger/metadata edits are invalid.

Do not add or modify routing triggers in this step.

**Verify**: conformance and resolver-integrity commands exit 0. `rg -n
"teach:\{attempt_id\}" skills/teach/SKILL.md` finds the new timeline source
contract, and the old `teach:{node}:{date}` form is absent.

### Step 8: Add adversarial transaction and CLI coverage

Extend `test/teach-graph.test.ts`, reusing its temp-workspace and `runCli`
helpers. Add named coverage for all cases in the test plan below. Use spawned
processes for concurrency behavior and direct exported helpers for deterministic
clock/failure injection; do not make tests depend on the machine's fixed date.

For concurrency, run two unique same-day passing attempts against one node.
Both must commit in some serialized order, the ledger must have contiguous
hash-linked records, and the final graph must include both updates. Also run
the same attempt concurrently: one process may commit while the other replays,
but exactly one record and one graph mutation may exist.

**Verify**: teach tests, typecheck, conformance, resolver integrity, and diff
hygiene all pass.

## Test plan

All tests go in `test/teach-graph.test.ts`; use the existing `bun:test`, temp
workspace, line-builder, and real-CLI patterns.

### Identity and parsing

- `issue-attempt` emits distinct canonical UUID v4 values, leaves graph bytes
  unchanged, and durably creates one matching immutable reservation apiece,
  with graph `not_written`, reservation `durable`, and `attempt_ready: true`.
- Injected post-link reservation fsync uncertainty returns
  `attempt_ready: false`, omits the usable result prefix, and is promoted only
  by a later locked reconciliation; read-only verification does not promote it.
- Durable reservation followed by injected lock/workspace/graph identity loss
  remains `attempt_ready: false` with effect-pending inspection metadata.
- Issuance rejects an unknown node, invalid mode, and unsafe intended path.
- A syntactically valid unreserved ID, or a reservation whose target/mode/
  provenance differs from the result, is rejected with no assessment record or
  graph mutation.
- Parser accepts the exact documented v2 line.
- Parser rejects missing/invalid/non-canonical `attempt_id`, missing/invalid
  provenance, unknown fields, and the legacy identity-free line.
- Two otherwise identical real attempts with different issued IDs have
  different result hashes.

### Ledger format and verification

- Canonical JSON and record hash are stable across object key insertion order.
- A valid multi-record chain verifies with contiguous sequence and unique IDs.
- Modified bytes/field, wrong record hash, wrong previous hash, gap, duplicate
  ID, filename mismatch, symlink, extra hard link, writable record, and
  unknown file each fail.
- Existing final record is never overwritten, including a same-name collision.
- Temp descriptor/device/inode is retained through `linkSync`; a swapped temp
  or unexpected final inode fails closed, no final path is unlinked, and the
  public receipt remains JSON-serializable without raw bigint fields.
- Same-inode temp/final byte mutation at every fault hook is detected by exact
  held/final reads and can never return a receipt attesting the expected hash;
  a visible mismatch returns the structured `inspection` outcome with expected
  and observed metadata and no graph projection.
- Same-inode graph-temp mutation after a durable effect is detected by the
  final exact candidate-byte/hash fence and never reaches graph rename.
- A publisher receipt whose kind/path/SHA-256 differs from the independently
  declared expected effect fails closed before graph rename; pending errors
  serialize as stable code/message objects.
- Mutating the caller-owned expected byte buffer after envelope return cannot
  alter published bytes/hash because the transaction copy-fences and rehashes
  its private descriptor before invoking the publisher.
- Record publication failure leaves no partial final record; an orphaned owned
  temp is reconciled on the next safely locked invocation.
- Final+temp same-inode, final-only uncertain, temp-only, mismatched-inode, and
  multiple-temp cases cover reconciliation before strict link-count checking.
- Workspace/ledger replacement during directory creation or parent fsync is
  detected by held-parent fencing and can never yield a durable receipt from a
  child created under a different inode.
- Temp-only completion is refused unless the candidate matches verified graph
  pre-state, reservation/baseline context, expected sequence/head, and exact
  final name; shape-only validity is insufficient.
- Reservation filename/hash/shape/binding are strictly verified separately
  from the assessment sequence/hash chain.
- `verify-ledger` is read-only for graph, reservations, and final records.
  It reports observable temp/final shapes but cannot infer historic final-only
  fsync state and never fsyncs/promotes an entry to durable.

### Migration

- v0 dry-run reports two durable stages and creates nothing.
- The first v0 migration invocation persists only v1 and no ledger; the second
  writes one immutable baseline before a v2 graph with cursor 1/matching head.
- Direct pure v0→v2 refuses to cross the persisted-v1 barrier.
- Baseline captures all graph state and per-node chronology floors using
  `last_result` then `last_success` fallback.
- Baseline validator pins every exact key/type/hash/filename/order invariant
  from the documented wire schema.
- Thrown failure after durable baseline publication leaves v1 graph + one
  pending baseline; a later locked invocation finishes once.
- A killed baseline publisher first yields `TEACH_LOCK_STALE` with zero
  recovery; only after explicit scratch-lock removal may recovery proceed.
- v0→v1 graph uncertainty, baseline-link uncertainty, durable baseline plus
  graph pre-rename failure, and v2 graph uncertainty each match the staged
  commit-state matrix and never issue an unsafe next-stage instruction.
- Completed migration is idempotent.
- Conflicting pre-existing baseline/ledger fails without graph mutation.
- New v2 graph starts at cursor 0/head null and its first assessment is
  sequence 1.

### Replay and collisions

- Exact same line/ID applied twice creates one record and one mutation; second
  result has `replayed: true` and `transitions: []`.
- Same ID with changed score, node, date, lists, flags, or provenance is a
  collision and writes nothing.
- Changed/deleted artifact after a committed attempt does not prevent an exact
  no-op replay; the ledger retains the originally captured artifact hash.
- Exact older replay after a newer attempt remains a replay, not a chronology
  error.
- Two concurrent submissions of one ID yield one record and one mutation.

### Chronology

- Tomorrow relative to an injected/local wall clock is rejected even when
  `--today` is set to tomorrow or later.
- A new ID dated before the latest target-node assessment is rejected.
- A target date that is older than an exercised/missed node's latest date is
  rejected.
- Two distinct IDs on the same date are accepted and ordered by sequence.
- Baseline chronology floors prevent legacy-state backdating.
- Every chronology rejection leaves graph bytes and ledger final-file set
  unchanged and includes "rebuild/import required" where appropriate.

### Provenance

- `in-chat` commits with no invented file hash.
- Confined regular lesson/quiz artifact records exact path, byte size, and
  SHA-256.
- Absolute, `..`, backslash, missing, directory, final symlink, and escaping
  intermediate symlink provenance are rejected with zero writes outside or
  inside the workspace.

### Write-ahead recovery and concurrency

- Failure before final record publication leaves no final record and no graph
  change.
- Failure after a visible-uncertain record leaves old graph, reports both
  planes plus verification required, and never projects from that receipt.
- Failure after a durable record leaves one pending record and old graph.
- Out-of-band graph content/state change before the effect prevents
  publication; after a durable effect it yields `projection_conflict` and
  rebuild/import guidance. Same-byte inode replacement/chmod/lock loss after
  effect yields pending inspection, then only hash-gated locked recovery.
- A safely locked next invocation projects stored snapshots once, returns
  recovery-only, and does not apply its incoming line. Durable graph recovery
  permits retrying the unprocessed attempt; visible-uncertain graph recovery
  requires verification first and does not suggest retry.
- A killed post-publication child leaves the stale lock byte/inode-identical;
  the first invocation reports `TEACH_LOCK_STALE` and does no cleanup. The test
  explicitly removes only its scratch lock before exact-once recovery.
- Pending attempt A plus incoming distinct attempt B produces only A's graph
  recovery on the first call; retrying B then creates exactly one B record
  whose before-hash is A's persisted graph.
- Recovery with valid B reports `not_processed_attempt_id: B` via the narrow
  peek; malformed/missing/duplicate attempt-ID input still recovers A and omits
  or nulls that field rather than failing recovery.
- An injected output failure after normal transaction return/lock release is
  replay-safe immediately. A killed process after graph replacement first
  stops on `TEACH_LOCK_STALE`; only after explicit lock clearance may the exact
  attempt replay/reconcile.
- Exact replay fsyncs the canonical workspace directory under the lock before
  returning graph `not_written`, so it can settle prior visible uncertainty.
- The documented/tested outcome matrix asserts exact graph/effect states,
  `applied`, projection/verification/retry flags, file set, cursor/head, and
  timeline eligibility at every publication boundary.
- Cursor ahead, head mismatch, more than one pending record, pre-state/raw-file
  mismatch, or pending after-state mismatch fails closed.
- Two concurrent unique attempts serialize with no lost update, contiguous
  sequence, a valid chain, and both graph effects.

### Existing behavior

- Every pre-plan mastery-math, parser, frontier, status, scan, transition,
  raw-schema, topology, confinement, lock, and migration test stays green.
- Newly committed transitions still match corrected plan 011.
- No new timeline event is instructed for replay output.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] Corrected plan 011 and plans 012–014 are present and their prerequisite
      tests pass before plan-015-specific edits.
- [ ] `bun test test/teach-graph.test.ts` exits 0 with all prior and new cases.
- [ ] `bun run typecheck` exits 0.
- [ ] `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts`
      exits 0.
- [ ] `bun src/cli.ts check-resolvable --strict --skills-dir skills/` exits 0.
- [ ] `git diff --check` exits 0 with no output.
- [ ] `TEACH-RESULT-FORMAT.md` requires `attempt_id` and `provenance`; applying
      a legacy line fails and cannot synthesize an ID.
- [ ] `issue-attempt` changes no graph bytes and creates one immutable,
      verified reservation bound to target/mode/provenance; uncertain
      publication returns `attempt_ready: false` and no usable prefix.
- [ ] Unreserved or reservation-mismatched result IDs fail with zero assessment
      or graph writes.
- [ ] A v0 dry-run reports two durable stages; first real run persists v1 only;
      second real run creates exactly one baseline and matching v2 cursor/head;
      direct in-memory v0→v2 is refused.
- [ ] Applying a new result creates one immutable valid record first, then a
      graph whose cursor/head match that record; CLI reports separate effect
      and graph commit states.
- [ ] Applying the exact same result again leaves graph bytes and ledger file
      set byte-identical and returns `replayed: true`, `transitions: []`.
- [ ] Same ID with different canonical payload fails as a collision with zero
      writes.
- [ ] Future/out-of-order dates and unsafe provenance fail with zero writes.
- [ ] Injected post-record failure is recovered exactly once in a recovery-only
      transaction; pending A + incoming B never creates two pending records,
      and retry guidance depends on durable versus visible-uncertain recovery.
- [ ] Real killed-holder tests preserve `TEACH_LOCK_STALE` until explicit
      operator-style scratch-lock removal; no recovery or effect-temp cleanup
      runs through the stale-lock gate.
- [ ] Auxiliary visible uncertainty never permits graph projection; read-only
      verification never promotes durability, while locked reconciliation does.
- [ ] `beforeCommit` is at-most-once, pre/post-fenced by graph+lock identity,
      and every post-link fault carries either a validated discriminated effect
      receipt or the structured non-attesting inspection outcome.
- [ ] The transaction independently matches effect kind/path/SHA-256 and every
      public pending/inspection receipt or error JSON-serializes without raw
      Error or bigint; inspection output never presents the expected hash as an
      observed/validated effect receipt.
- [ ] Effect temp descriptors remain open and inode-matched through hard-link
      publication; cleanup never unlinks a replacement path.
- [ ] Temp-only reconciliation is context-validated against graph pre-state,
      reservation/baseline, sequence/head, and expected final name before link.
- [ ] Post-effect raw/semantic mismatch is permanent `projection_conflict`;
      identity/mode/lock-only loss is inspection-gated pending and later
      recovery still requires persisted hash match; issuance never returns ready.
- [ ] Outcome-matrix tests pin graph/effect states, applied/pending/retry flags,
      exact files/cursor, and timeline eligibility across every fault boundary.
- [ ] Concurrent unique and duplicate attempt tests prove no lost update or
      duplicate mutation.
- [ ] `verify-ledger` detects chain, cursor, head, sequence, filename, and
      snapshot corruption and never repairs ambiguity automatically.
- [ ] `rg -n "teach:\{attempt_id\}:\{node\}" skills/teach/SKILL.md` finds the
      attempt-scoped timeline provenance; the old date-scoped form is absent.
- [ ] `git diff --name-only <recorded START_SHA>` lists only the six in-scope
      paths; `plans/README.md`, `src/`, resolver, routing fixtures, manifest,
      and status format are untouched.

## STOP conditions

Stop and report back; do not improvise if:

- Corrected plan 011 or any plan 012–014 prerequisite contract is absent,
  failing, or materially different from "Required starting state".
- Implementing the ledger appears to require a second workspace lock, a
  second graph atomic writer, implicit migration during `result`, or an import
  from `src/`.
- The filesystem does not support an atomic no-overwrite publication primitive
  for final immutable records. Do not use an overwriting rename or a partial
  direct final write as fallback.
- A durable record cannot be published before graph projection, or recovery
  cannot distinguish exactly one pending record from corruption.
- Any path would project the graph from a visible-durability-uncertain effect,
  collapse effect/graph commit state into one field, or report a published
  effect as an ordinary no-write error.
- A post-link error can escape without either a validated exact receipt or the
  structured inspection outcome, an effect can be published before rechecking
  original graph identity/hash, or a post-effect pre-state conflict would be
  labeled automatically recoverable.
- Hard-link publication cannot keep/fence the temp descriptor+inode through
  final-link verification, or temp recovery cannot be validated against the
  locked graph/chain/reservation context before publication.
- Any recovery/temp reconciliation path would automatically remove
  `.teach-graph.lock` or run before plan 013 grants the workspace lock. A stale
  lock is an operator gate, not ledger cleanup authority.
- Read-only `verify-ledger` would need to fsync, unlink, or otherwise promote
  uncertain state. Move promotion into the locked reconciliation path instead.
- Computing a hash requires including graph cursor/head in both the record and
  the graph, creating a cycle. Preserve the documented semantic-state hash
  boundary instead.
- Migration finds any pre-existing, non-matching `assessment-ledger` content.
  Never delete or relabel it as a baseline.
- A result date predates committed evidence and supporting it seems to require
  rewriting later records. Report the need for the deferred rebuild/import
  design.
- A provenance path cannot be proven regular and confined after realpath/lstat
  re-check. Reject it; do not follow it or weaken confinement.
- A test would need a public crash flag, fixed wall-clock date, timing sleep,
  network, database, or external package.
- Any mastery multiplier, pass threshold, scheduling rule, STATUS projection,
  routing behavior, or `writes_pages` policy must change to make this work.
- A verification gate fails twice after a reasonable scoped correction, or a
  required fix touches an out-of-scope path.

## Maintenance notes

### Post-implementation correction: append-only topology growth (2026-07-13)

The original assessment-only replay model overlooked one legitimate mutation:
adding new curriculum after assessment history exists. Because semantic graph
hashes cover the complete node set, manually appending a node made the prior
assessment chain unverifiable even though the documented Teach workflow said
to expand the graph lazily.

The correction adds a locked `expand <workspace> --from
<workspace-relative-yaml> [--dry-run]` operation and a separate immutable
`teach.graph-change.v1` record with `kind: topology_append`. The new schema is
intentional: it preserves the existing meaning and reader for
`teach.assessment.v1`. Its effect receipt uses `kind: graph_change_record`.
The record stores complete pristine `nodes_added` snapshots plus semantic
before/after hashes, so verification can remove the exact suffix while walking
history backward and append it during pending forward recovery.

Expansion remains narrow. Existing node IDs, order, structure, and learner
state cannot change; appended nodes begin `untaught` or `claimed` with empty
evidence, zero counters/interval, and null scheduling/result/stall fields. A
matching pending batch is idempotent at recovery:
`source_applied: true`, `retry_required: false`. A different pending topology
event is recovered alone and leaves the incoming source unprocessed with
`source_applied: false`, `retry_required: true` after durable recovery.

This note records a follow-up correction; it does not retroactively redefine
the historical scope, executor instructions, or done criteria above.

- The ledger is the immutable event history; `TOPIC-GRAPH.md` remains the
  current-state projection. Future graph fields must either be reproducible
  from ledger snapshots or explicitly version the record schema.
- Keep effect durability and graph durability separate in every API, document,
  and test. `graph_commit_state: not_written` does not imply that no immutable
  reservation/record/baseline was published.
- Never change the meaning of `teach.assessment.v1` in place. Add a new ledger
  schema and verifier/migration path while retaining the old reader.
- Assessment-record hashing depends on canonical JSON, exact artifact bytes,
  and stable mutation-scope order. Topology-record hashing depends on stable
  `nodes_added` append order. Both use semantic graph hashing that excludes
  only cursor/head. Review any change to those functions as a compatibility
  change.
- Do not rename or reorder old records. Sequence and `previous_hash` make file
  history append-only. Backup/restore tools must preserve bytes, names, modes,
  and the graph cursor/head together.
- Recovery intentionally projects stored `nodes_after` snapshots rather than
  rerunning mastery math. That makes a crash recovery stable even if helper
  code changes before the workspace is reopened.
- Real process death first requires explicit stale-lock inspection/removal;
  only then may a locked invocation reconcile hard-link temps or pending
  records. Never teach a future recovery helper to steal that lock.
- Timeline write-back is downstream of a committed ledger event. A replay has
  empty transitions by contract, and deterministic provenance now includes
  `attempt_id`; do not regress to date-only identity.
- Same-day ordering is sequence-based. Wall-clock `recorded_at` is audit
  metadata, not a substitute for the learner's local assessment date.

### Explicitly deferred follow-ups

- **Topology patch/rebuild**: append-only expansion can add downstream nodes
  whose dependencies point to existing or simultaneously appended nodes. It
  cannot rename, delete, split, reorder, or add a newly discovered prerequisite
  to an existing node. Those operations require a future versioned
  topology-patch or rebuild/import design; never hand-edit them into a
  ledger-backed graph.

- **STATUS projection**: leave `STATUS.md` human/agent-maintained until the
  ledger/cursor contract is stable; later derive status rather than create a
  competing source of truth.
- **Artifact validator**: defer the standalone HTML/result-contract validator
  until issued identity and provenance have shipped. This plan updates the
  written contract but does not build a separate validator.
- **Routing parity**: do not edit resolver rows or fixtures here. Routing is
  independent and lower data-loss risk.
- **Brain `writes_pages`**: keep `writes_pages: false` pending the separate
  product/taxonomy decision about brain-synced learning workspaces and timeline
  writes.
- **Adaptive spacing**: keep current 2×/1.5× behavior. The new ledger supplies
  the evidence needed to evaluate spacing later; it does not justify tuning it
  now.
