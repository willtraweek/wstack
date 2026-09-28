# TEACH-RESULT Format

Lessons, quizzes, and in-chat checks cannot update the workspace directly.
Every real assessment therefore receives a durable attempt identity before it
is delivered, then returns one compact result line for replay-safe write-back.

## Issue before delivery

Reserve the attempt while the workspace graph and ledger are locked:

```bash
bun skills/teach/scripts/teach-graph.mjs issue-attempt <workspace> \
  --node <id> \
  --mode <lesson|review|quiz> \
  --provenance <in-chat|workspace-relative-path>
```

The command binds a canonical lower-case UUID v4 to the target node, mode,
provenance, and current projected ledger prefix. Deliver the assessment only
when the JSON response contains at least these fields:

```json
{
  "ok": true,
  "attempt_ready": true,
  "graph_commit_state": "not_written",
  "effect": {
    "kind": "reservation",
    "commit_state": "durable"
  },
  "attempt_id": "550e8400-e29b-41d4-a716-446655440000",
  "result_template": "TEACH-RESULT attempt_id=550e8400-e29b-41d4-a716-446655440000 ..."
}
```

Embed the returned `result_template` in a static artifact or use it in chat.
If `attempt_ready` is false, do not deliver the assessment and do not invent,
repair, or reuse another ID. A real retake gets a newly issued ID. Retrying the
paste of one completed attempt keeps its original ID.

That projected prefix may end at an assessment, legacy baseline, or
`teach.graph-change.v1` topology-append record. Intervening topology records
therefore make gaps between assessment sequence numbers normal; every record
kind still participates in the same contiguous ledger sequence and hash chain.

## Standard line

```text
TEACH-RESULT attempt_id=<uuid-v4> node=<id> score=<correct>/<total> mode=<lesson|review|quiz> closed_book=<true|false> timed=<true|false> missed=<ids> exercised=<ids> hints=<n> date=<YYYY-MM-DD> provenance=<in-chat|relative-path>
```

Example:

```text
TEACH-RESULT attempt_id=550e8400-e29b-41d4-a716-446655440000 node=frontier-selection score=4/5 mode=lesson closed_book=true timed=false missed=prerequisite-relationships exercised=prerequisite-relationships hints=0 date=2026-07-09 provenance=lessons/0001-frontier-selection.html
```

## Fields

- `attempt_id`: canonical lower-case UUID v4 returned by `issue-attempt` for
  this exact assessment.
- `node`: target graph node ID.
- `score`: correct answers over total representative tasks; both values are
  safe non-negative integers, total is positive, and correct cannot exceed
  total.
- `mode`: `lesson`, `review`, or `quiz`; it must match the reservation.
- `closed_book`: `true` only if the learner did not use references.
- `timed`: `true` for timed review or automaticity checks.
- `missed`: comma-separated target/subskill IDs, or exactly `none` or `null`
  for an empty list.
- `exercised`: comma-separated older nodes exercised as load-bearing
  subskills, or exactly `none` or `null` for an empty list.
- `hints`: safe non-negative integer count.
- `date`: the learner's local assessment date in `YYYY-MM-DD` form.
- `provenance`: exactly `in-chat`, or the normalized workspace-relative path
  bound by the reservation.

All eleven fields must appear exactly once. Unknown or duplicate fields are
rejected. IDs inside each list must be non-empty and unique; the same ID may
appear once in both lists. Legacy lines without `attempt_id` or `provenance`
are rejected with an instruction to issue identity before the attempt. There
is no accept-once compatibility path and `result` never creates an ID.

Artifact provenance uses `/` separators and cannot contain whitespace,
backslashes, control characters, empty segments, `.`, `..`, or an absolute
path. Issuance checks the intended path lexically, so the artifact need not yet
exist. A new result must resolve that path to a confined regular non-symlink
file; the ledger stores its exact byte size and SHA-256. `in-chat` stores no
invented artifact hash.

## New-attempt validation

For a syntactically valid ID not already present in assessment history, the
helper requires a verified immutable reservation with exactly matching node,
mode, and provenance. An unreserved or mismatched ID is rejected before an
assessment record or graph write.

Before mutation, the helper also validates one unambiguous mutation scope:

- The target must not appear in `exercised`; it already has one explicit
  mutation path.
- Every non-target ID in `missed` must also appear in `exercised`.
- Every `exercised` ID must appear in the target node's declared `exercises`
  array.
- A passing target must not also appear in `missed`.
- A `lesson` target must have mastered prerequisites and must not itself be
  mastered.
- A `practicing` or `stalled` lesson target with a future `next_due` remains
  in cooldown. Due remediation still uses `mode=lesson`.
- `review` and `quiz` targets must currently be mastered.

Any pre-publication validation failure leaves graph bytes and the immutable
assessment-record set unchanged.

## Chronology

Chronology applies only to a new attempt:

- `date` cannot be later than the machine's actual local wall-clock calendar
  date. `--today` controls frontier display only and cannot authorize a future
  assessment.
- `date` cannot precede the latest committed assessment date for any node in
  the mutation scope, including exercised or missed subskills.
- Distinct attempts on the same date are legal and ordered by ledger sequence.
- Migrated workspaces enforce chronology floors derived from legacy
  `last_result`, then `last_success`.

Out-of-order backfill is refused with `rebuild/import required`; the helper
does not rewrite later history or silently recalculate review intervals.

## Mastery rules

- A passing score with `closed_book=true` and `hints=0` can update mastery.
- Hints, open-book work, or non-representative tasks can update practice
  evidence but do not prove mastery.
- Successful explicit review roughly doubles `review_interval_days`.
- Successful implicit review multiplies `review_interval_days` by `1.5`.
- Failed target performance shrinks the interval to one day and may mark the
  node `stalled`.
- Failed subskills listed in `missed` shrink those subskill intervals even if
  the target node passes.

## Submit a result

```bash
bun skills/teach/scripts/teach-graph.mjs result <workspace> \
  --stdin --today YYYY-MM-DD

bun skills/teach/scripts/teach-graph.mjs result <workspace> \
  --from <workspace-relative-result-file> --today YYYY-MM-DD
```

Treat the result as data, never as shell source. Do not place a pasted result
inside either single or double shell quotes and interpolate it into a command;
double quotes still execute `$(...)` and backticks. Use an argv-capable process
tool's stdin channel for `--stdin`, or store the exact one-line result in a
confined, regular, non-symlink workspace file for `--from`. Dynamic workspace
and file paths must also be passed as argv values or correctly shell-quoted.

The helper verifies the full immutable ledger under the workspace lock before
publishing a new assessment. It publishes the assessment record first, then
projects its stored node snapshots and ledger cursor/head through the one
atomic graph replacement.

`result` never creates or applies a topology change. If the ledger has a
pending `topology_append`, the attempt remains unprocessed and the operator is
directed to recover it with:

```bash
bun skills/teach/scripts/teach-graph.mjs expand <workspace> \
  --from <workspace-relative-yaml>
```

After durable recovery, retry the unprocessed result according to the returned
guidance. If topology recovery is visibly durability-uncertain, verify before
retrying anything.

## Replay and collision behavior

Replay lookup occurs after syntactic canonicalization but before current graph
eligibility, chronology, or provenance-file checks:

- Same `attempt_id` and same canonical result hash: return `replayed: true`,
  `applied: false`, the original sequence/hash/outcome, and
  `transitions: []`. No record or graph mutation occurs, and a moved or
  deleted historic artifact does not block replay.
- Same `attempt_id` with any changed canonical field: fail as an attempt-ID
  collision with no writes.
- New `attempt_id`: require the matching reservation and run all new-attempt
  checks.

An exact replay remains a replay after newer attempts have committed. The
empty transition list is load-bearing: replay never emits another optional
timeline event.

## Two commit planes

`effect` and `graph_commit_state` are independent:

```json
{
  "graph_commit_state": "not_written|durable|visible_durability_uncertain",
  "effect": {
    "kind": "reservation|assessment_record|legacy_baseline|graph_change_record",
    "commit_state": "not_written|durable|visible_durability_uncertain",
    "path": "assessment-ledger/...json",
    "sha256": "<64 lower-case hex>",
    "warning": "<optional>"
  }
}
```

An effect receipt describes one exact canonical immutable file.
`not_written` means no new final publication was committed by that effect
operation; successful publication uses `durable`, while a visible final whose
directory durability is not proven uses `visible_durability_uncertain`.
Graph state says only what happened to `TOPIC-GRAPH.md`;
`graph_commit_state: not_written` does not mean no reservation or record
became visible.

A new result is applied only when:

- `effect.kind` is `assessment_record` and its `commit_state` is `durable`;
- `graph_commit_state` is `durable` or
  `visible_durability_uncertain`; and
- output says `replayed: false` and `applied: true`.

A visible-durability-uncertain graph is already visible. Follow
`verification_required`; do not submit the attempt again as a new mutation.

### Inspection outcome

If publication made a final name visible but the helper cannot truthfully
attest the expected bytes, there is no ordinary `effect` receipt. Public output
uses this structured branch:

```json
{
  "ok": false,
  "graph_commit_state": "not_written",
  "effect_status": "inspection",
  "expected_effect": {
    "kind": "assessment_record",
    "path": "assessment-ledger/000000000001-550e8400-e29b-41d4-a716-446655440000.json",
    "sha256": "<expected sha256>"
  },
  "observed_effect": {
    "final_visible": true,
    "sha256": "<observed sha256 or null>"
  },
  "error": {
    "code": "<stable code>",
    "message": "<stable message>"
  },
  "inspection_required": true,
  "verification_required": true,
  "projection_pending": false,
  "projection_conflict": false,
  "retry_required": false
}
```

For issuance this also means `attempt_ready: false`; for result or migration
it means no graph projection was applied. `expected_effect` describes intent,
not observed truth. The helper never unlinks or repairs the surprising final
path automatically.

## Outcome matrix

| Situation | Immutable effect | Graph state | Required interpretation |
|---|---|---|---|
| Ready issuance | Reservation `durable` | `not_written` | `ok: true`, `attempt_ready: true`; assessment may be delivered. |
| Issuance uncertainty or post-effect identity loss | Reservation visible-uncertain or durable | `not_written` | `ok: false`, `attempt_ready: false`, `effect_pending: true`; no usable result template. |
| Published bytes cannot be attested | No receipt; structured expected/observed inspection | `not_written` | Inspection and verification required; no automatic retry or projection. |
| Exact replay | Existing assessment record verified durable | `not_written` | `replayed: true`, `applied: false`, `transitions: []`; no mutation. |
| New result success | Assessment record `durable` | `durable` | `ok: true`, `replayed: false`, `applied: true`. |
| New result, graph flush uncertain after rename | Assessment record `durable` | `visible_durability_uncertain` | Applied and visible; verification required, never blind retry. |
| Record link visible but effect durability uncertain | Assessment record visible-uncertain | `not_written` | `projection_pending: true`, `verification_required: true`, `retry_required: false`; no mastery projection. |
| Durable record followed by a safe pre-rename failure | Assessment record `durable` | `not_written` | Projection pending; a later locked invocation may recover from stored snapshots. |
| Durable record plus persisted raw/semantic pre-state mismatch | Assessment record `durable` | `not_written` | `projection_conflict: true`; rebuild/import required, not automatic recovery. |
| Durable record plus identity/mode/lock loss only | Assessment record `durable` | `not_written` | Inspection-gated projection pending; later recovery still requires persisted hashes to match. |
| Durable recovery | Existing record `durable` | `durable` | `recovery_only: true`; incoming line was not processed and may be retried when `retry_required: true`. |
| Recovery graph flush uncertain | Existing record `durable` | `visible_durability_uncertain` | Recovery is visible; verify first, and do not retry the unprocessed input yet. |
| Pending topology append | Existing graph-change record | `not_written` | `result` does not process the attempt; recover through `expand`, then follow retry/verification guidance. |
| Stale workspace lock | No new effect | `not_written` | `TEACH_LOCK_STALE`; the helper performs no cleanup or recovery until an operator clears the inspected stale lock. |

`ok: true` means the requested operation is terminally usable or visible:
ready issuance, exact replay, applied new result, or visible recovery. Effect
pending, projection pending/conflict, inspection, and not-ready issuance use
`ok: false` with structured flags and a nonzero CLI exit.

When recovery finds exactly one valid record at `ledger_cursor + 1`, it
projects a pending assessment record only and does not process the incoming
line. Preserve `not_processed_attempt_id` and obey `retry_required` and
`verification_required`; do not assume the submitted attempt was consumed. A
pending topology append is recovered by `expand`, not `result`.

For the ledger schemas, append-only rules, read-only verification, and locked
reconciliation protocol, see
[ASSESSMENT-LEDGER-FORMAT.md](./ASSESSMENT-LEDGER-FORMAT.md).
