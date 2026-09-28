# Plan 001: Make teach-graph.mjs importable and pin its behavior with a test file

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/teach/scripts/teach-graph.mjs test/teach-graph.test.ts`
> If `teach-graph.mjs` changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

`skills/teach/scripts/teach-graph.mjs` is a 504-line deterministic engine that
parses, validates, schedules, and **rewrites** the learner's canonical state
file (`TOPIC-GRAPH.md`). It implements spaced-repetition math (interval
doubling, 1.5× implicit credit, stall-after-two-failures) that the teach skill
explicitly tells agents to trust instead of their own judgment. It currently
has **zero tests**, and it cannot be tested the way this repo tests other
skill scripts because it calls `main()` unconditionally at module top level
and exports nothing — importing it would execute the CLI and `process.exit`.

Two follow-up plans (002: parser strictness, 003: scheduler semantics) rewrite
parts of this file. This plan must land first so those changes happen against
a pinned behavioral baseline.

## Current state

- `skills/teach/scripts/teach-graph.mjs` — the whole script. No `export`
  statements anywhere. Last line (line 504) is a bare top-level call:

  ```js
  // skills/teach/scripts/teach-graph.mjs:460-504 (abridged)
  function main() {
    const [command, workspace, ...rest] = process.argv.slice(2);
    if (!command || !workspace || command === '--help') fail(usage(), 0);
    ...
  }

  main();
  ```

- The repo convention for skill scripts is: export the pure functions, guard
  the CLI entry with `import.meta.main`, and test by direct import. Exemplar —
  `skills/brain-deep-research/scripts/brain-deep-research.mjs`:

  ```js
  export function classifyTopic(topic) { ... }        // line 14
  export function run(input) { ... }                  // line 124
  if (import.meta.main) {                             // line 131
    const topic = process.argv.slice(2).join(' ');
    console.log(JSON.stringify(run(topic), null, 2));
  }
  ```

  and its test `test/brain-deep-research.test.ts`:

  ```ts
  import { describe, expect, it } from 'bun:test';
  import { buildClarifyingQuestions, ... , run } from '../skills/brain-deep-research/scripts/brain-deep-research.mjs';
  ```

- Functions in `teach-graph.mjs` you will export (all already exist; you are
  only adding the `export` keyword): `validDate`, `dateAdd`, `scalar`,
  `parseKeyValue`, `extractYaml`, `parseGraphYaml`, `normalizeNode`,
  `serializeGraph`, `validateGraph`, `loadGraph`, `saveGraph`,
  `computeFrontier`, `sessionNumber`, `parseResult`, `applyResult`,
  `statusMarkdown`.

- Key behaviors the tests must pin (verified against the live script at
  `77ecd736`; all line refs into `skills/teach/scripts/teach-graph.mjs`):
  - Pass gate (line 401): `correct/total >= 0.8 && closed_book && hints === 0`.
  - `applySuccess` (lines 367–377): status → `mastered`; first success sets
    `review_interval_days` to 2; later successes `max(2, ceil(current * multiplier))`
    with multiplier 2 (explicit target) or 1.5 (implicit exercised);
    `failure_count` resets to 0; `next_due = date + interval`.
  - `applyFailure` (lines 379–391): interval → 1, `next_due = date + 1 day`;
    first failure on a non-mastered node → `practicing`; a mastered node stays
    `mastered` on its first failure; `failure_count >= 2` → `stalled` with
    `stalled_reason`. `success_count` is NOT reset by failure (it is a lifetime
    counter; `failure_count` is a consecutive counter).
  - Implicit credit (lines 407–418): only nodes listed in `exercised=` whose
    status is already `mastered` get 1.5× success; exercised nodes listed in
    `missed=` get a failure instead; non-mastered exercised nodes get nothing.
  - `computeFrontier` (lines 290–322): `due_reviews` = mastered nodes with
    `next_due <= today`; `unlocked_frontier` = non-mastered, non-stalled nodes
    whose `requires` are all mastered; recommendation order is
    quiz (due ≥ 6, or session % 5 === 0 with ≥1 mastered node) → review (due > 0)
    → lesson (first unlocked) → remediation (first stalled) → complete.
  - `sessionNumber` (lines 280–288): count of `*.html` files in `lessons/` +
    `quizzes/`, plus 1.
  - `validateGraph` (lines 220–270): catches missing id/label/mastery_bar,
    non-kebab-case id, duplicate id, invalid status, unresolved `requires` /
    `exercises` references, invalid dates, and dependency cycles.
  - `parseResult` (lines 329–365): requires all nine fields
    (`node score mode closed_book timed missed exercised hints date`); rejects
    malformed tokens, bad scores (`0` total, correct > total), unknown modes,
    non-boolean flags, negative/non-integer hints, invalid dates.
  - Round-trip: `parseGraphYaml` → `serializeGraph` on the canonical template
    format is stable (a second round-trip produces identical output).

- **Known bugs you must NOT pin with assertions** (later plans change them —
  write no test that asserts today's behavior for these):
  - Comma inside a quoted flow-array item is corrupted (plan 002).
  - A graph indented differently from the 2-space template silently parses as
    zero nodes (plan 002).
  - Cadence-triggered quiz recommendation can have an empty `target` (plan 003).
  - `stalled_reason` survives recovery to `mastered` (plan 003).
  - `todayString()` uses UTC, not local date (plan 003).

## Commands you will need

Repo iron rule (from `CLAUDE.md`): never pipe test output through `tail` —
redirect to a file first, then inspect, so the real exit code is preserved.

| Purpose | Command | Expected on success |
|---|---|---|
| Run the new tests | `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_tests.txt` | `EXIT=0`, all pass, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_tc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Script still works as a CLI | `bun skills/teach/scripts/teach-graph.mjs --help` | usage text printed, exit 0 |
| Skill conformance unaffected | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts test/routing-eval-cli.test.ts > /tmp/teach_conf.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` (347 tests pass at plan time) |

## Scope

**In scope** (the only files you should modify/create):
- `skills/teach/scripts/teach-graph.mjs` — add `export` keywords and the
  `import.meta.main` guard ONLY. No behavior changes, no reformatting.
- `test/teach-graph.test.ts` — create.

**Out of scope** (do NOT touch, even though they look related):
- `skills/teach/SKILL.md` and all `skills/teach/*-FORMAT.md` docs (plans 003/004).
- Any parsing/scheduling logic inside the functions (plans 002/003).
- Other skills' scripts, `skills/manifest.json`, `skills/RESOLVER.md`.

## Git workflow

- Branch off the current branch per operator instruction; if none given, use
  `advisor/001-teach-graph-tests`.
- Commit message style is conventional commits, e.g.
  `test(teach): pin teach-graph.mjs behavior with a characterization suite`.
- Do NOT push or open a PR — this repo releases via its `/ship` workflow;
  hand the branch back to the operator.

## Steps

### Step 1: Export the functions and guard the entrypoint

In `skills/teach/scripts/teach-graph.mjs`:

1. Add `export` in front of the 16 function declarations listed in "Current
   state" (e.g. `function validDate(` → `export function validDate(`).
2. Replace the final line `main();` with:

   ```js
   if (import.meta.main) main();
   ```

Nothing else changes. Do not export `usage`, `fail`, `parseOptions`,
`todayString`, `main`, or the module-level constants.

**Verify**: `bun skills/teach/scripts/teach-graph.mjs --help` → prints usage,
and `bun -e "import('./skills/teach/scripts/teach-graph.mjs').then(m => console.log(typeof m.applyResult))"`
→ prints `function` (and does NOT print the usage text — proof the guard works).

### Step 2: Create the test file with a workspace fixture helper

Create `test/teach-graph.test.ts`. Model the header on
`test/brain-deep-research.test.ts` (bun:test, direct `.mjs` import). Build a
small helper that writes a temp workspace:

```ts
import { describe, expect, it } from 'bun:test';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  validDate, dateAdd, parseGraphYaml, serializeGraph, validateGraph,
  loadGraph, saveGraph, computeFrontier, parseResult, applyResult,
  statusMarkdown, extractYaml,
} from '../skills/teach/scripts/teach-graph.mjs';

function makeWorkspace(graphYaml: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'teach-graph-'));
  writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${graphYaml}\`\`\`\n`);
  return dir;
}
```

Use the canonical 2-space-indent node format from
`skills/teach/TOPIC-GRAPH-FORMAT.md` for all fixtures (2-space `- id:`,
4-space keys) — other indent styles are plan 002's territory.

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`.

### Step 3: Pin parsing, validation, and round-trip

Add tests (one `describe` per area):

- **parse**: canonical two-node fixture → 2 nodes; field types correct
  (`requires` array, `review_interval_days` number, `last_success` string or null).
- **validate**: each of — missing `id`, uppercase id, duplicate id, invalid
  `status`, missing `mastery_bar`, `requires: ["ghost"]` (unresolved),
  a 2-node cycle (`a requires b`, `b requires a`) — produces ≥1 error
  mentioning the offending node id; the canonical fixture produces `[]`.
- **round-trip**: `serializeGraph(parseGraphYaml(x))` twice — second pass
  output equals first pass output (stability, not byte-equality with input).
- **extractYaml**: a markdown file with no ```yaml block throws.

**Verify**: same test command → `EXIT=0`, new tests listed as passing.

### Step 4: Pin result parsing and application math

- **parseResult**: the documented line from `skills/teach/TEACH-RESULT-FORMAT.md`
  parses; missing field, `score=5/0`, `score=6/5`, `mode=exam`,
  `closed_book=maybe`, `hints=-1`, `date=2026-13-01` each throw.
- **applyResult, target math** (use a fixture with `basics` mastered at
  interval 4 and `advanced` untaught requiring basics):
  - `advanced` 4/5 closed-book 0-hints lesson → pass; status `mastered`,
    `review_interval_days` 2, `next_due` = date+2, `failure_count` 0,
    `success_count` 1, evidence gained `result:<date>:lesson:4/5`.
  - Same node passing again → interval 4 (2×2); a third pass → 8.
  - 3/5 → fail: interval 1, `next_due` = date+1, status `practicing`,
    `failure_count` 1; second consecutive fail → `stalled` +
    `stalled_reason` set; `success_count` unchanged by failures.
  - 5/5 with `hints=1` → fail path (hints disqualify). 5/5 with
    `closed_book=false` → fail path.
  - A mastered node failing once stays `mastered` (only its interval shrinks).
- **implicit credit**: target passes with `exercised=basics` → `basics`
  interval goes 4 → 6 (ceil(4×1.5)), evidence gains `implicit:<date>:via:<target>`;
  with `missed=basics exercised=basics` → basics takes the failure path;
  an exercised node whose status is `practicing` is untouched.
- **unknown ids**: result naming an unknown `node`, `missed`, or `exercised`
  id throws before any mutation (assert the graph object is unchanged).

**Verify**: same test command → `EXIT=0`.

### Step 5: Pin frontier computation and statusMarkdown shape

- **frontier**: with `basics` mastered `next_due` yesterday → `due_reviews`
  contains it and recommendation type is `review`; with nothing due and
  `advanced` unlocked → type `lesson`, target `advanced`; with 6 mastered-due
  nodes → type `quiz`; with only a stalled node and nothing unlocked →
  type `remediation`; empty graph → type `complete`.
- **sessionNumber via frontier**: create `lessons/` with 4 `.html` files in
  the temp workspace → `session_number` is 5. (Do NOT assert what the
  recommendation is in the session-5-zero-due case — plan 003 changes it.)
- **statusMarkdown**: output contains `Mastered nodes:`, `Next Action`, and
  the recommendation type. (Do NOT assert the title line or full section
  list — plan 004 changes the shape.)
- **saveGraph/loadGraph integration**: apply a result via `loadGraph` →
  `applyResult` → `saveGraph`, re-`loadGraph`, and assert the updated node
  state persisted.

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"; grep -c "pass" /tmp/teach_tests.txt` → `EXIT=0`.

## Test plan

This plan IS the test plan; the suite above is the deliverable. Target ≥35
assertions across parse / validate / result / frontier / round-trip. Structural
pattern: `test/brain-deep-research.test.ts`. Final check:
`bun test test/teach-graph.test.ts` → 0 fail.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0 with ≥25 passing tests, 0 fail
- [ ] `bun run typecheck` exits 0
- [ ] `bun skills/teach/scripts/teach-graph.mjs --help` prints usage (CLI intact)
- [ ] `bun -e "import('./skills/teach/scripts/teach-graph.mjs').then(m => console.log(typeof m.applyResult))"` prints `function` with no usage text
- [ ] `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts test/routing-eval-cli.test.ts` exits 0
- [ ] `git status` shows changes only in `skills/teach/scripts/teach-graph.mjs` and `test/teach-graph.test.ts`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `skills/teach/scripts/teach-graph.mjs` no longer ends with a bare `main();`
  or its functions differ from the excerpts (drift — the file was under active
  development at plan time).
- A behavior you are told to pin in steps 3–5 does not match what the live
  code does (e.g. first-success interval is not 2). That means the code
  changed; do not "fix" either side — report the mismatch.
- Adding `export` keywords or the `import.meta.main` guard changes any CLI
  output (it must not).
- `test/teach-graph.test.ts` already exists.

## Maintenance notes

- `import.meta.main` is a Bun-ism (the repo's exemplar scripts already rely on
  it). Running the script with plain `node` will silently do nothing after
  this change; the shebang is `#!/usr/bin/env bun` and SKILL.md instructs
  `bun`, so this matches intent — but a reviewer should know.
- Plans 002 and 003 will extend this suite with regression tests for the bugs
  listed as "do not pin". If they land first (they should not), rebase this
  suite's expectations onto their changed behavior.
