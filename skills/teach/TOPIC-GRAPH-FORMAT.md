# TOPIC-GRAPH.md Format

`TOPIC-GRAPH.md` is the canonical current-state projection for prerequisite
structure, learner state, and review scheduling in a teach workspace. The
immutable ledger is the authoritative history explaining that projection. The
graph is Markdown with exactly one `yaml` or `yml` fenced block. Other fenced
languages may appear in the surrounding Markdown, but a second YAML/YML block
is ambiguous and invalid.

## Template

````md
---
title: "{Topic} Knowledge Graph"
type: concept
---

# {Topic} Knowledge Graph

```yaml
schema_version: 2
ledger_cursor: 0
ledger_head_hash: null
nodes:
  - id: prerequisite-relationships
    label: "Prerequisite relationships"
    requires: []
    status: mastered
    mastery_bar: "Can explain why a dependency graph beats a fixed syllabus."
    evidence: ["learning-records/0001-prerequisite-graphs.md"]
    exercises: []
    last_success: "2026-07-07"
    next_due: "2026-07-14"
    review_interval_days: 7
    success_count: 1
    failure_count: 0

  - id: frontier-selection
    label: "Knowledge frontier selection"
    requires: ["prerequisite-relationships"]
    status: practicing
    mastery_bar: "Can choose the next unlocked node and justify why it is ready."
    evidence: []
    exercises: ["prerequisite-relationships"]
    last_success: null
    next_due: null
    review_interval_days: 0
    success_count: 0
    failure_count: 0
```
````

## Schema version and migration

`schema_version` is a required top-level canonical non-negative safe-integer
token in current graph files: no sign, decimal, quotes, or leading zeroes
(except the token `0`). The canonical format is version `2`. A graph with no
version key, or an explicit `schema_version: 0`, is readable legacy version 0;
version 1 is the persisted migration boundary introduced before the immutable
assessment ledger. `issue-attempt` and `result` never upgrade either legacy
version implicitly.

From the repository root, inspect and migrate one workspace explicitly:

```bash
bun skills/teach/scripts/teach-graph.mjs migrate <workspace> --dry-run
bun skills/teach/scripts/teach-graph.mjs migrate <workspace>
```

A dry run leaves graph bytes, file identity, and ledger layout unchanged. From
v0 it reports both required stages, `0->1` and `1->2`; it does not pretend they
can be committed in one replacement. From persisted v1 it also reports the
proposed baseline path and SHA-256 inputs without creating a directory, temp,
record, or graph edit.

Migration is intentionally staged:

1. A real invocation on v0 atomically persists only v1, creates no ledger, and
   returns `migration_incomplete: true`, `from_version: 0`, and
   `to_version: 1`. The transform adds only the v1 envelope and preserves all
   node values and surrounding Markdown.
2. Only after v1 exists on disk may a later invocation hash those exact locked
   bytes, publish one immutable `legacy_baseline` record, and project v2 with
   `ledger_cursor: 1` and `ledger_head_hash` equal to that record's hash.

A durable v0→v1 response may include a paste-ready `next_stage` instruction.
If that graph replacement is `visible_durability_uncertain`, first follow
`verification_required`; there is no safe automatic second-stage instruction.
The next locked migration inspects the version actually persisted and settles
the workspace directory before deciding which stage is safe. A pure in-memory
v0→v2 migration is refused because the baseline must describe bytes that were
really persisted as v1.

A graph created directly at v2 starts at cursor 0/head null and has no fake
baseline. Its first assessment is sequence 1. Migrating a legacy v1 graph
creates the baseline at sequence 1, so its first new assessment is sequence 2.
Completed migration is idempotent; a future version is refused rather than
downgraded.

If a baseline final is visible but not proven directory-durable, v1 remains
unchanged and verification/locked reconciliation is required. If the baseline
is durable but graph publication fails before rename, that one baseline is a
pending projection; a later safely locked migration verifies it and projects
v2 exactly once. A stale workspace lock blocks both forms of recovery until an
operator has inspected and explicitly removed that known stale lock.

Migration JSON reports two independent planes. `graph_commit_state` is
`not_written`, `durable`, or `visible_durability_uncertain` for the graph.
When v1→v2 publishes a baseline, `effect` separately reports its kind, path,
SHA-256, and commit state. The graph may advance only from a durable baseline.
An effect-only result leaves v1 unchanged and reports projection/verification
guidance; never infer one plane from the other. See
[ASSESSMENT-LEDGER-FORMAT.md](./ASSESSMENT-LEDGER-FORMAT.md).

## Ledger projection metadata

Version 2 adds two required top-level keys before `nodes`:

- `ledger_cursor`: canonical non-negative integer from 0 through the maximum
  12-digit ledger sequence. It is the highest immutable record already
  projected into the graph.
- `ledger_head_hash`: `null` exactly when the cursor is 0; otherwise the
  64-character lower-case SHA-256 `record_hash` at that sequence.

These fields are projection metadata, not event history. The immutable files
under `assessment-ledger/` are the evidence source. Its one sequence may
contain assessment records, a legacy baseline, and append-only topology-change
records. Semantic graph-state hashing includes `schema_version` and normalized
nodes but deliberately omits cursor/head, avoiding a cycle between a record
hash and the graph head that stores it.

Do not hand-edit, remove, or advance cursor/head, and do not hand-edit, rename,
or reorder ledger files. The helper verifies sequence, hash chain, snapshots,
graph cursor, and graph head as one contract. A manual metadata or ledger edit
is invalid even if the YAML still parses.

## Required Fields

Every node must have:

- `id`: string containing a lowercase kebab-case stable identifier.
- `label`: string containing a human-readable title.
- `requires`: array of prerequisite node-id strings.
- `status`: string equal to `untaught`, `claimed`, `practicing`, `stalled`, or
  `mastered`.
- `mastery_bar`: string containing an observable performance standard, written
  before assessment.
- `evidence`: array of learning-record, result-summary, or source-note strings.
- `exercises`: array of older node-id strings this node can exercise as
  subskills.

Required fields must be present with exactly these types. A scalar is not a
substitute for a one-item array, and array items must be strings.

The version-2 YAML block's only top-level keys are `schema_version`,
`ledger_cursor`, `ledger_head_hash`, and `nodes`, in that order. Versions 0 and
1 permit only `schema_version` and `nodes`; they must not declare ledger
metadata. Unknown or duplicate top-level keys are errors, and envelope keys
cannot appear after `nodes`.

## Optional Fields

- `last_success`: non-empty `YYYY-MM-DD` string or `null`.
- `next_due`: non-empty `YYYY-MM-DD` string or `null`.
- `review_interval_days`: non-negative integer number; use `0` before a node
  enters scheduling, and a positive value for mastered review intervals or
  practicing/stalled retry intervals.
- `success_count`: non-negative integer number.
- `failure_count`: non-negative integer number.
- `last_result`: string containing the latest `TEACH-RESULT` summary, or
  `null`.
- `stalled_reason`: string containing a short reason when `status: stalled`,
  or `null`.

Optional fields may be omitted and receive their documented defaults. When
present, they must have the exact listed type: quoted numbers, decimals,
negative numbers, booleans, and empty date strings are invalid rather than
coercible input.

## Rules

- Self-reported prior knowledge starts as `claimed`, not `mastered`.
- A node becomes `mastered` only after independent closed-book performance
  clears its `mastery_bar`.
- The knowledge frontier is every non-mastered node whose `requires` are all
  `mastered`.
- Do not teach a node outside the frontier unless the session is explicitly
  remediating a stalled node.
- If a node stalls, continue progress on parallel frontier nodes and create
  remediation for the missing subskill.
- Implicit review credit applies only when an old node is load-bearing in a
  solved problem. Mere mention does not count.
- Keep the initial graph focused, usually 10-30 nodes. Expand lazily as the
  frontier advances, but use the locked `expand` command once an attempt has
  been issued or immutable ledger history exists; never append nodes directly
  to the graph projection.
- Node keys are an exact allowlist. Unknown keys and duplicate keys are errors;
  the helper does not silently drop or overwrite them. Duplicate node IDs are
  also errors.
- Node dashes may sit at any consistent indent; the bundled helper accepts
  both 0-space and the canonical 2-space style shown above.
- Block-list items must be at least as indented as their owning key. YAML's
  indentless-sequence form at the same indent as the key is accepted; an item
  outdented from the key is rejected.
- The helper rejects lines it cannot parse instead of silently skipping them,
  so run `validate` after hand edits during initial setup. Once an attempt has
  been issued or immutable history exists, use the supported mutating commands
  instead.
- `next_due` on a non-mastered node records when it is ready to retry; the
  due-review queue itself only draws from `mastered` nodes.
- A `practicing` or `stalled` node with `next_due` later than today is cooling
  down. The helper excludes it from lessons and remediation until that date,
  reports `{ id, status, next_due }` entries in `cooling_down_nodes`, and
  exposes the earliest entry as `next_retry` (or `null` when none are cooling).
- `stalled_nodes` remains the full stalled-state list; `ready_stalled_nodes`
  is the subset whose retry date has arrived and can be remediated now.
- If no review, quiz, frontier lesson, or ready remediation is available while
  a node cools down, the next action is `wait`, not premature re-teaching.

## Append-only expansion

Create a workspace-relative YAML fragment with exactly one top-level `nodes:`
key and one or more complete node objects, then inspect or apply it from the
repository root:

```bash
bun skills/teach/scripts/teach-graph.mjs expand <workspace> --from expansion.yaml --dry-run
bun skills/teach/scripts/teach-graph.mjs expand <workspace> --from expansion.yaml
```

The source is raw graph YAML, not Markdown and not a complete graph. It must
not contain `schema_version`, `ledger_cursor`, or `ledger_head_hash`. Every
node supplies the full normalized shape, including fields that are optional in
`TOPIC-GRAPH.md`:

```yaml
nodes:
  - id: advanced-branch
    label: "Advanced branch"
    requires: ["basics"]
    status: untaught
    mastery_bar: "Can complete the representative advanced task independently."
    evidence: []
    exercises: ["basics"]
    last_success: null
    next_due: null
    review_interval_days: 0
    success_count: 0
    failure_count: 0
    last_result: null
    stalled_reason: null
```

Expansion obeys all of these rules:

- The current graph is schema v2 and its complete ledger is verified and fully
  projected before a new record is prepared.
- The source path is normalized, workspace-relative, confined, and resolves to
  a regular non-symlink file. `TOPIC-GRAPH.md` itself cannot be the source.
- At least one node is supplied. IDs are unique within the source and do not
  collide with the current graph.
- Existing nodes, their graph order, and every existing field remain exactly
  unchanged. New nodes append in source order.
- `requires` and `exercises` may name current nodes or other nodes in the same
  batch, but the complete result must resolve every reference and remain
  acyclic.
- Each new node starts as `untaught` or `claimed`. `evidence` is empty;
  `review_interval_days`, `success_count`, and `failure_count` are zero; and
  `last_success`, `next_due`, `last_result`, and `stalled_reason` are null.
- The operation is all-or-nothing. `--dry-run` reports the proposed immutable
  record and effect without changing graph or ledger state.

A real expansion first publishes an immutable `teach.graph-change.v1`
`topology_append` record, then atomically projects the appended nodes and new
cursor/head. Its effect receipt uses `kind: graph_change_record`. Treat the
source as complete only when `source_applied: true` and the graph commit is
visible. A `visible_durability_uncertain` graph is already visible and must be
verified rather than blindly retried.

If a prior topology record is pending, only `expand` may recover its graph
projection. When its normalized `nodes_added` exactly equal the requested
source, successful recovery returns `source_applied: true` and
`retry_required: false`; the requested expansion is complete. When they
differ, recovery does not process the source and returns
`source_applied: false`, `retry_required: true` after durable recovery. A
read-only dry run reports recovery requirements but never projects or
reconciles them.

Append-only expansion supports new downstream branches whose dependencies
point to existing or simultaneously appended nodes. It cannot rename, delete,
split, reorder, or add a new prerequisite to an existing node. Those changes
require a future topology-patch or rebuild/import workflow rather than a hand
edit.

## Workspace write safety

The workspace argument may resolve through a symlink, but `TOPIC-GRAPH.md`
itself must be a regular non-symlink inside the canonical workspace. Mutations
are serialized by `.teach-graph.lock` and publish the complete validated graph
with a same-directory atomic replacement. The helper preserves exact valid
UTF-8 prose outside the YAML fence and the graph's POSIX permission bits.

After an attempt has been issued or immutable ledger history begins, manual
edits to any graph node are unsupported and may invalidate its assessment
basis or verified history even if the YAML remains syntactically valid. Use
`expand` for supported structural growth and `result` for assessment-state
changes.

`TEACH_LOCK_BUSY` and `TEACH_GRAPH_CHANGED` mean no new graph projection was
applied; inspect the named workspace or holder and retry only after the
conflict is resolved. An immutable effect may still exist if a structured
two-plane response says so, so never reduce such output to a generic no-write
error.
`TEACH_LOCK_STALE` also performs no write: the helper never steals even a
dead-PID lock, reconciles no ledger temp, and projects no pending record. An
operator must inspect the named lock and remove it only after confirming that
no process owns it. Only a later successfully locked invocation may reconcile
or recover. Never delete a fresh lock held by a live process.

A graph `visible_durability_uncertain` result is different: the replacement
is already visible, but a post-rename flush or close failed. Do not replay that
mutation automatically; follow `verification_required`. A successful graph
commit may separately include cleanup `warnings` (for example, an owned lock
that could not be removed); inspect the warning while treating the graph
update as already applied. `projection_pending`, `projection_conflict`, and
`inspection_required` mean the candidate graph was not projected.

Atomic replacement creates a new inode. Node builtins do not portably preserve
file ownership, ACLs, or extended attributes, so the supported contract covers
content and permission bits only. Stop before using the helper if a workspace
depends on owner/ACL/xattr metadata. The lock coordinates cooperating teach
processes; it is not an authorization boundary against a malicious owner of the
workspace. Final inode checks and unpredictable temporary names narrow path
races, but Node has no descriptor-relative conditional rename for the final
same-user path operation.

## Helper

Use the bundled helper for validation and routing:

```bash
bun scripts/teach-graph.mjs migrate <workspace> --dry-run
bun scripts/teach-graph.mjs migrate <workspace>
bun scripts/teach-graph.mjs expand <workspace> --from <workspace-relative-yaml> --dry-run
bun scripts/teach-graph.mjs expand <workspace> --from <workspace-relative-yaml>
bun scripts/teach-graph.mjs verify-ledger <workspace>
bun scripts/teach-graph.mjs validate <workspace>
bun scripts/teach-graph.mjs frontier <workspace> --today YYYY-MM-DD
```
