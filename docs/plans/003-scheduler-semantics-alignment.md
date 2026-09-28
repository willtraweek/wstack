# Plan 003: Align scheduler semantics — quiz targets, stalled recovery, doc/code priority order, local dates

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/teach/scripts/teach-graph.mjs skills/teach/SKILL.md skills/teach/TEACH-RESULT-FORMAT.md skills/teach/TOPIC-GRAPH-FORMAT.md test/teach-graph.test.ts`
> Changes from plans 001 (exports, tests) and 002 (parser) are EXPECTED.
> Any other change to `computeFrontier`/`applySuccess`/`applyFailure`/
> `todayString` or to SKILL.md's "Knowledge Frontier" section: compare against
> the excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/001-teach-graph-test-harness.md (002 recommended first but not required)
- **Category**: bug
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

The teach skill's core promise is "compute the next action from the graph —
don't infer it from vibes." Four confirmed defects undercut that:

1. The **fifth-session quiz recommendation can be empty**: with zero due
   reviews the script recommends `{type: "quiz", target: []}` (demonstrated at
   plan time — session 5, one mastered node, no dues). The agent is told to
   build a broad quiz over nothing.
2. A node that stalls and later recovers **keeps its `stalled_reason`**
   forever (demonstrated: a `mastered` node carrying
   `stalled_reason: "failed target mastery gate"`), while the format doc
   defines the field as "short reason when `status: stalled`". Future
   sessions read contradictory state.
3. **SKILL.md and the script disagree on next-action priority**: the doc ranks
   stalled-node remediation ABOVE new frontier lessons; the script ranks it
   BELOW. An agent following the prose and an agent trusting the script pick
   different next actions.
4. `todayString()` uses the **UTC** date. Any session after 7pm US-Central
   (this machine's zone) stamps tomorrow's date, shifting `next_due` and
   review-due checks by a day — a gratuitous error in a spaced-repetition tool.

## Current state

All excerpts from commit `77ecd736`; line refs into
`skills/teach/scripts/teach-graph.mjs` unless noted. Plans 001/002 do not
touch these bodies (001 adds `export` keywords only).

- Recommendation logic, `computeFrontier` (lines 299–311):

  ```js
  const nextSession = sessionNumber(workspace);
  let recommended_next;
  if (due_reviews.length >= 6 || (nextSession % 5 === 0 && graph.nodes.some((node) => node.status === 'mastered'))) {
    recommended_next = { type: 'quiz', target: due_reviews.slice(0, 12), reason: 'broad timed review cadence is due' };
  } else if (due_reviews.length > 0) {
    recommended_next = { type: 'review', target: due_reviews.slice(0, 5), reason: 'review is due before new teaching' };
  } else if (unlocked_frontier.length > 0) {
    recommended_next = { type: 'lesson', target: unlocked_frontier[0], reason: 'first unlocked frontier node' };
  } else if (stalled_nodes.length > 0) {
    recommended_next = { type: 'remediation', target: stalled_nodes[0], reason: 'no unlocked frontier; remediate stalled node' };
  } else {
    recommended_next = { type: 'complete', target: null, reason: 'all graph nodes are mastered or graph is empty' };
  }
  ```

- Success path, `applySuccess` (lines 367–377) — note it never clears
  `stalled_reason`:

  ```js
  function applySuccess(node, result, multiplier) {
    const current = intField(node.review_interval_days, 0);
    const nextInterval = current > 0 ? Math.max(2, Math.ceil(current * multiplier)) : 2;
    node.status = 'mastered';
    node.success_count = intField(node.success_count, 0) + 1;
    node.failure_count = 0;
    ...
  }
  ```

- Failure path, `applyFailure` (lines 379–391) — note line 381 is a no-op
  self-assignment that reads like an intended reset:

  ```js
  node.failure_count = intField(node.failure_count, 0) + 1;
  node.success_count = intField(node.success_count, 0);   // <-- no-op
  ```

- Date default, `todayString` (lines 40–42):

  ```js
  function todayString() {
    return new Date().toISOString().slice(0, 10);   // UTC date
  }
  ```

- The doc's priority list, `skills/teach/SKILL.md` lines 164–174
  ("## Knowledge Frontier"):

  ```md
  1. due reviews first,
  2. broad quiz if the review queue is large or the fifth-session cadence hits,
  3. remediation for stalled high-priority nodes,
  4. unlocked frontier nodes whose prerequisites are mastered,
  5. parallel frontier nodes when the preferred path is blocked.
  ```

  But SKILL.md line 80 also says: "If a node stalls, keep progress alive with
  parallel frontier nodes while creating remediation for the weak
  prerequisite" — which matches the script's frontier-before-remediation
  order, not the numbered list.

- **Decision, already made — implement, don't re-litigate**: the SCRIPT's
  order is correct (frontier lessons before stalled remediation), for two
  reasons: (a) a stalled node just failed twice; immediately re-teaching it
  fights spacing, while its locked dependents naturally shrink the frontier
  until remediation surfaces; (b) it matches SKILL.md line 80's own guidance.
  Fix the numbered list in SKILL.md to match the script. The script has no
  per-node priority field, so the doc's "high-priority" qualifier is
  unimplementable as written.

- Related doc nits fixed here while these files are open:
  - `skills/teach/TEACH-RESULT-FORMAT.md` line 16: the example uses
    `missed=implicit-review-credit`, which reads like a keyword, not a node
    id. Change the example's missed id to `spaced-repetition` (with the same
    surrounding fields).
  - `skills/teach/TOPIC-GRAPH-FORMAT.md` (Rules section): `next_due` on
    non-mastered nodes is retry-readiness information only; due-review
    selection considers mastered nodes. One sentence making that explicit.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Teach-graph tests | `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_tc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Routing still clean after SKILL.md edit | `bun src/cli.ts routing-eval > /tmp/teach_route.txt 2>&1; echo "EXIT=$?"; head -3 /tmp/teach_route.txt` | `EXIT=0`, `routing-eval: OK` |
| Skill conformance | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts > /tmp/teach_conf.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |

## Scope

**In scope** (the only files you should modify):
- `skills/teach/scripts/teach-graph.mjs` — `computeFrontier`, `applySuccess`,
  `applyFailure` (one line), `todayString`.
- `skills/teach/SKILL.md` — the "## Knowledge Frontier" numbered list only.
- `skills/teach/TEACH-RESULT-FORMAT.md` — the example line only.
- `skills/teach/TOPIC-GRAPH-FORMAT.md` — one sentence in Rules.
- `test/teach-graph.test.ts` — regression tests.

**Out of scope** (do NOT touch, even though they look related):
- The pass-gate rule (≥0.8, closed-book, zero hints → mastered on first pass).
  It is the documented mastery contract; changing it is a design decision
  recorded as out of scope in `plans/README.md`.
- Parser functions (`scalar`, `parseGraphYaml`) — plan 002.
- `statusMarkdown` — plan 004.
- SKILL.md frontmatter `triggers:` — routing depends on them.

## Git workflow

- Branch per operator instruction; default `advisor/003-scheduler-semantics`.
- Conventional commit, e.g. `fix(teach): quiz-target fallback, stalled_reason reset, local dates, doc/code priority parity`.
- Do NOT push or open a PR — hand the branch back to the operator.

## Steps

### Step 1: Quiz target falls back to mastered nodes

In `computeFrontier`, compute the quiz target as: `due_reviews` first; if
fewer than 12, pad with remaining mastered node ids ordered by oldest
`last_success` first (nulls first), up to 12 total, no duplicates. Keep the
trigger condition unchanged. Implementation sketch:

```js
const masteredByAge = graph.nodes
  .filter((node) => node.status === 'mastered' && !due_reviews.includes(node.id))
  .sort((a, b) => String(a.last_success ?? '') < String(b.last_success ?? '') ? -1 : 1)
  .map((node) => node.id);
const quizTarget = [...due_reviews, ...masteredByAge].slice(0, 12);
```

Use `quizTarget` in the quiz branch. The cadence-triggered branch requires ≥1
mastered node, so the target can no longer be empty.

**Verify**: `bun test test/teach-graph.test.ts` with step 4's tests → pass.

### Step 2: Clear stall state on success; delete the no-op

1. In `applySuccess`, after `node.status = 'mastered';` add
   `node.stalled_reason = null;`
   (`serializeGraph` only emits the field when truthy, so recovered nodes
   drop it from the file.)
2. In `applyFailure`, delete the no-op line
   `node.success_count = intField(node.success_count, 0);` and add a one-line
   comment stating the invariant: `// success_count is lifetime; failure_count is consecutive (reset on success)`.

**Verify**: `bun test test/teach-graph.test.ts` → the plan-001 test asserting
`success_count` unchanged by failures still passes; step 4's recovery test passes.

### Step 3: Local date default

Replace `todayString()`:

```js
function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
```

`--today` handling and all internal date math (`dateAdd`, comparisons) stay
UTC-normalized as-is — they operate on date strings, not clock time.

**Verify**: `bun skills/teach/scripts/teach-graph.mjs frontier <any valid workspace>` →
`"today"` equals the machine's local date (`date +%F`).

### Step 4: Regression tests

Add to `test/teach-graph.test.ts` (`describe('scheduler semantics')`):

- Fixture: 2 mastered nodes (`next_due` in the future), 4 lesson HTML files in
  the workspace (session 5), zero due → recommendation is `quiz` and target
  equals both mastered ids (oldest `last_success` first).
- Same fixture with 1 due node → target starts with the due id, padded with
  the other mastered id, no duplicates.
- Stall → recover: fail a node twice (→ `stalled`, `stalled_reason` set), then
  pass 5/5 closed-book → status `mastered` AND `stalled_reason` null AND the
  re-serialized YAML does not contain `stalled_reason`.
- `todayString` is not directly exported/tested; instead assert the `frontier`
  CLI path via `--today` still works (existing tests cover it).

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`.

### Step 5: Align the docs

1. `skills/teach/SKILL.md` "## Knowledge Frontier" — replace the numbered list
   with the implemented order and rationale:

   ```md
   1. due reviews first,
   2. broad quiz if the review queue is large or the fifth-session cadence hits,
   3. unlocked frontier nodes whose prerequisites are mastered,
   4. remediation for stalled nodes once no frontier node is unlocked,
   5. parallel frontier nodes when the preferred path is blocked.

   Stalled nodes deliberately rank below fresh frontier work: a just-failed
   node needs spacing before re-teaching, and its locked dependents shrink
   the frontier until remediation surfaces on its own.
   ```

2. `skills/teach/TEACH-RESULT-FORMAT.md` — change the example's
   `missed=implicit-review-credit` to `missed=spaced-repetition`.
3. `skills/teach/TOPIC-GRAPH-FORMAT.md` Rules — add: "`next_due` on a
   non-mastered node records when it is ready to retry; the due-review queue
   itself only draws from `mastered` nodes."

**Verify**: `bun src/cli.ts routing-eval > /tmp/teach_route.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`, `routing-eval: OK` (SKILL.md triggers untouched), and
`bun test test/skills-conformance.test.ts test/skill-manifest.test.ts` → exit 0.

## Test plan

Step 4's tests (≥4 new) in `test/teach-graph.test.ts`, following plan 001's
fixtures/helpers. Full teach suite + conformance suite green.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0, including new quiz-target and stall-recovery tests
- [ ] `bun run typecheck` exits 0
- [ ] `grep -n "success_count = intField(node.success_count, 0);" skills/teach/scripts/teach-graph.mjs` → no matches
- [ ] `grep -n "stalled_reason = null" skills/teach/scripts/teach-graph.mjs` → 1 match in `applySuccess`
- [ ] `grep -n "remediation for stalled high-priority nodes" skills/teach/SKILL.md` → no matches
- [ ] `bun src/cli.ts routing-eval` exits 0 with `routing-eval: OK`
- [ ] `git status` shows changes only in the five in-scope files
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 001's test file does not exist and pass first.
- The `computeFrontier` / `applySuccess` / `applyFailure` bodies differ from
  the excerpts beyond plan 001/002's documented changes.
- SKILL.md's "## Knowledge Frontier" section no longer contains the quoted
  numbered list (someone already resolved the contradiction — possibly the
  other way; do not overwrite a newer decision).
- Any conformance or routing-eval check fails after your SKILL.md edit.

## Maintenance notes

- The frontier-before-remediation ordering is now load-bearing in BOTH prose
  and code; if a future `priority` field is added to nodes, revisit whether
  high-priority stalled nodes should jump the queue (the original doc's
  intent) — that requires schema + parser + serializer changes (see plan 002
  maintenance note about the field allowlist).
- Reviewer should sanity-check the quiz-target ordering choice (oldest
  `last_success` first) — it biases broad quizzes toward the most-decayed
  memories, which is the point.
- Deliberately NOT changed: single closed-book ≥80% zero-hint pass granting
  `mastered` immediately. If real usage shows premature mastery, the design
  option is requiring N successes before `practicing → mastered`; that is a
  product decision, not a bug fix.
