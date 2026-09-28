# Plan 012: Reject ambiguous teach graphs and invalid or ineligible results before mutation

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. Do not update `plans/README.md`; the reviewer
> maintains the plan index.
>
> **Drift check (run first)**:
> `git diff --stat bb1c802f..HEAD -- skills/teach/scripts/teach-graph.mjs skills/teach/TOPIC-GRAPH-FORMAT.md skills/teach/TEACH-RESULT-FORMAT.md test/teach-graph.test.ts`
> Corrected plan 011 is expected to have changed the script, result-format
> documentation, and test file by adding `transitions` and cross-workspace
> `scan`. Compare the live code with both the excerpts below and plan 011. If
> extraction, raw node normalization, TEACH-RESULT parsing, or mutation-scope
> behavior changed for any other reason, STOP and report the drift.

## Status

- **Status**: DONE — original commit `d4b4f7f9`; effective replay `99e32b40` on `codex/teach-improvements-ship` after rollback `a4d83a00`
- **Priority**: P0
- **Effort**: M
- **Risk**: MED
- **Depends on**: corrected `plans/011-teach-pull-integration.md` and its pre-merge fixes
- **Category**: bug
- **Planned at**: commit `bb1c802f`, 2026-07-09

## Why this matters

`TOPIC-GRAPH.md` is the learner's canonical state, but the helper currently
accepts the first YAML fence it finds, coerces malformed raw values into valid-
looking defaults, and silently drops unknown node keys. The result path also
accepts duplicate and topologically impossible node lists. Those lists can
apply the same failure or success more than once, or assign implicit evidence
to a node the target was never declared to exercise.

This plan creates one fail-closed validation boundary: exactly one graph block,
an exact raw graph shape, and a duplicate-free, graph-consistent, currently
eligible TEACH-RESULT mutation scope must all be proven before any node changes.
It intentionally combines these checks because they share one invariant and
one regression oracle: rejected input leaves both the graph object and the
workspace file unchanged.

## Current state

All excerpts are from `bb1c802f`. Corrected plan 011 is expected to add
`transitions` to `applyResult` and a read-only `scan` path without changing the
unsafe behavior shown here.

- `skills/teach/scripts/teach-graph.mjs:122-125` returns the first matching
  fence. It cannot distinguish one canonical block from two conflicting
  blocks:

  ```js
  export function extractYaml(markdown) {
    const match = /```ya?ml\s*\n([\s\S]*?)```/.exec(markdown);
    if (!match) throw new Error('TOPIC-GRAPH.md must contain one yaml code block');
    return { yaml: match[1], start: match.index, end: match.index + match[0].length };
  }
  ```

- `parseGraphYaml` immediately normalizes each raw node
  (`skills/teach/scripts/teach-graph.mjs:160-196`). Raw type and presence
  information is lost before `validateGraph` runs:

  ```js
  if (current) nodes.push(normalizeNode(current));
  // ...
  if (current) nodes.push(normalizeNode(current));
  return { nodes };
  ```

- `normalizeNode` coerces arrays and counters
  (`skills/teach/scripts/teach-graph.mjs:199-226`). For example,
  `requires: prerequisite-a` becomes a one-item array, a negative count becomes
  zero, and an unknown key is omitted by the returned allowlist:

  ```js
  function arrayField(value) {
    if (Array.isArray(value)) return value.map(String).filter(Boolean);
    if (value === null || value === undefined || value === '') return [];
    return [String(value)];
  }

  function intField(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
  }
  ```

- `parseResult` stores tokens in a plain object and parses comma lists without
  duplicate checks (`skills/teach/scripts/teach-graph.mjs:424-464`). A repeated
  field overwrites its predecessor, while `missed=a,a` remains `['a', 'a']`:

  ```js
  for (const token of line.slice('TEACH-RESULT '.length).trim().split(/\s+/)) {
    const idx = token.indexOf('=');
    if (idx < 0) throw new Error(`malformed result token: ${token}`);
    fields[token.slice(0, idx)] = token.slice(idx + 1);
  }
  ```

- `applyResult` checks only that referenced IDs exist, then mutates by iterating
  the original lists (`skills/teach/scripts/teach-graph.mjs:494-525`):

  ```js
  for (const id of [...result.missed, ...result.exercised]) {
    if (!byId.has(id)) throw new Error(`unknown referenced node: ${id}`);
  }
  // target mutation happens here
  for (const id of result.exercised) { /* implicit mutation */ }
  // or, on target failure:
  for (const id of result.missed.filter((missedId) => missedId !== result.node)) {
    /* subskill mutation */
  }
  ```

  Therefore a duplicate exercised node can receive multiple interval updates,
  a duplicate missed node can receive multiple failures, and a referenced node
  need not appear in the target's declared `exercises` edges. A pass can also
  silently ignore a non-target `missed` ID absent from `exercised`.

- `applyResult` also never checks whether the target is eligible for the
  declared mode. A `lesson` result can currently master a node whose
  prerequisites remain locked, re-teach a mastered node, or bypass a
  practicing/stalled node's `next_due`; `review`/`quiz` can target a node that
  has never been mastered. This conflicts with `skills/teach/SKILL.md:60-63,
  78-80,127-136,164-182` and `TOPIC-GRAPH-FORMAT.md:69-97`, which require
  mastered prerequisites, due-date cooldowns, and review/quiz over mastered
  knowledge.

- `skills/teach/TOPIC-GRAPH-FORMAT.md:3-5` already promises Markdown with
  "one strict `yaml` code block," and lines 47-67 define required and optional
  fields. The helper does not yet enforce that raw contract.
- `skills/teach/TEACH-RESULT-FORMAT.md:26-28` defines `missed` and `exercised`
  but does not state their duplicate/topology rules.
- `test/teach-graph.test.ts` has 70 passing tests at `bb1c802f`; only three
  tests assert unknown result IDs fail before mutation. It has no tests for
  multiple YAML fences, raw-type coercion, duplicate result IDs, or undeclared
  exercise edges.

## Commands you will need

Repo rule from `CLAUDE.md`: redirect test output first and inspect it
afterwards; do not pipe the test process through `tail`, because that hides the
real exit code.

| Purpose | Command | Expected on success |
|---|---|---|
| Teach tests | `bun test test/teach-graph.test.ts > /tmp/teach_012_tests.txt 2>&1; echo "EXIT=$?"; tail -30 /tmp/teach_012_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_012_tc.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_012_tc.txt` | `EXIT=0` |
| Skill conformance | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts test/routing-eval-cli.test.ts > /tmp/teach_012_conf.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_012_conf.txt` | `EXIT=0` |
| CLI smoke | `bun skills/teach/scripts/teach-graph.mjs validate <workspace>` | valid graph: JSON `ok: true`; malformed graph: nonzero, precise error |

## Scope

**In scope** (the only files you should modify):

- `skills/teach/scripts/teach-graph.mjs` — exact fence extraction, raw graph
  validation, unambiguous result parsing, topology validation, and construction
  of one duplicate-free mutation scope. Preserve corrected plan 011's
  `transitions` and `scan` behavior.
- `test/teach-graph.test.ts` — unit and CLI regressions for every rejection and
  the no-mutation invariant.
- `skills/teach/TOPIC-GRAPH-FORMAT.md` — make the raw field/type and exact-one-
  block rules explicit.
- `skills/teach/TEACH-RESULT-FORMAT.md` — document duplicate/topology rules and
  the additive `mutation_scope` result field.

**Out of scope** (do NOT touch):

- Atomic writes, locks, symlink confinement, or crash recovery — plan 013.
- `schema_version` or migration commands — plan 014. Plan 014 will extend this
  plan's top-level raw allowlist.
- Attempt IDs, result replay, provenance, chronology, or future-date policy —
  plan 015.
- Changing interval multipliers, pass thresholds, scheduler recommendation
  order, or the singular target shape used by broad quizzes. This plan enforces
  the already-documented mode/frontier eligibility rules but adds no new mode.
- `skills/teach/SKILL.md`, routing fixtures, `skills/RESOLVER.md`, any other
  skill, and everything under `src/`.
- A general YAML parser replacement. Keep the strict teach-specific subset and
  its precise errors.

## Git workflow

- Branch: `codex/teach-plan-012` after corrected plan 011 lands.
- One conventional commit, e.g.
  `fix(teach): validate graph and result mutation boundaries`.
- Do not push or open a PR unless the operator explicitly requests it.
- Do not edit `plans/README.md`; the reviewer owns the index.

## Steps

### Step 1: Make YAML-fence extraction exact

Change `extractYaml(markdown)` to enumerate graph fences rather than returning
the first match. Accept either `yaml` or `yml`, require the language tag to end
at the line boundary (so `yaml-example` is not accepted), and support LF/CRLF.
Count only YAML/YML fences; unrelated JavaScript or text fences in the Markdown
do not matter.

The contract is:

- zero matches → `TOPIC-GRAPH.md must contain exactly one yaml code block (found 0)`;
- two or more matches → the same message with the actual count;
- exactly one → return the existing `{ yaml, start, end }` shape, with offsets
  covering the whole chosen fence so surrounding Markdown remains preservable.

Do not "pick the last" or compare duplicate block contents. Ambiguity is an
error even when two blocks happen to be identical.

**Verify**: add the extraction tests from step 5, then run the teach test
command. Expected: one `yaml` and one `yml` case pass; zero and multi-block
cases throw with the count.

### Step 2: Validate the raw graph before normalization

Introduce and export a small `validateRawGraph(rawGraph)` helper, plus constants
for the exact allowed/required keys. Keep raw parsing and normalization as two
visibly separate phases:

1. `parseGraphYaml` builds raw node objects while retaining exact scalar types.
2. Detect a repeated key while inserting it into a raw node; throw an error
   naming the node index/ID and key instead of overwriting it.
3. Build `{ nodes: rawNodes }` and run `validateRawGraph`.
4. Only after raw validation succeeds, map through `normalizeNode` and return
   the existing runtime graph shape.

At version 0 (the only format until plan 014), the only top-level key is
`nodes`, and it must be an array. Per node:

- required keys: `id`, `label`, `requires`, `status`, `mastery_bar`,
  `evidence`, `exercises`;
- optional keys: `last_success`, `next_due`, `review_interval_days`,
  `success_count`, `failure_count`, `last_result`, `stalled_reason`;
- reject every unknown key with a path such as `node[1].surprise`;
- `id`, `label`, `status`, and `mastery_bar` are strings;
- `requires`, `evidence`, and `exercises` are arrays containing strings only;
- `last_success`, `next_due`, `last_result`, and `stalled_reason` are strings
  or null when present;
- the three count/interval fields are integer numbers greater than or equal to
  zero when present. A quoted number, decimal, negative, boolean, null, or
  numeric-looking string is invalid; do not clamp or coerce it.

Keep `normalizeNode` because it supplies defaults for omitted optional fields,
but after this step it must not repair invalid raw input. `validateGraph`
continues to enforce semantic graph invariants (kebab IDs, allowed status,
dates, references, and cycles) after raw validation.

For block-list arrays, preserve the existing syntax, but reject a null/missing
list body when the field is required and reject non-string list items. Do not
silently filter empty or null items.

**Verify**: teach tests cover wrong scalar/array types, negative/fractional and
quoted counters, unknown fields, duplicate keys, and a canonical graph whose
runtime normalized shape remains unchanged.

### Step 3: Make TEACH-RESULT token parsing unambiguous

Define the exact allowed TEACH-RESULT fields from the existing nine-field
contract. While tokenizing:

- reject a duplicate field before assignment, naming the field;
- reject any unknown field instead of retaining or ignoring it;
- keep the existing required-field, score, boolean, mode, hint, and date
  validation;
- keep `none`/`null` as the only empty-list sentinels;
- reject an empty list member (`missed=a,,b`) and duplicate IDs within either
  list, naming the list and ID.

Do not deduplicate malformed input automatically: doing so hides an artifact
bug and makes the raw result cease to be an auditable statement.

**Verify**: direct `parseResult` tests reject duplicate tokens, unknown fields,
empty ID elements, and duplicates in each list. The documented valid result
still parses byte-for-byte into the same existing fields.

### Step 4: Validate topology and compute one mutation scope before mutation

Add an exported pure helper such as
`validateResultAgainstGraph(graph, result)` that returns the ordered,
duplicate-free mutation scope or throws. Call it at the start of `applyResult`,
before corrected plan 011 snapshots status and before any evidence/counter/date
field changes.

Use these exact topology rules:

1. The target and every referenced ID must exist.
2. `result.node` must not appear in `exercised`; the target is already the
   explicit mutation and repeating it is ambiguous.
3. Every non-target ID in `missed` must also appear in `exercised`. This keeps a
   claimed subskill miss tied to a subskill that was actually load-bearing.
4. Every non-target exercised ID must be listed in the target node's declared
   `exercises` array. Do not infer reverse edges or allow an artifact to invent
   an implicit-credit relationship.
5. Intentional overlap between `missed` and `exercised` is valid and necessary:
   it means "this declared/load-bearing subskill was exercised and missed."
6. If the target's score passes the mastery gate, the target must not also be
   listed in `missed`; reject that internally contradictory result. On a failed
   target result, target-in-`missed` is permitted but does not create a second
   target mutation.

Then enforce the existing mode/eligibility policy, using `result.date` as the
attempt date:

7. `mode=lesson` requires every ID in the target's `requires` array to be
   currently `mastered`. Reject a locked target and name the unmet
   prerequisites.
8. A lesson target must not already be `mastered`; an explicit retrieval
   attempt for mastered knowledge must use `review` or `quiz`.
9. A `practicing` or `stalled` lesson target with non-null `next_due` is
   eligible only when `result.date >= next_due`. A due stalled target uses the
   existing `lesson` mode as remediation; do not add a `remediation` result
   mode. Null `next_due` means no cooldown constraint.
10. `mode=review` and `mode=quiz` require the target to be currently
    `mastered`. Reject claimed, untaught, practicing, or stalled targets before
    mutation.

These are state-attempt eligibility checks, not the full historical chronology
policy. Plan 015 will reject future dates and out-of-order attempts across the
immutable ledger.

Build `mutation_scope` in stable order: target first, then non-target
`exercised` IDs in result order. It must contain each node once. Non-target
misses are necessarily part of `exercised` after validation, so they do not add
a second entry.

Refactor the mutation loops to consume this validated scope/sets without
changing the established math:

- target always follows the explicit target path once;
- on a pass, each non-target exercised node follows either missed failure or
  mastered implicit-success behavior once;
- on a target failure, only the unique non-target missed subset follows the
  failure path once;
- non-mastered, non-missed exercised nodes remain unchanged as today.

Preserve plan 011's `transitions` output. Add the ordered `mutation_scope` to
the `applyResult` return object and therefore to result-command JSON. The field
describes nodes eligible for mutation; a non-mastered exercised node may be in
scope but remain unchanged under the existing implicit-credit rule.

**Verify**: tests show the valid documented overlap applies one target mutation
and one prerequisite failure; every invalid topology case throws with the graph
object deep-equal to its pre-call snapshot; existing interval and transition
tests remain unchanged after repeated explicit passes on an already-mastered
node are corrected from `mode=lesson` to `mode=review`.

### Step 5: Add regression and no-write tests

Extend `test/teach-graph.test.ts`, following its existing direct-import helpers
and `runCli` scratch-workspace pattern.

Add at least these cases:

- **Exact block**: accepts exactly one `yaml`; accepts exactly one `yml`;
  ignores a non-YAML fence; rejects no YAML fence; rejects two YAML/YML fences
  and reports `found 2`.
- **Raw shape**: scalar `requires`; numeric `id`; quoted/negative/fractional
  count; boolean date; array with numeric item; unknown node key; duplicate
  node key. Each throws before normalization. A canonical graph still parses,
  validates, and round-trips.
- **Result tokens**: duplicate field, unknown field, `a,,b`, duplicate missed,
  and duplicate exercised all throw.
- **Result topology**: target in exercised; non-target miss absent from
  exercised; exercised ID absent from the target's graph `exercises`; passing
  target also listed missed; and unknown ID all throw. Legal
  `missed=old exercised=old` overlap succeeds.
- **Mode/eligibility**: lesson with an unmet prerequisite; lesson on an already
  mastered target; practicing lesson before `next_due`; stalled lesson before
  `next_due`; review on an untaught/practicing target; and quiz on a claimed
  target all throw. Lesson on an unlocked untaught target, due practicing
  target, and due stalled remediation target succeeds; review/quiz on mastered
  targets succeeds.
- **Mutation scope**: a valid target plus two declared exercised nodes returns
  `[target, first, second]` once each and preserves result ordering.
- **No mutation**: for every topology rejection, snapshot `JSON.stringify`
  before `applyResult` and assert exact equality after the throw.
- **No workspace write**: run the CLI against a scratch workspace with an
  invalid duplicate/topology/eligibility result; assert nonzero exit and
  byte-for-byte equality of `TOPIC-GRAPH.md` before/after.
- **Plan 011 compatibility**: all transition and scan tests remain green;
  transition generation occurs only after the new validation boundary.

The existing interval-doubling characterization currently repeats the default
`mode=lesson` after its target becomes mastered. Update only the second and
later attempts in that test to `mode=review`; keep every interval/counter/date
assertion unchanged. Do not grandfather an ineligible lesson merely to preserve
the old fixture.

Do not weaken an existing test to accommodate new output fields. Additive
result assertions should use `toMatchObject` where the complete object shape is
not the subject of the test.

**Verify**: the teach test command exits 0 with every prior test plus the new
cases and 0 failures.

### Step 6: Document the enforced contracts

In `skills/teach/TOPIC-GRAPH-FORMAT.md`:

- replace any ambiguous "one block" wording with "exactly one `yaml` or `yml`
  fenced block";
- state that required fields must be present with the exact listed types;
- state that unknown or duplicate node keys, coercible wrong types, and
  duplicate node IDs are errors rather than repair opportunities;
- keep the current canonical template unversioned. Plan 014 owns the version
  header and migration documentation.

In `skills/teach/TEACH-RESULT-FORMAT.md`:

- document unique IDs within `missed`/`exercised`;
- document target-not-exercised, non-target-missed-subset-of-exercised, and
  target-declared exercise-edge rules;
- explicitly preserve legal `missed ∩ exercised` overlap;
- document lesson prerequisite/mastered/cooldown eligibility, mastered-only
  review/quiz targets, and due stalled remediation through `mode=lesson`;
- add `mutation_scope` to corrected plan 011's Result JSON documentation.

**Verify**: conformance tests pass, and `rg -n "mutation_scope|duplicate|exactly one" skills/teach/{TOPIC-GRAPH-FORMAT.md,TEACH-RESULT-FORMAT.md}` finds the new contract language.

## Test plan

- Add all cases from step 5 to `test/teach-graph.test.ts`; do not create a
  second teach test file.
- Use direct function tests for raw validation and topology, then one CLI test
  for the durable no-write guarantee.
- The load-bearing assertions are: wrong raw types are rejected before
  normalization, a topology error leaves the graph unchanged, and legal
  missed/exercised overlap mutates a subskill once. Locked, early-cooldown, and
  mode-ineligible targets must also leave graph/file state unchanged.
- Preserve all tests delivered by plans 001-004, pre-merge hardening, and
  corrected plan 011.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0 with 0 failures
- [ ] `bun run typecheck` exits 0
- [ ] Teach skill conformance command exits 0
- [ ] Two YAML/YML fences are rejected; a single `yml` fence is accepted
- [ ] Scalar arrays, coercible counters, unknown keys, and duplicate keys are rejected before `normalizeNode`
- [ ] Duplicate/undeclared TEACH-RESULT IDs are rejected before any mutation
- [ ] Locked/early lesson targets and non-mastered review/quiz targets are rejected before any mutation
- [ ] Due stalled remediation succeeds through `mode=lesson`; no new mode is added
- [ ] Legal `missed`/`exercised` overlap mutates each affected node once
- [ ] Result JSON includes stable, target-first, duplicate-free `mutation_scope` and plan 011 `transitions`
- [ ] CLI rejection leaves `TOPIC-GRAPH.md` byte-for-byte unchanged
- [ ] `git diff --name-only` lists only the four in-scope files
- [ ] `plans/README.md` remains untouched

## STOP conditions

Stop and report back (do not improvise) if:

- Corrected plan 011 is absent, its transition/scan tests are not green, or its
  implementation changed extraction/result topology beyond the expected
  additions.
- A canonical graph in the documented template fails the new raw validator.
  Report the exact field/type mismatch instead of adding coercion.
- Existing real fixtures require unknown node keys not present in the format
  document. That is a schema decision for the maintainer, not permission to
  silently retain arbitrary fields.
- Enforcing the declared `target.exercises` edge would invalidate the
  documented TEACH-RESULT example. Fixing the example/graph relationship is a
  product decision; do not weaken the topology rule.
- Existing tests or artifacts rely on a lesson targeting locked/mastered state,
  an early retry, or review/quiz of a non-mastered target beyond the known
  repeated-pass fixture described in step 5. Report the fixture rather than
  adding an undocumented eligibility exception.
- The no-mutation assertion fails after any validation error. Do not catch and
  roll back piecemeal; move every possible validation ahead of mutation.
- The work appears to require a general YAML library, a `src/` edit, or a
  change to scheduler/mastery math.
- A verification command fails twice after one focused correction.

## Maintenance notes

- Plan 014 must deliberately extend the raw top-level schema for
  `schema_version`; otherwise this plan correctly rejects the new key.
- Plan 015 should consume `mutation_scope` and plan 011's `transitions` rather
  than rediscovering affected nodes after mutation.
- Do not reintroduce normalization as validation. Defaults are valid only for
  omitted optional fields; they must never turn a malformed supplied value
  into canonical state.
- The exercise topology is directional: `target.exercises` authorizes implicit
  evidence on the older node. A reverse `requires` edge is not a substitute.
- Eligibility is evaluated against the pre-attempt graph. A result cannot use
  mutations from its own target/subskills to unlock or mature that same attempt.
- Deferred deliberately: chronological ordering, future-date checks,
  assessment replay, and artifact provenance. Those require the immutable
  attempt ledger in plan 015.
