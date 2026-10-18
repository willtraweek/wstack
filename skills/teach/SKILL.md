---
name: teach
version: 1.1.0
description: Teach the user a new skill or concept in a stateful, graph-backed mastery workspace with lessons, prerequisite tracking, review scheduling, mastery gates, and learning records.
triggers:
  - "teach me"
  - "teach me about"
  - "I want to learn"
  - "help me learn"
  - "quiz me on what I've learned"
  - "what's due for review"
  - "what do I need to practice"
  - "what should I learn next"
  - "start a lesson on"
  - "what's my zone of proximal development on"
  - "knowledge frontier"
  - "mastery graph"
  - "teach graph"
  - "TEACH-RESULT"
  - "learning workspace"
argument-hint: "What would you like to learn about?"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.1.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/productivity/teach
  notes: "Upstream treats the current directory as the teaching workspace. This gbrain adaptation adds a mastery graph, review scheduler, and result write-back loop."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Teach

> Started from `mattpocock/skills`, licensed MIT.

Teach the user a new skill or concept across multiple sessions. Every session must operate inside a durable teaching workspace, not as one-off Q&A.

## Teaching Workspace

Before creating or updating any state, confirm one teaching workspace with the user. Suggest `~/brain/learning/<topic-slug>/`, resolve every relative path beneath that selected root, and use the process current directory only when the user explicitly confirms it as the workspace. The state of learning is captured in these files:

- `MISSION.md`: the concrete reason the user is learning the topic. Use [MISSION-FORMAT.md](./MISSION-FORMAT.md).
- `TOPIC-GRAPH.md`: the canonical prerequisite graph and learner state. Use [TOPIC-GRAPH-FORMAT.md](./TOPIC-GRAPH-FORMAT.md).
- `assessment-ledger/`: immutable attempt reservations and hash-chained assessment history. Use [ASSESSMENT-LEDGER-FORMAT.md](./ASSESSMENT-LEDGER-FORMAT.md).
- `STATUS.md`: current progress, next action, due review summary, and accountability commitment. Use [STATUS-FORMAT.md](./STATUS-FORMAT.md).
- `RESOURCES.md`: trusted resources and wisdom communities. Use [RESOURCES-FORMAT.md](./RESOURCES-FORMAT.md).
- `GLOSSARY.md`: canonical terms once the user can use them correctly. Use [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).
- `./learning-records/*.md`: decision-grade evidence of prior knowledge, genuine understanding, corrected misconceptions, or mission shifts. Use [LEARNING-RECORD-FORMAT.md](./LEARNING-RECORD-FORMAT.md).
- `./lessons/*.html`: one self-contained lesson artifact for a tightly scoped frontier node.
- `./quizzes/*.html`: broad timed review artifacts for interleaved closed-book retrieval.
- `./reference/*.html`: compact reference sheets, algorithms, glossaries, routines, or other reusable knowledge.
- `./assets/*`: reusable lesson and quiz components.
- `NOTES.md`: teaching preferences and scratchpad notes.

## Core Loop

Run sessions through this loop:

1. Select and confirm the teaching workspace root before creating or updating any state; suggest `~/brain/learning/<topic-slug>/` and use the process current directory only when the user explicitly confirms it.
2. Establish or confirm `MISSION.md`.
3. Build the initial `TOPIC-GRAPH.md`, or expand an established graph through
   the locked `expand` command. Once an attempt has been issued or immutable
   ledger history exists, never append or edit graph structure by hand.
4. Run a lightweight diagnostic when prior knowledge is unknown: self-report plus a few closed-book probes. Mark self-reported knowledge as `claimed`; promote it only after evidence.
5. Run `scripts/teach-graph.mjs frontier <workspace>` to compute due reviews, stalled nodes, and unlocked frontier nodes.
6. Start with capped interleaved due review when needed.
7. Teach only nodes whose prerequisites are mastered.
8. Before delivering any static or in-chat assessment, run `issue-attempt` for its target, mode, and intended provenance. Deliver it only when the command returns `attempt_ready: true`, and embed the returned result template or prefix. A retake gets a new ID; a paste retry keeps the original ID.
9. End each lesson or quiz with a mastery gate and the issued `TEACH-RESULT` line. Use [TEACH-RESULT-FORMAT.md](./TEACH-RESULT-FORMAT.md).
10. Apply the line with `result`. Treat new evidence as applied only when its immutable assessment record is durable and its graph projection is visible, or when the helper confirms an exact replay. Never infer mastery from an effect-only or inspection-required response.
11. Write a learning record when understanding, prior knowledge, misconception repair, or mission movement is established.
12. Update `STATUS.md` at session close with the confirmed graph delta, next due review, next recommended lesson, and user commitment.

## Mastery Graph

`TOPIC-GRAPH.md` is the source of truth for what the user knows. It is Markdown with one strict `yaml` block. Use the helper script for fragile operations:

```bash
bun scripts/teach-graph.mjs scan [root] [--today YYYY-MM-DD]
bun scripts/teach-graph.mjs migrate <workspace> [--dry-run]
bun scripts/teach-graph.mjs expand <workspace> --from <workspace-relative-yaml> [--dry-run]
bun scripts/teach-graph.mjs issue-attempt <workspace> --node <id> --mode <lesson|review|quiz> --provenance <in-chat|relative-path>
bun scripts/teach-graph.mjs verify-ledger <workspace>
bun scripts/teach-graph.mjs validate <workspace>
bun scripts/teach-graph.mjs frontier <workspace> --today YYYY-MM-DD
bun scripts/teach-graph.mjs result <workspace> --stdin --today YYYY-MM-DD
bun scripts/teach-graph.mjs result <workspace> --from <workspace-relative-result-file> --today YYYY-MM-DD
bun scripts/teach-graph.mjs status <workspace> --today YYYY-MM-DD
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
[TOPIC-GRAPH-FORMAT.md](./TOPIC-GRAPH-FORMAT.md) and
[ASSESSMENT-LEDGER-FORMAT.md](./ASSESSMENT-LEDGER-FORMAT.md).

Statuses are `untaught`, `claimed`, `practicing`, `stalled`, and `mastered`.

The knowledge frontier is the set of non-mastered nodes whose prerequisites are all `mastered`. If a node stalls, keep progress alive with parallel frontier nodes while creating remediation for the weak prerequisite.

## Philosophy

Deep learning needs:

- **Knowledge**, captured from high-trust resources.
- **Skills**, acquired through active practice and feedback.
- **Wisdom**, gained by testing skills with practitioners or communities.

Never rely on parametric memory alone for lesson claims. Ground knowledge in `RESOURCES.md` and citations.

### Fluency vs Storage Strength

Fluency strength is in-the-moment recall. Storage strength is durable retention. Prefer storage strength. Use desirable difficulty:

- closed-book retrieval practice,
- spacing,
- interleaving,
- timed broad-coverage review,
- automaticity drills for low-level skills,
- deliberate practice against specific weaknesses.

Do not confuse familiarity, lesson completion, or assisted success with mastery.

## Lessons

A lesson is a self-contained HTML file in `./lessons/`, titled `NNNN-<dash-case-name>.html`.

Each lesson teaches exactly one graph node and declares:

- the target node id,
- the prerequisites it assumes,
- older nodes it exercises as load-bearing subskills,
- the prewritten mastery bar from `TOPIC-GRAPH.md`.

Structure lessons as 2-4 minimum-effective-dose cycles:

1. short explanation or one worked example,
2. active problem,
3. immediate feedback,
4. next active problem.

The learner should spend most of the lesson solving, not reading. For beginners, use direct instruction and worked examples before problems. For practiced nodes, use problem-first practice and explain on demand. End every lesson with a closed-book mastery check.

Lessons should be beautiful, short, mission-tied, and printable. Link to relevant lessons, references, and the primary trusted source. Remind the user to ask follow-up questions.

## Review And Quizzes

At session start, run `frontier`. If mastered nodes are due or overdue, open with a short interleaved warm-up capped at about five minutes. Review must be closed-book production, not re-reading.

Generate a broad timed quiz in `./quizzes/` when:

- every fifth session is starting, or
- six or more nodes are due.

Quizzes should sample across mastered nodes, interleave topics, and surface illusions of comprehension. Use `TEACH-RESULT` write-back just like lessons.
For a multi-node quiz, reserve one primary target, list every other assessed
node in `exercised`, and list every missed secondary node in both `missed` and
`exercised`. That one immutable result then projects evidence to the complete
quiz scope without inventing a composite node ID.

## Result Write-Back

Static HTML cannot update the workspace by itself. Every lesson or quiz must display a compact result line for the user to paste back:

```text
TEACH-RESULT attempt_id=<uuid-v4> node=<id> score=<correct>/<total> mode=<lesson|review|quiz> closed_book=<true|false> timed=<true|false> missed=<ids> exercised=<ids> hints=<n> date=<YYYY-MM-DD> provenance=<in-chat|relative-path>
```

The ID is not generated at submission time. Before showing the assessment,
reserve it under the workspace lock:

```bash
bun scripts/teach-graph.mjs issue-attempt <workspace> --node <id> --mode <lesson|review|quiz> --provenance <in-chat|relative-path>
```

Deliver the assessment only when issuance returns `attempt_ready: true`, then
use its `result_template` in the artifact or chat. Use
`scripts/teach-graph.mjs result` to submit the completed line. Exact re-pastes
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
flags exactly. See [TEACH-RESULT-FORMAT.md](./TEACH-RESULT-FORMAT.md) for the
outcome matrix and [ASSESSMENT-LEDGER-FORMAT.md](./ASSESSMENT-LEDGER-FORMAT.md)
for recovery and verification rules.

Mastery requires independent closed-book performance against the node's `mastery_bar`. Hints, open-book work, or non-representative problems may be practice, but they do not prove mastery.

Implicit review credit is allowed only when an old node is load-bearing in a solved problem. Successful implicit review extends that node's review interval less than explicit review. A subskill miss shrinks that old node's interval and may stall it.

## Assets

Lessons and quizzes use reusable components in `./assets/`: stylesheets, quiz widgets, timers, result-line generators, simulators, diagram helpers, and scaffolding-fade widgets.

Reuse is the default. When a lesson needs reusable behavior, extract it to `assets/` rather than inlining future duplication. A shared stylesheet is the first component every workspace earns.

## The Mission

Every teaching choice must trace to `MISSION.md`. If the mission is unclear or missing, interview the user before teaching.

Missions can change. Confirm before changing `MISSION.md`, then write a learning record explaining why the change affects future sessions.

## Knowledge Frontier

Do not infer the next lesson from vibes. Compute it from `TOPIC-GRAPH.md`:

1. due reviews first,
2. broad quiz if the review queue is large or the fifth-session cadence hits,
3. unlocked frontier nodes whose prerequisites are mastered, using a parallel
   frontier node when the preferred path is blocked,
4. remediation for stalled nodes once no frontier node is unlocked and their
   `next_due` retry date has arrived,
5. `wait` until the earliest `next_retry` when every retryable node is still
   cooling down,
6. `complete` when the graph is empty or every node is mastered.

Stalled nodes deliberately rank below fresh frontier work: a just-failed
node needs spacing before re-teaching, and its locked dependents shrink
the frontier until remediation surfaces on its own. Practicing and stalled
nodes with a future `next_due` are cooling down and must not be selected until
that date; use the helper's `next_retry` value rather than teaching early.

When several frontier nodes are viable, prefer mission relevance, then nodes whose practice can exercise due older nodes as subskills.

Cross-topic questions like "what do I need to practice today?" are answered by `bun scripts/teach-graph.mjs scan`, which aggregates due reviews, stalls, and recommended next actions across every workspace under `~/brain/learning/`.

## Knowledge

Teach only the knowledge required for the target skill. Difficulty is the enemy during initial comprehension, so explanations should be short, concrete, and cited.

Use `RESOURCES.md` to track high-trust sources. If resources are missing for a claim, find them before producing the lesson or mark the gap.

## Skills

Skills are made durable through practice and feedback. Difficulty is the tool during practice.

Use:

- interactive HTML lessons,
- closed-book in-chat checks,
- timed mixed quizzes,
- real-world step lists,
- automaticity drills for low-level subskills,
- remediation lessons for missed subskills.

Feedback should be tight and immediate. For quizzes, keep answer choices format-balanced so length or formatting does not hint at the answer.

## Acquiring Wisdom

Wisdom comes from real-world use. If the user asks a question that requires practitioner judgment, answer as far as possible, then recommend a community, class, forum, coach, or practitioner feedback loop unless the user has opted out.

## Reference Documents

Create `./reference/*.html` when a compressed artifact will be revisited: syntax sheets, algorithms, flowcharts, routines, exercise libraries, or terminology. Lessons link to reference docs; reference docs are the durable compression layer.

## GBrain Workspace Convention

Before the first lesson, confirm a workspace path. Default suggestion: `~/brain/learning/<topic-slug>/` so Markdown state syncs and surfaces in `gbrain search`. Keep `lessons/*.html`, `quizzes/*.html`, and `assets/*` outside sync expectations unless the user wants them in the workspace for local browsing.

The immutable `assessment-ledger/` has stricter filesystem requirements than
the Markdown projection: its directories must remain mode `0700` and final
JSON files must remain read-only. Git does not preserve those exact modes, so
a fresh clone or cross-machine checkout fails closed until a dedicated
restore/import workflow exists. Treat the ledger as machine-local evidence in
this release; do not present Git sync alone as a complete Teach backup.

When writing into a brain-synced workspace, add YAML frontmatter to `MISSION.md`, `RESOURCES.md`, `GLOSSARY.md`, `TOPIC-GRAPH.md`, `STATUS.md`, and `NOTES.md`:

```md
---
title: "{Topic} Knowledge Graph"
type: concept
---
```

Swap `title:` per file, such as `{Topic} Mission`, `{Topic} Resources`, `{Topic} Status`, and `{Topic} Notes`. Keep `type: concept` unless the user's schema pack declares a learning-specific type.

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

## Contract

- Every teaching session operates inside a stateful workspace with mission, graph, status, resources, lessons/quizzes, and records.
- Every post-issuance curriculum expansion is an append-only, ledger-recorded
  `expand` operation; existing nodes are not structurally rewritten.
- Every lesson targets one graph node and only targets unlocked frontier nodes.
- Every lesson or quiz receives a durable issued attempt identity before
  delivery and ends with measurable evidence and replay-safe result write-back.
- Every mastery claim cites evidence; lesson completion alone is not evidence.
- Knowledge claims are grounded in trusted resources.

## Anti-Patterns

- Teaching without first establishing or asking about the mission.
- Teaching a node whose prerequisites are not mastered.
- Creating graph nodes without observable `mastery_bar` criteria.
- Hand-editing graph structure after an attempt has been issued or immutable
  ledger history exists, or using expansion to rename, delete, reorder, split,
  or change an existing node.
- Treating self-reported knowledge, watched videos, hints, or open-book attempts as mastery.
- Advancing past a failed mastery gate instead of remediating or switching to a parallel frontier path.
- Producing a wall of text disguised as HTML.
- Starting new teaching while due reviews are silently ignored.
- Giving implicit review credit for a skill merely mentioned, not exercised.
- Skipping result write-back or the learning record after non-obvious evidence.
- Delivering an assessment before `issue-attempt` returns
  `attempt_ready: true`, reusing an ID for a retake, or inventing an ID at
  result submission.
- Treating a durable ledger effect without a visible graph projection as
  applied mastery, or blindly retrying an inspection/verification-required
  outcome.
- Building reusable lesson behavior inline instead of extracting it to `assets/`.

## Output Format

Each session should produce the smallest useful set:

- one `lessons/NNNN-<slug>.html` file, or a `quizzes/NNNN-<slug>.html` review artifact when due,
- one pre-issued pasted or in-chat `TEACH-RESULT`, followed by a confirmed new
  application or exact replay,
- an updated `STATUS.md`,
- a `learning-records/NNNN-<slug>.md` entry when the session establishes meaningful understanding, prior knowledge, misconception repair, or mission change,
- updated `RESOURCES.md`, `GLOSSARY.md`, or `reference/*.html` when warranted.
