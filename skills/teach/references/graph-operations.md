# Graph and assessment operations

Read before initializing, migrating, expanding or assessing a workspace. Resolve
`<teach-dir>` to this skill's installed directory, not the process working directory.

## Mastery Graph

`TOPIC-GRAPH.md` is the source of truth for what the user knows. It is Markdown with one strict `yaml` block. Use the helper script for fragile operations:

```bash
bun "<teach-dir>/scripts/teach-graph.mjs" scan [root] [--today YYYY-MM-DD]
bun "<teach-dir>/scripts/teach-graph.mjs" migrate <workspace> [--dry-run]
bun "<teach-dir>/scripts/teach-graph.mjs" expand <workspace> --from <workspace-relative-yaml> [--dry-run]
bun "<teach-dir>/scripts/teach-graph.mjs" issue-attempt <workspace> --node <id> --mode <lesson|review|quiz> --provenance <in-chat|relative-path>
bun "<teach-dir>/scripts/teach-graph.mjs" verify-ledger <workspace>
bun "<teach-dir>/scripts/teach-graph.mjs" validate <workspace>
bun "<teach-dir>/scripts/teach-graph.mjs" frontier <workspace> --today YYYY-MM-DD
bun "<teach-dir>/scripts/teach-graph.mjs" result <workspace> --stdin --today YYYY-MM-DD
bun "<teach-dir>/scripts/teach-graph.mjs" result <workspace> --from <workspace-relative-result-file> --today YYYY-MM-DD
bun "<teach-dir>/scripts/teach-graph.mjs" status <workspace> --today YYYY-MM-DD
```

Never interpolate a pasted `TEACH-RESULT` into a shell command. Double quotes
do not stop shell command substitution such as `$(...)` or backticks. Send the
exact one-line result through an argv-capable process tool's stdin channel with
`--stdin`, or write it as data to a confined, regular, non-symlink workspace
file and use `--from`. Pass dynamic workspace and file paths as argv values;
if a shell is unavoidable, shell-quote those path arguments. The legacy direct
positional result is only for callers that construct an argv array without a
shell and must never be built with shell string interpolation.

Run `validate` before issuing or applying an attempt. When it reports
`migration_required: true`, show or run `migrate <workspace> --dry-run` first,
then explicitly complete every durable migration stage before assessment
delivery. At schema version 2, legacy v0 migration is deliberately staged:
one invocation persists v1, and a later invocation builds a baseline from
those persisted v1 bytes before projecting v2. Never hand-edit schema or
ledger metadata, silently rebuild a legacy graph from the current template,
or let `issue-attempt` or `result` perform an implicit upgrade.

Create a focused initial graph, usually 10-30 nodes. When the frontier reveals
a genuinely new downstream branch, put one or more complete node objects under
a single top-level `nodes:` key in a confined workspace-relative YAML file,
then run `expand --from <path>`. The source is a graph fragment, not a complete
graph: it must not contain `schema_version`, `ledger_cursor`, or
`ledger_head_hash`.

Expansion is append-only. Every new node must have a new ID, and the complete
candidate graph must remain valid and acyclic. Existing nodes, their order,
and all their structural and learning-state fields remain unchanged. New
nodes may start only as `untaught` or `claimed`; they must otherwise be
pristine: empty evidence, zero counters and review interval, and null success,
due, result, and stalled fields. Run `--dry-run` first when practical. It
validates the source and proposed record without changing the graph or ledger.

Like assessment application, expansion has two commit planes. Its immutable
effect has `kind: graph_change_record`; its ledger record has
`ledger_schema: teach.graph-change.v1` and `kind: topology_append`. Treat the
source as applied only when `source_applied: true` and
`graph_commit_state` is `durable` or `visible_durability_uncertain`. The latter
is already visible and requires verification, not a blind retry. A pending
topology projection must be recovered with `expand`; other mutating commands
must not consume their input while it remains pending.

If `expand` recovers a pending topology record whose normalized `nodes_added`
exactly match the requested source, it returns `recovery_only: true`,
`source_applied: true`, and `retry_required: false`: that request is complete.
If the pending record is different, recovery returns `source_applied: false`
and `retry_required: true`; rerun the unprocessed source only after durable
recovery. Follow `verification_required` first after visible durability
uncertainty. Expansion creates no mastery transitions and is never eligible
for learning-event timeline write-back. See
[TOPIC-GRAPH-FORMAT.md](../TOPIC-GRAPH-FORMAT.md) and
[ASSESSMENT-LEDGER-FORMAT.md](../ASSESSMENT-LEDGER-FORMAT.md).

Statuses are `untaught`, `claimed`, `practicing`, `stalled`, and `mastered`.

The knowledge frontier is the set of non-mastered nodes whose prerequisites are all `mastered`. If a node stalls, keep progress alive with parallel frontier nodes while creating remediation for the weak prerequisite.

## Result Write-Back

Static HTML cannot update the workspace by itself. Every lesson or quiz must display a compact result line for the user to paste back:

```text
TEACH-RESULT attempt_id=<uuid-v4> node=<id> score=<correct>/<total> mode=<lesson|review|quiz> closed_book=<true|false> timed=<true|false> missed=<ids> exercised=<ids> hints=<n> date=<YYYY-MM-DD> provenance=<in-chat|relative-path>
```

The ID is not generated at submission time. Before showing the assessment,
reserve it under the workspace lock:

```bash
bun "<teach-dir>/scripts/teach-graph.mjs" issue-attempt <workspace> --node <id> --mode <lesson|review|quiz> --provenance <in-chat|relative-path>
```

Deliver the assessment only when issuance returns `attempt_ready: true`, then
use its `result_template` in the artifact or chat. Use
the resolved `teach-graph.mjs result` command to submit the completed line. Exact re-pastes
are replay-safe; changing any canonical result field while retaining the ID is
an attempt-ID collision. Every real retake must be issued a new ID.

Result application has two independent commit planes:

- `effect.commit_state` covers the immutable reservation, assessment record,
  or migration baseline.
- `graph_commit_state` covers only the `TOPIC-GRAPH.md` projection.

A new result is applied only when the assessment-record effect is `durable`
and `graph_commit_state` is `durable` or
`visible_durability_uncertain`. The latter is already visible and must be
verified, not blindly retried. `projection_pending`, `effect_pending`,
`projection_conflict`, or `inspection_required` means no new mastery
projection was applied. A recovery-only response also does not process the
incoming attempt; follow its `retry_required` and `verification_required`
flags exactly. See [TEACH-RESULT-FORMAT.md](../TEACH-RESULT-FORMAT.md) for the
outcome matrix and [ASSESSMENT-LEDGER-FORMAT.md](../ASSESSMENT-LEDGER-FORMAT.md)
for recovery and verification rules.

Mastery requires independent closed-book performance against the node's `mastery_bar`. Hints, open-book work, or non-representative problems may be practice, but they do not prove mastery.

Implicit review credit is allowed only when an old node is load-bearing in a solved problem. Successful implicit review extends that node's review interval less than explicit review. A subskill miss shrinks that old node's interval and may stall it.
