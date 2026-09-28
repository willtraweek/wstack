# Assessment Ledger Format

`assessment-ledger/` is the immutable machine history for a teach workspace.
The directory name is retained for compatibility, but its single hash chain
contains assessment events, the migration baseline, and supported graph
changes.
`TOPIC-GRAPH.md` remains the current-state projection. A mutation is never
projected first and explained later: the helper durably publishes one exact
ledger record, then atomically advances the graph cursor/head to that record.

The current wire schemas are:

- `teach.attempt-reservation.v1` for issued attempt identities.
- `teach.assessment.v1` with `kind: assessment` for applied assessment events.
- `teach.assessment.v1` with `kind: legacy_baseline` for the persisted v1→v2
  migration boundary.
- `teach.graph-change.v1` with `kind: topology_append` for append-only
  curriculum expansion.

Every listed key is required and unknown keys are rejected. Never change a v1
wire meaning in place; introduce a new schema and compatibility path instead.

## Workspace layout

```text
<workspace>/assessment-ledger/                 # mode 0700 when created
  issued/                                      # mode 0700 when created
    550e8400-e29b-41d4-a716-446655440000.json
  000000000001-legacy-baseline.json
  000000000002-550e8400-e29b-41d4-a716-446655440000.json
  000000000003-topology-append.json
```

- Reservation names are `issued/<attempt_id>.json`. Reservations do not
  consume a ledger sequence or graph cursor.
- Record names begin with one contiguous 12-digit, zero-padded sequence shared
  by assessment, baseline, and topology-change records.
  Assessment names are `<sequence>-<attempt_id>.json`; the migration baseline
  name is exactly `000000000001-legacy-baseline.json`; topology appends use
  `<sequence>-topology-append.json`.
- The maximum sequence is `999999999999`.
- A workspace born at graph schema v2 starts with cursor 0/head null. Its
  first chained assessment or topology append is sequence 1 and there is no
  baseline.
- A migrated v1 workspace has the baseline at sequence 1. Its first new
  assessment or topology append is sequence 2.
- Final files are exact canonical JSON bytes, regular non-symlinks, read-only,
  and single-link (`nlink === 1`) after publication settles.
- Git records neither directory modes nor ordinary-file read-only bits. A
  clone or checkout therefore does not preserve this layout's security
  invariants and verification intentionally fails closed. Until a versioned
  restore/import command exists, keep the authoritative ledger on its
  originating machine and do not treat Git as its complete backup.
- Application code never edits, replaces, renames, or deletes a final
  reservation or record. An existing final name is verified, never
  overwritten.
- Unknown ledger entries, malformed recognized temporary files, unexpected
  hard links, gaps, or conflicting names fail closed. The helper does not
  delete ambiguity to make verification pass.

## Issued reservation

An attempt must be reserved before the lesson, quiz, or in-chat check is
delivered:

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
    "ledger_head_hash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
  },
  "reservation_hash": "<SHA-256 of the canonical object without reservation_hash>"
}
```

Cross-field rules:

- `attempt_id` and the filename stem are the same canonical lower-case UUID
  v4.
- `issued_at` is a canonical UTC ISO instant with millisecond precision.
- `target_node` exists in the validated v2 graph and `mode` is `lesson`,
  `review`, or `quiz`.
- `provenance` is `in-chat` or a lexically safe normalized
  workspace-relative path. The intended artifact need not exist at issuance.
- `graph_at_issue` obeys cursor-0-if-and-only-if-head-null and names a verified
  projected ledger prefix. It is audit context, not a promise that no later
  attempt can commit before submission.
- `reservation_hash` is SHA-256 over the canonical reservation with only that
  property omitted.

Reservations are outside the ledger hash chain. Every assessment record
stores the exact matching `reservation_hash`, and verification rechecks the
target/mode/provenance binding. An unused reservation is legal. Only a durable
reservation receipt makes `attempt_ready: true` and permits delivery.

## Assessment record

An applied assessment uses this exact top-level shape:

```json
{
  "ledger_schema": "teach.assessment.v1",
  "kind": "assessment",
  "sequence": 2,
  "attempt_id": "550e8400-e29b-41d4-a716-446655440000",
  "recorded_at": "2026-07-09T18:12:34.567Z",
  "assessment_date": "2026-07-09",
  "raw_result": "TEACH-RESULT attempt_id=550e8400-e29b-41d4-a716-446655440000 node=advanced score=4/5 mode=lesson closed_book=true timed=false missed=none exercised=basics hints=0 date=2026-07-09 provenance=lessons/0001-advanced.html",
  "canonical_result": {
    "attempt_id": "550e8400-e29b-41d4-a716-446655440000",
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
  "result_sha256": "<SHA-256 of canonical_result>",
  "reservation_hash": "<hash of the matching immutable reservation>",
  "provenance": {
    "kind": "artifact",
    "path": "lessons/0001-advanced.html",
    "sha256": "<SHA-256 of exact artifact bytes>",
    "size_bytes": 1234
  },
  "graph": {
    "schema_version": 2,
    "file_sha256_before": "<SHA-256 of exact pre-commit TOPIC-GRAPH.md bytes>",
    "state_sha256_before": "<semantic graph hash before>",
    "state_sha256_after": "<semantic graph hash after>"
  },
  "mutation_scope": ["advanced", "basics"],
  "nodes_before": [
    {
      "id": "advanced",
      "label": "Advanced application",
      "requires": ["basics"],
      "status": "untaught",
      "mastery_bar": "Can solve a representative task independently.",
      "evidence": [],
      "exercises": ["basics"],
      "last_success": null,
      "next_due": null,
      "review_interval_days": 0,
      "success_count": 0,
      "failure_count": 0,
      "last_result": null,
      "stalled_reason": null
    },
    {
      "id": "basics",
      "label": "Basics",
      "requires": [],
      "status": "mastered",
      "mastery_bar": "Can explain the basic operation from memory.",
      "evidence": [],
      "exercises": [],
      "last_success": "2026-07-01",
      "next_due": "2026-07-08",
      "review_interval_days": 7,
      "success_count": 1,
      "failure_count": 0,
      "last_result": null,
      "stalled_reason": null
    }
  ],
  "nodes_after": [
    {
      "id": "advanced",
      "label": "Advanced application",
      "requires": ["basics"],
      "status": "mastered",
      "mastery_bar": "Can solve a representative task independently.",
      "evidence": ["result:2026-07-09:lesson:4/5"],
      "exercises": ["basics"],
      "last_success": "2026-07-09",
      "next_due": "2026-07-11",
      "review_interval_days": 2,
      "success_count": 1,
      "failure_count": 0,
      "last_result": "2026-07-09:lesson:4/5",
      "stalled_reason": null
    },
    {
      "id": "basics",
      "label": "Basics",
      "requires": [],
      "status": "mastered",
      "mastery_bar": "Can explain the basic operation from memory.",
      "evidence": ["implicit:2026-07-09:via:advanced"],
      "exercises": [],
      "last_success": "2026-07-09",
      "next_due": "2026-07-20",
      "review_interval_days": 11,
      "success_count": 2,
      "failure_count": 0,
      "last_result": "2026-07-09:lesson:4/5",
      "stalled_reason": null
    }
  ],
  "outcome": {
    "pass": true,
    "updated_node": "advanced",
    "transitions": [
      { "node": "advanced", "from": "untaught", "to": "mastered" }
    ]
  },
  "previous_hash": "<prior record_hash, or null for sequence 1 genesis>",
  "record_hash": "<SHA-256 of the complete canonical record without record_hash>"
}
```

The example is pretty-printed for explanation; the file itself is compact
canonical JSON. Record invariants include:

- `assessment_date` equals `canonical_result.date`; top-level `attempt_id`
  equals `canonical_result.attempt_id`; and parsing `raw_result` produces the
  exact canonical result object.
- `result_sha256` hashes only `canonical_result`.
- Artifact provenance stores the exact confined file bytes and size. In-chat
  provenance is exactly `{ "kind": "in_chat" }` and has no path, size, or
  invented hash.
- `mutation_scope` is non-empty and duplicate-free, with target first and
  `exercised` nodes in result order.
- `nodes_before` and `nodes_after` contain complete normalized snapshots for
  every mutation-scope node in that same order. Structural fields (`id`,
  `label`, `requires`, `mastery_bar`, and `exercises`) cannot change during an
  assessment.
- `outcome.pass` matches the documented mastery gate,
  `outcome.updated_node` is the target, and transitions exactly match snapshot
  status deltas in graph-node order.
- Sequence 1 has `previous_hash: null`; every later record names the exact
  preceding `record_hash`.

Recovery uses the stored `nodes_after` snapshots and verifies
`state_sha256_after`. It never reruns mastery math, so a crash remains
recoverable even if scheduling code changes before the workspace is reopened.

## Legacy baseline

The persisted v1→v2 migration publishes exactly one genesis record:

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
      "nodes": ["<complete normalized node objects in source graph order>"]
    },
    "source_state_sha256": "<semantic hash of the v1 source snapshot>",
    "target_state_sha256": "<semantic hash at v2 with cursor/head excluded>"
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

The filename is exactly `000000000001-legacy-baseline.json`. The source file
hash and snapshot describe the locked v1 bytes that already existed on disk;
the helper never synthesizes a baseline from an unpersisted in-memory v0→v1
transform. Nodes are unchanged by the pure v1→v2 transform.

`chronology_floors` has exactly one entry per source node, in source graph
order. Its date/source is the first valid date prefix from `last_result`, else
valid `last_success`, else `{ "date": null, "source": "none" }`. A baseline
has no attempt ID, reservation, result, provenance, mutation scope, snapshots,
or outcome.

The `"<complete normalized node objects in source graph order>"` text above is
an explanatory placeholder. A real file contains full node objects with every
normalized field shown in the assessment snapshots; a literal placeholder
string is invalid.

## Topology append record

Supported post-ledger curriculum growth uses a separate wire schema so the
meaning of `teach.assessment.v1` does not change:

```bash
bun skills/teach/scripts/teach-graph.mjs expand <workspace> \
  --from <workspace-relative-yaml> --dry-run
bun skills/teach/scripts/teach-graph.mjs expand <workspace> \
  --from <workspace-relative-yaml>
```

The confined source file is strict raw graph YAML with exactly one top-level
`nodes:` key and no graph envelope metadata. See
[TOPIC-GRAPH-FORMAT.md](./TOPIC-GRAPH-FORMAT.md) for its complete contract.

```json
{
  "ledger_schema": "teach.graph-change.v1",
  "kind": "topology_append",
  "sequence": 3,
  "recorded_at": "2026-07-13T18:12:34.567Z",
  "graph": {
    "schema_version": 2,
    "file_sha256_before": "<SHA-256 of exact pre-commit TOPIC-GRAPH.md bytes>",
    "state_sha256_before": "<semantic graph hash before>",
    "state_sha256_after": "<semantic graph hash after>"
  },
  "nodes_added": [
    {
      "id": "advanced-branch",
      "label": "Advanced branch",
      "requires": ["basics"],
      "status": "untaught",
      "mastery_bar": "Can complete the representative advanced task independently.",
      "evidence": [],
      "exercises": ["basics"],
      "last_success": null,
      "next_due": null,
      "review_interval_days": 0,
      "success_count": 0,
      "failure_count": 0,
      "last_result": null,
      "stalled_reason": null
    }
  ],
  "previous_hash": "<prior record_hash, or null for sequence 1 genesis>",
  "record_hash": "<SHA-256 of this canonical object without record_hash>"
}
```

The filename is exactly `<12-digit-sequence>-topology-append.json`. Every key
shown is required, unknown keys are rejected, and `nodes_added` is a non-empty
array of complete normalized snapshots in append order. IDs are unique within
the record and absent from the pre-state graph.

Each appended node starts with `status` equal to `untaught` or `claimed` and
otherwise pristine learning state: empty `evidence`; zero
`review_interval_days`, `success_count`, and `failure_count`; and null
`last_success`, `next_due`, `last_result`, and `stalled_reason`. `requires` and
`exercises` are structural and may reference pre-existing nodes or nodes in
the same append, provided the complete graph resolves every reference and is
acyclic.

The operation never edits, deletes, reorders, renames, or replaces an existing
node. Verification reconstructs history backward by requiring
`nodes_added` to match the graph's exact normalized suffix, removing that
suffix, and checking `state_sha256_before`. Pending forward projection appends
the stored snapshots to the verified pre-state and checks
`state_sha256_after`. A topology append has no attempt ID, reservation,
assessment date, result, provenance, mutation scope, outcome, transitions, or
chronology effect.

## Canonical bytes and hashes

Canonical JSON recursively sorts object keys, preserves array order, permits
only plain objects/arrays and finite JSON scalar values, and rejects sparse
arrays, extra array properties, symbols, unsupported values, non-finite
numbers, and cycles. Final files contain exactly its UTF-8 bytes with no
insignificant whitespace or trailing newline.

Hash boundaries are deliberate:

- `reservation_hash`: canonical reservation without `reservation_hash`.
- `result_sha256`: canonical `canonical_result` object.
- `record_hash`: complete canonical baseline, assessment, or topology append
  without `record_hash`.
- `previous_hash`: preceding record's exact `record_hash`.
- Artifact SHA-256: exact artifact file bytes.
- `file_sha256_before`: exact persisted Markdown bytes before projection.
- Semantic graph hashes: schema version plus complete normalized node state,
  with `ledger_cursor` and `ledger_head_hash` omitted.

Omitting cursor/head avoids a hash cycle: the record hash becomes the graph
head, so that same record cannot hash graph bytes containing its own hash.

The chain detects accidental byte changes, missing/reordered records, broken
history, and inconsistent projection. It is unkeyed and unsigned: it does not
prove authorship or resist an attacker who can rewrite the entire workspace
consistently.

## Verification, replay, and collision

Read-only verification is available independently of assessment write-back:

```bash
bun skills/teach/scripts/teach-graph.mjs verify-ledger <workspace>
```

On success it reports reservation/record counts, separate assessment,
topology-append, and baseline counts, graph cursor/head, a pending sequence if
present, and observable recognized-temp/reconciliation state. It strictly
checks:

- canonical filenames, bytes, schemas, modes, link counts, and confinement;
- unique reservations and assessment attempt IDs;
- reservation hashes and assessment bindings;
- contiguous sequence and every `previous_hash`/`record_hash` across all
  supported record schemas;
- full assessment and topology snapshots, semantic before/after state,
  chronology floors, graph cursor/head, and at most one exact pending record;
- that each reservation's `graph_at_issue` names a verified projected prefix.

Before a new mutation, the locked path performs the same full verification.
It canonicalizes a submitted result and checks the attempt replay index before
current graph eligibility, chronology, or provenance-file access:

- Existing ID plus matching `result_sha256` is an exact no-write replay. The
  original sequence/hash/outcome is returned with `transitions: []`; a later
  artifact edit or deletion is irrelevant.
- Existing ID plus a different result hash is a collision and changes
  nothing.
- Absent ID requires a matching valid reservation before new-attempt checks.

Exact older replay remains idempotent after later records exist. Same-day new
attempts are ordered by sequence. A new assessment date older than committed
evidence for any mutation-scope node is refused with `rebuild/import required`.

## Publication protocol

Final immutable files are never written directly. Under the existing
workspace lock, the publisher:

1. Creates a confined unpredictable temporary file with exclusive create.
2. Writes exact canonical bytes, clears every write bit, flushes the file, and
   retains its open descriptor/device/inode identity.
3. Rechecks workspace, parent directories, graph pre-state, temp identity,
   exact bytes/hash/mode/size, and final-name absence.
4. Hard-links the temp to the final name as the atomic no-overwrite
   publication point and verifies both names against the held inode.
5. Flushes the parent directory, removes only its still-owned temp link,
   flushes the directory again, and re-reads the final bytes before attesting a
   durable receipt.

Any failure before the final link is an ordinary no-publication failure. After
the link, every path returns either an exact effect receipt or the structured
inspection branch below; a generic error must not erase the fact that a final
name became visible. The application never unlinks a surprising final path.

For a new assessment, only a durable record receipt permits graph rename. A
visible-durability-uncertain record leaves the graph unchanged. Graph recovery
later projects stored snapshots; it does not create a second record.

The same ordering applies to topology expansion: only a durable
`graph_change_record` receipt permits projection. A visible-uncertain record
leaves the graph unchanged until locked reconciliation proves durability and
`expand` recovers its stored `nodes_added`.

## Read-only verification versus locked reconciliation

`verify-ledger` is strictly observational. It never creates a directory,
flushes a file or directory, removes a temp, promotes an effect to durable, or
projects a record. In particular, observing a correct final-only file cannot
reconstruct whether an earlier process flushed its directory entry.

Only a later mutating invocation that successfully owns the workspace lock may
reconcile. It reopens and reverifies current graph and ledger state before
acting. Recognized temps are accepted only when their exact bytes/name and
context match:

- A reservation temp must match its target/mode/provenance and the current
  verified projected graph prefix.
- An assessment temp must be exactly cursor+1, name the current head, match its
  reservation, and match raw/semantic graph pre-state.
- A topology-append temp must be exactly cursor+1, name the current head,
  contain pristine append-only snapshots, and match the raw/semantic graph
  pre-state.
- A baseline temp must match the exact persisted v1 graph bytes and genesis
  context.

With that context proven, locked reconciliation may complete a temp-only
publication, settle final+temp links naming the same inode, or flush a verified
final-only observation and its parent directories. Mismatched inodes, multiple
temps, malformed bytes, stale context, or a conflicting final fail closed
without deleting anything.

## Pending projection and recovery

One record is pending only when all of these hold:

- it is the sole record at `ledger_cursor + 1`;
- `previous_hash` equals the graph head;
- `file_sha256_before` and `state_sha256_before` match the persisted graph;
- for an assessment, every stored `nodes_before` snapshot matches and applying
  `nodes_after` produces `state_sha256_after`; or
- for a topology append, appending the stored pristine `nodes_added` produces
  `state_sha256_after`.

A locked `result` invocation recovers a pending assessment record only. It
atomically writes the stored snapshots plus new cursor/head and returns
`recovery_only: true` with `transitions: []`. It does not fully parse, reserve,
publish, or apply the incoming line. A narrow valid ID may be echoed as
`not_processed_attempt_id`.

A pending topology append is recovered only by a locked `expand` invocation;
other mutating commands stop and direct the operator to `expand`. `expand`
parses and normalizes its requested source before recovery. If those nodes
exactly equal the pending record's `nodes_added`, successful recovery completes
that request and returns `recovery_only: true`, `source_applied: true`, and
`retry_required: false`. If they differ, only the pending record is projected;
the source remains unprocessed and durable recovery returns
`source_applied: false`, `retry_required: true`.

- Durable assessment recovery returns `retry_required: true`; the unprocessed
  incoming attempt may then be submitted again. Durable topology recovery uses
  the source-matching distinction above.
- Visible-durability-uncertain recovery returns
  `verification_required: true` and `retry_required: false`; verify before
  resubmission.
- Cursor ahead, head mismatch, more than one pending record, a sequence gap,
  pre-state mismatch, or after-state mismatch is corruption and fails closed.

## Stale-lock operator gate

A killed process leaves `.teach-graph.lock`. The first later invocation must
return `TEACH_LOCK_STALE` without reconciling a temp, flushing/promoting an
effect, changing graph bytes, or removing the lock. The helper never steals a
dead-PID lock.

An operator must inspect the lock and confirm that no process owns it, then
remove that known stale lock outside the helper. Only a subsequent invocation
that acquires a fresh lock may reconcile publication state or project a
pending record. This gate applies equally to result recovery, legacy baseline
migration, topology expansion, and topology recovery.

## Effect and graph state planes

An exact effect receipt is independent of graph projection:

```json
{
  "kind": "reservation|assessment_record|legacy_baseline|graph_change_record",
  "commit_state": "not_written|durable|visible_durability_uncertain",
  "path": "assessment-ledger/...json",
  "sha256": "<SHA-256 of exact canonical effect bytes>",
  "warning": "<optional>"
}
```

For an effect, `not_written` means that operation committed no new final
publication; a published final is `durable` or
`visible_durability_uncertain`. `graph_commit_state` is separately
`not_written`, `durable`, or `visible_durability_uncertain`. Graph
`not_written` describes only the projection; a durable record may already
require later recovery.

A topology append uses the same two planes and additionally reports whether
the requested source was applied.

An ordinary durable expansion has this public shape in addition to its exact
sequence and hashes:

```json
{
  "ok": true,
  "dry_run": false,
  "expanded": true,
  "source_applied": true,
  "nodes_added": ["advanced-branch"],
  "graph_commit_state": "durable",
  "effect": {
    "kind": "graph_change_record",
    "commit_state": "durable",
    "path": "assessment-ledger/000000000003-topology-append.json",
    "sha256": "<SHA-256 of exact canonical record bytes>"
  },
  "retry_required": false
}
```

Publisher outcomes are discriminated:

```js
{ status: 'ok', effect }
{ status: 'pending', effect, error: { code, message } }
{ status: 'inspection', expected, observed, error: { code, message } }
```

The inspection branch is mandatory when a final path is absent, unreadable,
or has bytes that cannot truthfully match the expected descriptor. It is also
mandatory when a publisher returns a malformed or mismatched receipt after
publication, even if an independent re-read currently finds the exact expected
final bytes. In that case `observed_effect.sha256` may equal the expected hash,
but it remains only a current observation: it does not prove publication
durability and is not an effect receipt. Public output uses:

```json
{
  "graph_commit_state": "not_written",
  "effect_status": "inspection",
  "expected_effect": {
    "kind": "reservation|assessment_record|legacy_baseline|graph_change_record",
    "path": "assessment-ledger/...json",
    "sha256": "<expected sha256>"
  },
  "observed_effect": {
    "final_visible": true,
    "sha256": "<safely observed sha256 or null>"
  },
  "error": { "code": "<stable code>", "message": "<stable message>" },
  "inspection_required": true,
  "verification_required": true,
  "projection_pending": false,
  "projection_conflict": false,
  "retry_required": false
}
```

No ordinary `effect` field is emitted for inspection. The expected hash is
intent, never presented as observed truth. Issuance also returns
`attempt_ready: false`; result, migration, and expansion return `ok: false`
with no applied projection.

### Required outcomes

| Operation/window | Effect plane | Graph plane | Required response |
|---|---|---|---|
| Successful issuance | Reservation durable | `not_written` | `attempt_ready: true`; usable template. |
| Issuance post-link uncertainty or later identity loss | Reservation visible-uncertain or durable | `not_written` | `attempt_ready: false`, `effect_pending: true`; no template. |
| Unattestable final bytes | Inspection, no receipt | `not_written` | Inspection/verification required; no automatic retry or projection. |
| Exact result replay | Existing record verified durable | `not_written` | `replayed: true`, `applied: false`, `transitions: []`. |
| New result success | Assessment record durable | `durable` | `replayed: false`, `applied: true`. |
| New result graph flush uncertainty | Assessment record durable | `visible_durability_uncertain` | Applied and visible; verify, never blind retry. |
| Record publication uncertainty | Assessment record visible-uncertain | `not_written` | `projection_pending: true`, `verification_required: true`, no projection. |
| Durable record, pre-rename failure | Assessment record durable | `not_written` | Projection pending; later locked recovery. |
| Durable record, persisted raw/semantic mismatch | Assessment record durable | `not_written` | `projection_conflict: true`; rebuild/import required. |
| Durable record, identity/mode/lock loss only | Assessment record durable | `not_written` | Inspection-gated pending; recovery still requires persisted hash match. |
| Recovery success | Existing record durable | `durable` | Recovery-only; incoming attempt unconsumed and retryable. |
| Recovery graph flush uncertainty | Existing record durable | `visible_durability_uncertain` | Recovery visible; verification before retrying incoming attempt. |
| Topology dry run | No effect | `not_written` | `would_expand: true`, proposed sequence/hash/effect, and no mutation. |
| New topology append | Graph-change record durable | `durable` | `expanded: true`, `source_applied: true`; appended nodes are visible. |
| Topology graph flush uncertainty | Graph-change record durable | `visible_durability_uncertain` | Source is applied and visible; verify, never blind retry. |
| Matching topology recovery | Existing graph-change record durable | `durable` | `recovery_only: true`, `source_applied: true`, `retry_required: false`. |
| Different-source topology recovery | Existing graph-change record durable | `durable` | Recover pending record only; `source_applied: false`, `retry_required: true`. |
| Stale lock | No new effect | `not_written` | `TEACH_LOCK_STALE`; zero cleanup or recovery. |

`ok: true` means terminally usable/visible: ready issuance, exact replay,
applied new result or topology append, or visible recovery. Effect-pending,
projection-pending/conflict, not-ready issuance, and inspection return
`ok: false` with stable structured fields. An effect-only result is never
evidence that mastery was projected.

## Timeline eligibility

Timeline write-back is downstream of the ledger transaction. It may run only
for `replayed: false`, `applied: true`, a durable `assessment_record`, a graph
state of `durable` or `visible_durability_uncertain`, and a non-empty
transition list. Its deterministic event source is
`teach:{attempt_id}:{node}:{from}-to-{to}`.

Topology appends never create mastery transitions and are not timeline
eligible. Never write timeline events for issuance, replay, recovery-only,
effect-uncertain, projection-pending/conflict, or inspection output. Replay and
recovery carry `transitions: []` by contract.

## Portability and trust boundary

The publication protocol relies on a filesystem that supports atomic
no-overwrite hard links and directory `fsync`. Do not substitute an
overwriting rename or partial direct final write. Node has no portable
descriptor-relative conditional link/rename for every final same-user path
operation, so the workspace-owner race boundary remains the same as the graph
writer's documented boundary.

The workspace lock coordinates cooperating teach processes; it is not an
authorization boundary against a malicious workspace owner. Backup and restore
must preserve graph bytes, ledger bytes, filenames, modes, and cursor/head
together. Persistent verification trusts canonical bytes, hashes, and chain
position rather than inode identity surviving backup/restore.
