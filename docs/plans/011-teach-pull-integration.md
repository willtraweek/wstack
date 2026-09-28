# Plan 011: Teach↔gbrain pull integration — mastery-transition signal, timeline write-back, and a cross-topic `scan` command

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. Do not update `plans/README.md` — the reviewer
> maintains the index.
>
> **Drift check (run first)**: the working branch `codex/teach-plan-011`
> must start at `bb1c802f` (the reviewed plans 001–004 stack plus the
> pre-merge retry-spacing/status hardening commit), with a clean tree and
> `bun test test/teach-graph.test.ts` at 70 pass / 0 fail. Anything else: STOP.

## Status

- **Status**: DONE — original commit `acbc968b`; effective replay `8725cf3e` on `codex/teach-improvements-ship` after rollback `a4d83a00`
- **Priority**: P3
- **Effort**: S–M
- **Risk**: LOW
- **Depends on**: plans 001–004 plus pre-merge review fixes (all merged locally)
- **Category**: direction (build plan derived from the 005 spike, operator-scoped)
- **Planned at**: branch commit `bb1c802f`, amended 2026-07-09

## Why this matters

Three gaps remain after plans 001–004, confirmed by the 005 design spike and
the follow-up architecture review,
and scoped by the operator:

1. **Learning events never reach the brain.** A `TEACH-RESULT` updates
   `TOPIC-GRAPH.md`, but nothing lands in gbrain's timeline — so "what did I
   learn this month?" can't be answered from the brain. The spike proved the
   blocker: the `result` command's JSON cannot distinguish a first-time
   mastery from a routine review pass (both emit only `pass: true`), so a
   naive "write on pass" would spam the timeline with every practice rep.
2. **Cross-topic pull queries have no command.** The operator explicitly
   rejected active reminders (no cron, no briefing integration, no push):
   the desired UX is asking "what do I need to practice today?" on demand.
   Today's `frontier` command reads ONE workspace; there is no way to answer
   that question across all learning folders. The operator confirmed the
   convention: workspaces always live at `~/brain/learning/<topic-slug>/`
   on every machine.
3. **Workspace selection is internally contradictory.** The opening
   "Teaching Workspace" section tells the agent to treat the process current
   directory as the workspace, while the later GBrain convention requires a
   confirmed path and recommends `~/brain/learning/<topic-slug>/`. Source
   routing cannot be pinned safely until the workspace is selected first.

This plan stays entirely inside `skills/teach/` (no `src/` changes) and keeps
the script daemon-free (Node builtins only), preserving the MIT-upstream
portability constraint from the spike.

## Current state

All excerpts are from the branch at `bb1c802f`
(`skills/teach/scripts/teach-graph.mjs` unless noted).

- Imports (line 5–6):

  ```js
  import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
  import { basename, join } from 'node:path';
  ```

- `applyResult` ends with (no transition info):

  ```js
  return { pass, updated_node: node.id };
  ```

  Its unknown-id checks throw BEFORE any mutation (there are three tests
  pinning that: "throws ... without mutating the graph") — the transition
  snapshot must not break that property.

- The `result` command handler inside `main()`:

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

- `main()` starts:

  ```js
  const [command, workspace, ...rest] = process.argv.slice(2);
  if (!command || !workspace || command === '--help') fail(usage(), 0);
  const options = parseOptions(rest);
  const today = options.today || todayString();
  if (!validDate(today)) fail('--today must be YYYY-MM-DD');

  try {
    const loaded = loadGraph(workspace);
    ...
  ```

  Note two traps for the new `scan` command: (a) the `!workspace` guard
  rejects a bare `scan` (root is optional for scan); (b) `loadGraph(workspace)`
  runs before command dispatch and would fail on a scan ROOT (a root has no
  `TOPIC-GRAPH.md`). Scan must branch BEFORE both.

- `usage()` currently lists: `validate`, `frontier`, `result`, `status`.
- Exported and available for reuse: `loadGraph`, `validateGraph`,
  `computeFrontier`, `titleFromWorkspace` (added in plan 004).
- `skills/teach/SKILL.md` frontmatter `triggers:` includes "what's due for
  review", "what should I learn next", "learning workspace" (among others).
  The "## GBrain Workspace Convention" section covers only file placement +
  frontmatter. `writes_pages: false` in frontmatter — this plan does NOT
  change it (spike ruling: `add_timeline_entry` appends timeline rows, it
  does not author page bodies).
- `skills/teach/SKILL.md` currently says "Treat the current directory as the
  teaching workspace" before any path confirmation, then much later says
  "Before the first lesson, confirm a workspace path." The operator has
  confirmed the `~/brain/learning/<topic-slug>/` convention; current-directory
  use is valid only when the user explicitly confirms that directory.
- `skills/teach/routing-eval.jsonl` has 8 fixtures, all passing at 100%
  top-1 (`bun src/cli.ts routing-eval` → 163 cases OK).
- gbrain timeline contract (re-verified before this plan was amended):
  - `add_timeline_entry` takes `slug`, `date`, `summary`, `detail`, and
    `source`. The `source` field is timeline-event provenance stored on the
    row; it is **not** GBrain source routing. The write is routed separately by
    the operation context's scalar `ctx.sourceId` (`src/core/operations.ts:
    2152-2159`), and the engines default an omitted source id to `default`.
  - `get_timeline` uses `sourceScopeOpts(ctx)` and can therefore read a
    federated `sourceIds[]` grant (`src/core/operations.ts:2165-2175`), while
    `add_timeline_entry` writes to one scalar source. A federated read is not a
    safe dedup preflight for a scalar write unless the caller first narrows it
    to the exact workspace source.
  - Exact duplicate inserts are already idempotent in storage: the unique key
    is `(page_id, date, summary, source)` (`src/schema.sql:551-554`), and both
    engines insert with `ON CONFLICT (page_id, date, summary, source) DO
    NOTHING`. The caller does not need a read-before-write check for an exact
    replay when `date`, `summary`, and provenance `source` are deterministic.
- Brain and source are independent routing axes. Before any optional timeline
  write-back, the agent must resolve the workspace to one brain plus exactly
  one scalar source, pin that pair for the whole operation, and resolve the
  TOPIC-GRAPH page slug inside that pair. If the active MCP grant is federated
  and cannot be narrowed, or the workspace/page maps ambiguously, write-back
  must be skipped rather than guessed.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Teach-graph tests | `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_tc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Routing (new trigger + fixtures) | `bun src/cli.ts routing-eval > /tmp/teach_route.txt 2>&1; echo "EXIT=$?"; head -3 /tmp/teach_route.txt` | `EXIT=0`, `routing-eval: OK` |
| Conformance | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts test/routing-eval-cli.test.ts > /tmp/teach_conf.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Existing timeline source + dedup contracts | `bun test test/source-id-tx-regression.test.ts test/pglite-engine.test.ts > /tmp/teach_timeline.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_timeline.txt` | `EXIT=0`; scalar source-routing and exact duplicate tests remain green |

## Scope

**In scope** (the only files you should modify):
- `skills/teach/scripts/teach-graph.mjs` — `applyResult` (transition
  snapshot), new exported `scanWorkspaces`, the `scan` command wiring in
  `main()`, `usage()`.
- `skills/teach/SKILL.md` — make workspace selection step zero; one new trigger
  phrase; a short "Learning-event write-back (optional)" subsection; a `scan`
  mention in the command list and Knowledge Frontier section.
- `skills/teach/TEACH-RESULT-FORMAT.md` — document the `transitions` field.
- `skills/teach/routing-eval.jsonl` — two new fixtures.
- `test/teach-graph.test.ts` — new tests.

**Out of scope** (do NOT touch):
- Anything under `src/` — the spike's advisor-collector option was explicitly
  deferred; this plan is skills-only.
- Any new timeline op, source resolver, idempotency table, or caller-side
  exact-replay ledger. This plan documents and uses the existing scalar
  routing + database uniqueness contracts; it does not reimplement them.
- Cron/scheduling of any kind — the operator rejected active push. No cron
  templates, no briefing integration, no reports/ writers.
- `STATUS-FORMAT.md`, `TOPIC-GRAPH-FORMAT.md`, `MISSION-FORMAT.md`,
  `GLOSSARY-FORMAT.md`, `RESOURCES-FORMAT.md`, `LEARNING-RECORD-FORMAT.md`.
- `writes_pages` frontmatter value (stays `false`).
- `skills/manifest.json` (description unchanged — the skill's one-liner
  already covers this).

## Git workflow

- Branch: `codex/teach-plan-011` from `bb1c802f`.
- One conventional commit, e.g.
  `feat(teach): mastery-transition signal, timeline write-back instructions, cross-topic scan`.
- Do NOT push or open a PR.

## Steps

### Step 1: `applyResult` emits status transitions

Inside `applyResult`, AFTER the unknown-id validation throws (so the
throws-before-mutation tests keep passing) and BEFORE any mutation, snapshot
statuses; at the end, diff:

```js
const statusBefore = new Map(graph.nodes.map((n) => [n.id, n.status]));
// ... existing mutation logic unchanged ...
const transitions = graph.nodes
  .filter((n) => statusBefore.get(n.id) !== n.status)
  .map((n) => ({ node: n.id, from: statusBefore.get(n.id), to: n.status }));
return { pass, updated_node: node.id, transitions };
```

The `result` CLI handler needs no change — `...applied` already spreads the
new field into the JSON output.

**Verify**: `bun test test/teach-graph.test.ts` still green (70 prior tests
unaffected — they don't assert the absence of extra keys).

### Step 2: `scanWorkspaces` + the `scan` command

1. Extend imports: `homedir` from `node:os`.
2. Add (exported):

```js
export function scanWorkspaces(root, today) {
  const out = { today, root, workspaces: [], errors: [], totals: { workspaces: 0, due_reviews: 0, stalled: 0 } };
  if (!existsSync(root)) return { ...out, note: 'root not found' };
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(root, entry.name);
    if (!existsSync(join(dir, 'TOPIC-GRAPH.md'))) continue;
    try {
      const loaded = loadGraph(dir);
      const errors = validateGraph(loaded.graph);
      if (errors.length) throw new Error(errors.join('; '));
      const frontier = computeFrontier(loaded.graph, dir, today);
      out.workspaces.push({
        workspace: entry.name,
        topic: titleFromWorkspace(dir),
        due_reviews: frontier.due_reviews,
        stalled_nodes: frontier.stalled_nodes,
        recommended_next: frontier.recommended_next,
      });
      out.totals.workspaces += 1;
      out.totals.due_reviews += frontier.due_reviews.length;
      out.totals.stalled += frontier.stalled_nodes.length;
    } catch (error) {
      out.errors.push({ workspace: entry.name, message: error.message });
    }
  }
  return out;
}
```

   One broken workspace must never hide the others — that is what the
   per-workspace try/catch is for (plan 002 made the parser throw loudly).
3. Wire `scan` into `main()` BEFORE the `!workspace` guard rejects it and
   BEFORE the shared `loadGraph(workspace)` call:

```js
const [command, workspace, ...rest] = process.argv.slice(2);
if (!command || command === '--help' || (!workspace && command !== 'scan')) fail(usage(), 0);

if (command === 'scan') {
  const scanOpts = parseOptions([workspace, ...rest].filter((a) => a !== undefined));
  const scanToday = scanOpts.today || todayString();
  if (!validDate(scanToday)) fail('--today must be YYYY-MM-DD');
  const root = scanOpts.positional[0] || join(homedir(), 'brain', 'learning');
  console.log(JSON.stringify(scanWorkspaces(root, scanToday), null, 2));
  return;
}
```

   (The `[workspace, ...rest]` re-parse matters: for `scan --today X` with no
   root, the positional destructure put `--today` into `workspace`.)
4. `usage()` gains: `scan [root] [--today YYYY-MM-DD]   # cross-topic due-review scan; root defaults to ~/brain/learning`.

**Verify**: `bun skills/teach/scripts/teach-graph.mjs scan /nonexistent-root-xyz` →
JSON with `"note": "root not found"`, empty workspaces, exit 0. Then a scratch
root (mktemp) with two workspaces → totals reflect both (full smoke in step 5).

### Step 3: SKILL.md — trigger, scan surface, write-back subsection

1. At the start of "## Teaching Workspace", replace the unconditional
   current-directory rule with a step-zero boundary: confirm the workspace
   before creating or updating any state; suggest
   `~/brain/learning/<topic-slug>/`; resolve every relative path beneath that
   selected root; use the process current directory only when the user
   explicitly confirms it as the workspace. Mirror this as step 1 in the
   Core Loop so no file can be written before selection.
2. Frontmatter `triggers:` — add one entry: `"what do I need to practice"`.
3. "## Mastery Graph" command list — add the `scan` line alongside the four
   existing helper commands.
4. "## Knowledge Frontier" — append one sentence: cross-topic questions like
   "what do I need to practice today?" are answered by
   `bun scripts/teach-graph.mjs scan`, which aggregates due reviews, stalls,
   and recommended next actions across every workspace under
   `~/brain/learning/`.
5. New subsection at the END of "## GBrain Workspace Convention":

```md
### Learning-event write-back (optional)

When the workspace is brain-synced and gbrain is available, mirror real
learning events into the timeline after applying a `TEACH-RESULT`:

- Fire only on transitions reported in the result JSON: `to: mastered` from
  any non-mastered status ("Mastered {label} in {Topic}") and `to: stalled`
  ("Stalled on {label} in {Topic}"). Routine review passes report no
  transition and write nothing.
- Before any page or timeline operation, resolve the workspace through
  GBrain's normal routing rules and pin **one brain plus exactly one scalar
  source** for the entire write-back. Resolve the TOPIC-GRAPH page slug only
  inside that pinned pair; use the same scalar context for every read and
  write.
- The timeline parameter `source` is event provenance, not GBrain source
  routing. Under the pinned brain/source context, call `add_timeline_entry`
  with the TOPIC-GRAPH page slug, the result date, the deterministic summary
  above, and deterministic provenance `source: "teach:{node}:{date}"`.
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
```

**Verify**: `bun src/cli.ts routing-eval` → OK (the new trigger must not make
any existing fixture ambiguous), and the conformance suite passes. Read the
rendered subsection once as an operator contract: it must distinguish scalar
source routing from timeline provenance, contain no exact-replay pre-read
requirement, and make ambiguity/federated-without-narrowing a skip path.

### Step 4: Routing fixtures

Append to `skills/teach/routing-eval.jsonl`:

```
{"intent":"what do I need to practice today","expected_skill":"teach"}
{"intent":"scan my learning workspaces and tell me which reviews are due","expected_skill":"teach"}
```

(The first exercises the new trigger with extra words so the fixture linter's
verbatim-copy rule is satisfied; the second routes via the existing
"learning workspace" trigger.)

**Verify**: `bun src/cli.ts routing-eval` → `routing-eval: OK — 165 case(s), 100% top-1 accuracy` (163 + 2).

### Step 5: TEACH-RESULT-FORMAT.md — document the result JSON

Add a short "## Result JSON" section after "## Helper": applying a result
prints `ok`, `pass`, `updated_node`, `transitions` (array of
`{node, from, to}` status changes — empty when nothing changed status), and
the post-apply `frontier`. Note the write-back rule consumes `transitions`.

### Step 6: Tests

Add to `test/teach-graph.test.ts`:

- `describe('applyResult transitions')`:
  - untaught → pass ⇒ `transitions` contains `{node:'advanced', from:'untaught', to:'mastered'}`.
  - review pass on an already-mastered node ⇒ `transitions` is `[]` (THE
    spike's ambiguity case — this is the load-bearing assertion).
  - fail ⇒ `{from:'untaught', to:'practicing'}`; second fail ⇒
    `{from:'practicing', to:'stalled'}`.
  - target pass with `missed=` subskill ⇒ the subskill's transition (e.g.
    mastered → practicing) appears alongside no-op nodes being absent.
- `describe('scanWorkspaces')` (build a mktemp root):
  - two valid workspaces (one with a past-due node, one with none) ⇒
    `totals.workspaces` 2, `totals.due_reviews` 1, per-workspace
    `recommended_next` present, `topic` Title-Cased from dirname.
  - a subdirectory without TOPIC-GRAPH.md ⇒ skipped silently.
  - a workspace with a malformed graph (e.g. stray line) ⇒ lands in
    `errors[]` with a message; the valid workspaces still report.
  - missing root ⇒ `note: 'root not found'`, empty arrays.
- The timeline write-back is instruction-only and adds no production DB code.
  Run the existing source-scoping and dedup suites from the command table;
  do not add a mocked read-before-write flow to `teach-graph.test.ts`.

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`, ≥78 tests, 0 fail.

## Test plan

Step 6 (≥8 new tests) extending the existing suite and fixtures/helpers.
Full teach suite green; routing-eval at 165 cases OK; conformance green.
The existing `source-id-tx-regression` tests remain the scalar-routing guard,
and the existing PGLite timeline tests remain the exact-replay dedup guard.
Because this plan changes only SKILL.md instructions at the timeline seam, it
must not duplicate those database tests inside the teach suite.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0; all 70 prior tests intact; new transition + scan tests present
- [ ] `bun run typecheck` exits 0
- [ ] `bun skills/teach/scripts/teach-graph.mjs scan /nonexistent-root-xyz` → exit 0, JSON with `"note": "root not found"`
- [ ] Scratch-root smoke: 2 workspaces + 1 malformed ⇒ totals correct, malformed in `errors[]`
- [ ] `bun skills/teach/scripts/teach-graph.mjs result <fixture-ws> --stdin` with a passing line sent through process stdin → JSON contains `"transitions"` with `"to": "mastered"`
- [ ] `bun src/cli.ts routing-eval` exits 0, `routing-eval: OK — 165 case(s)`
- [ ] `bun test test/source-id-tx-regression.test.ts test/pglite-engine.test.ts` exits 0
- [ ] `grep -c "what do I need to practice" skills/teach/SKILL.md` ≥ 1 (trigger present)
- [ ] `grep -c "Treat the current directory as the teaching workspace" skills/teach/SKILL.md` = 0
- [ ] SKILL.md selects and confirms one workspace before the Core Loop can write state
- [ ] `grep -c "exactly one scalar source" skills/teach/SKILL.md` ≥ 1
- [ ] `grep -c "timeline parameter.*source.*event provenance" skills/teach/SKILL.md` ≥ 1
- [ ] `grep -c "ON CONFLICT" skills/teach/SKILL.md` ≥ 1
- [ ] `grep -c "before writing, check the page's timeline" skills/teach/SKILL.md` = 0
- [ ] `git status` clean after commit; commit touches only the five in-scope files
- [ ] plans/README.md untouched

## STOP conditions

Stop and report back (do not improvise) if:

- The branch does not start at `bb1c802f` with 70 passing tests before you start.
- The new trigger makes routing-eval report ANY ambiguous case — do not
  reword other skills' triggers to fix it; report the collision.
- The transition snapshot breaks any of the three throws-before-mutation
  tests — report rather than weakening those tests.
- The live `add_timeline_entry` contract no longer routes writes through one
  scalar source, or the `(page_id, date, summary, source)` uniqueness / `ON
  CONFLICT DO NOTHING` contract no longer exists — stop and redesign the
  instruction instead of documenting stale behavior.
- Correct write-back appears to require a new operation, a `src/` edit, or
  choosing one source from an irreducibly federated/ambiguous context — stop.
  Runtime behavior for the last case is to skip write-back, never guess.
- You find yourself wanting to schedule anything (cron, jobs, briefing hooks)
  — that is explicitly rejected scope.

## Maintenance notes

- The `transitions` array is the machine-readable seam a future advisor
  collector or richer write-back could consume (spike §5 Q5) — keep its shape
  additive-only.
- The write-back is agent-discipline (SKILL.md), not script-enforced, by
  design: the script stays daemon-free for upstream users. Exact timeline
  replay dedup belongs to the existing database uniqueness contract, not a
  caller pre-read or a teach-side ledger. Graph-result replay safety is a
  separate concern and remains outside this plan.
- The pinned brain plus scalar source is a single operation boundary: resolve
  it once from the workspace, use it for slug resolution and every timeline
  call, and discard it after write-back. A federated read must never be used
  to choose or deduplicate a scalar write target. Semantic dedup, if added
  later, stays same-brain and same-source.
- `scan`'s default root encodes the operator's confirmed convention
  (`~/brain/learning/<topic-slug>/` on every machine). The optional `[root]`
  arg is the escape hatch; do not add config resolution for this.
- Rejected and recorded: active push (cron digest, briefing integration,
  volunteer/reflex delivery). Do not re-propose without a new operator
  decision.
