# Plan 007: Add a `not_contains` rule-check op to the skillopt judge vocabulary

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- src/core/skillopt/ test/skillopt/ skills/skill-optimizer/SKILL.md docs/tutorials/improving-skills-with-skillopt.md`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1 (small enabler; plan 008 depends on it)
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests / dx
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

Skillopt rule judges can assert that text IS present (`contains`, `regex`,
`section_present`) but have no reliable way to assert that text is ABSENT.
Absence checks are how a benchmark pins "don't do X" behaviors — e.g. "the
Tier 0 turn must NOT already contain the Tier 1 question set", or "a
stay-in-tier turn must NOT advance to Tier 2".

Today the only way to encode absence is a negative-lookahead regex, and that
encoding is silently broken: `score.ts` compiles every regex with the `m` flag,
so `^` matches at every line start, and a pattern like
`^(?![\s\S]*Tier 2)[\s\S]*Tier 1[\s\S]*$` (used today in
`skills/adversarial-thinking/skillopt-benchmark.jsonl` row 006) passes whenever
ANY line-start position is followed by "Tier 1" but not "Tier 2" — including
outputs that clearly contain "Tier 2" earlier. A first-class `not_contains` op
makes absence checks trivial, correct, and readable, for every benchmark in the
repo. Plan 008 then uses it to harden the adversarial-thinking benchmark.

## Current state

Files and their roles:

- `src/core/skillopt/types.ts` — `RuleCheckOp` union + `RuleCheck` shape (lines 20-32).
- `src/core/skillopt/score.ts` — `applyCheck()` switch implementing each op (lines 74-107).
- `src/core/skillopt/benchmark.ts` — loader-side validation: `VALID_RULE_OPS`
  set (lines 30-38) and the arg-type hint string (line ~267).
- `src/core/skillopt/bootstrap-benchmark.ts` — the bootstrap prompt lists the
  op vocabulary twice (lines 41 and 57 mention `tool_not_called`; the
  surrounding lists enumerate all ops) and re-validates with a local
  `VALID` set (line 184).
- `skills/skill-optimizer/SKILL.md` — user-facing vocabulary line 113:
  `` `section_present`, `max_chars`, `min_citations`, `tool_called`, `tool_not_called`. ``
- `docs/tutorials/improving-skills-with-skillopt.md` — op reference table
  (row for `tool_not_called` at line ~121).
- `test/skillopt/score.test.ts` — op behavior tests (`describe('scoreRule', …)`).
- `test/skillopt/benchmark.test.ts` — loader validation tests.

Excerpt — `src/core/skillopt/types.ts:20-32`:

```ts
export type RuleCheckOp =
  | 'contains'
  | 'regex'
  | 'section_present'
  | 'max_chars'
  | 'min_citations'
  | 'tool_called'
  | 'tool_not_called';

export interface RuleCheck {
  op: RuleCheckOp;
  arg: string | number;
}
```

Excerpt — `src/core/skillopt/score.ts:74-107` (`applyCheck`, abridged):

```ts
function applyCheck(trajectory: Trajectory, check: RuleCheck): boolean {
  const text = trajectory.final_text;
  switch (check.op) {
    case 'contains':
      return typeof check.arg === 'string' && text.includes(check.arg);
    case 'regex': {
      if (typeof check.arg !== 'string') return false;
      try {
        return new RegExp(check.arg, 'm').test(text);
      } catch {
        return false;
      }
    }
    // … section_present, max_chars, min_citations, tool_called …
    case 'tool_not_called':
      return typeof check.arg === 'string' &&
        !trajectory.tool_calls.some((tc) => tc.name === check.arg);
  }
}
```

Excerpt — `src/core/skillopt/benchmark.ts:30-38`:

```ts
const VALID_RULE_OPS: ReadonlySet<RuleCheckOp> = new Set([
  'contains',
  'regex',
  'section_present',
  'max_chars',
  'min_citations',
  'tool_called',
  'tool_not_called',
]);
```

The arg-type hint in `benchmark.ts` (inside `validateRuleCheck`, line ~267)
currently reads:

```
hint: `arg must be a string (contains, regex, section_present, tool_called, tool_not_called) or number (max_chars, min_citations).`,
```

Excerpt — `src/core/skillopt/bootstrap-benchmark.ts:184`:

```ts
const VALID = new Set(['contains', 'regex', 'section_present', 'max_chars', 'min_citations', 'tool_called', 'tool_not_called']);
```

Convention notes:

- Tests use `bun:test` (`describe`/`test`/`expect`). Model new cases after the
  existing ones in `test/skillopt/score.test.ts` (`describe('scoreRule', …)`,
  which builds trajectories via a local `makeTrajectory()` helper).
- Comment style in `score.ts` is sparse; do not add narration comments.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `bun run typecheck > /tmp/plan007_tsc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Skillopt unit tests | `bun test test/skillopt/ > /tmp/plan007_tests.txt 2>&1; echo "EXIT=$?"` | `EXIT=0`; `grep -c " fail" /tmp/plan007_tests.txt` shows `0 fail` |
| llms bundle freshness (safety gate) | `bun test test/build-llms.test.ts > /tmp/plan007_llms.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` (if it fails after your doc edits, run `bun run build:llms` and commit the regenerated bundles) |

Repo iron rule: redirect test output to a file first; never pipe through
`tail`/`head` directly.

## Scope

**In scope** (the only files you should modify):

- `src/core/skillopt/types.ts`
- `src/core/skillopt/score.ts`
- `src/core/skillopt/benchmark.ts`
- `src/core/skillopt/bootstrap-benchmark.ts`
- `skills/skill-optimizer/SKILL.md` (one vocabulary line)
- `docs/tutorials/improving-skills-with-skillopt.md` (one table row)
- `test/skillopt/score.test.ts`
- `test/skillopt/benchmark.test.ts`
- (only if `bun test test/build-llms.test.ts` fails) `llms-full.txt` / `llms.txt` via `bun run build:llms`

**Out of scope** (do NOT touch):

- Any `skills/*/skillopt-benchmark.jsonl` — plan 008 owns benchmark content.
- `src/core/skillopt/reflect.ts`, `audit.ts`, `orchestrator.ts` — the new op
  flows through `RuleCheckResult` untouched; no changes needed there.
- The `min_citations`/`countCitations` logic and every existing op's semantics.

## Git workflow

- Branch: `advisor/007-not-contains-rule-op`.
- One commit: `feat(skillopt): add not_contains rule-check op`.
- Do NOT push, do NOT open a PR, do NOT bump VERSION/CHANGELOG — the operator
  ships via `/ship`, which owns release bookkeeping.

## Steps

### Step 1: Extend the type union

In `src/core/skillopt/types.ts`, add `'not_contains'` to `RuleCheckOp`,
immediately after `'contains'`:

```ts
export type RuleCheckOp =
  | 'contains'
  | 'not_contains'
  | 'regex'
  ...
```

**Verify**: `bun run typecheck > /tmp/plan007_tsc1.txt 2>&1; echo "EXIT=$?"` →
`EXIT=1` is acceptable at this intermediate point ONLY if every error is a
non-exhaustive-switch error in `score.ts` (that is the compiler telling you
step 2 is needed). Any other error class → STOP.

### Step 2: Implement the op in the scorer

In `src/core/skillopt/score.ts` `applyCheck()`, add directly after the
`'contains'` case:

```ts
    case 'not_contains':
      return typeof check.arg === 'string' && !text.includes(check.arg);
```

**Verify**: `bun run typecheck > /tmp/plan007_tsc2.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`

### Step 3: Accept the op in both validators

1. `src/core/skillopt/benchmark.ts` — add `'not_contains'` to `VALID_RULE_OPS`
   (after `'contains'`), and update the arg-type hint string to include it in
   the string-arg list:
   `arg must be a string (contains, not_contains, regex, section_present, tool_called, tool_not_called) or number (max_chars, min_citations).`
2. `src/core/skillopt/bootstrap-benchmark.ts` — add `'not_contains'` to the
   `VALID` set at line ~184, and add one line to EACH of the two op-vocabulary
   lists in the bootstrap prompt (near lines 41 and 57), matching the
   surrounding one-line format, e.g.:
   `- not_contains: arg: substring that must NOT appear in the output`

**Verify**: `grep -c "not_contains" src/core/skillopt/benchmark.ts` → `2` (set entry + hint) and `grep -c "not_contains" src/core/skillopt/bootstrap-benchmark.ts` → `3`

### Step 4: Update the two documentation surfaces

1. `skills/skill-optimizer/SKILL.md` line ~113 — extend the vocabulary
   sentence to include `not_contains` after `contains`:
   `` Rule-check vocabulary you'll strengthen with: `contains`, `not_contains`, `regex`, `section_present`, `max_chars`, `min_citations`, `tool_called`, `tool_not_called`. ``
2. `docs/tutorials/improving-skills-with-skillopt.md` — add a table row
   directly under the `contains` row, matching the table's format:
   `| \`not_contains\` | substring | the output does NOT contain that substring |`
   (match the exact column phrasing used by adjacent rows).

**Verify**: `grep -c "not_contains" skills/skill-optimizer/SKILL.md` → `1`;
`grep -c "not_contains" docs/tutorials/improving-skills-with-skillopt.md` → `1`

### Step 5: Add tests

1. In `test/skillopt/score.test.ts`, inside `describe('scoreRule', …)`, add:
   - passes when the substring is absent:
     `scoreRule(makeTrajectory with final_text lacking 'Tier 2', [{op:'not_contains', arg:'Tier 2'}])` → `1`
   - fails when present: final_text containing `Tier 2` → `0`
   - non-string arg fails closed: `[{op:'not_contains', arg: 3}]` → `0`
   Use the file's existing trajectory helper — read the top of the file and
   copy the construction pattern of the neighboring `contains` tests exactly.
2. In `test/skillopt/benchmark.test.ts`, add one loader case: a benchmark row
   whose check is `{"op":"not_contains","arg":"x"}` loads without throwing
   (model after the existing valid-op loader tests in that file; find them via
   `grep -n "contains" test/skillopt/benchmark.test.ts`).

**Verify**: `bun test test/skillopt/ > /tmp/plan007_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`, and the new tests appear in the output (`grep -c "not_contains" /tmp/plan007_tests.txt` ≥ 1)

### Step 6: Full gate

**Verify**: all three commands in "Commands you will need" succeed. If the
llms freshness test fails, run `bun run build:llms` and include the
regenerated bundles in the commit, then re-run it to confirm exit 0.

## Test plan

- New unit tests (step 5): 3 scorer cases + 1 loader case, modeled on the
  existing `contains` tests in `test/skillopt/score.test.ts` and the op
  validation tests in `test/skillopt/benchmark.test.ts`.
- Full `bun test test/skillopt/` suite green (regression gate for the other
  ops and for `scoreRuleDetailed`'s per-check diagnostics, which the new op
  flows through automatically via `check_results`).

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun run typecheck` exits 0
- [ ] `bun test test/skillopt/` exits 0, including ≥4 new `not_contains` assertions
- [ ] `grep -rn "not_contains" src/core/skillopt/types.ts src/core/skillopt/score.ts` → 1 hit in each
- [ ] `bun test test/build-llms.test.ts` exits 0
- [ ] `git status --porcelain` lists only in-scope files
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Any "Current state" excerpt no longer matches the live code (upstream-merge
  note: commit `d756b64f` warns a v0.42.53.0 upstream merge may rework these
  same files — if the switch in `score.ts` or the validator shape has changed
  materially, re-plan rather than force the diff).
- Typecheck errors outside `score.ts`'s switch exhaustiveness appear after
  step 1.
- You find an existing absence-style op (e.g. someone already added
  `not_contains` or `absent`) — report; the plan is then obsolete.
- The tutorial table's format doesn't match the row template — adjust wording
  to the table's actual columns, but if the table is gone entirely, STOP.

## Maintenance notes

- Plan 008 rewrites `skills/adversarial-thinking/skillopt-benchmark.jsonl` to
  use `not_contains`; land this plan first.
- Future reviewers: `not_contains` is deliberately case-sensitive, mirroring
  `contains`. Benchmarks needing case-insensitive absence should use a regex
  with a character class (e.g. `[Tt]ier 2`) — do not add an `i` flag to the
  shared regex compiler; existing benchmarks were authored against `m`-only
  semantics.
- The bootstrap generator will now propose `not_contains` checks; the
  skill-optimizer skill's "review AND STRENGTHEN" step remains the human gate
  on their quality.
