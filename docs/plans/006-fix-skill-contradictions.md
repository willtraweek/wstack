# Plan 006: Fix the two internal contradictions in the adversarial-thinking SKILL.md

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/adversarial-thinking/SKILL.md`
> If the file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

`skills/adversarial-thinking/SKILL.md` is a prompt-program: its text IS the
executable. It currently contains two internal contradictions that make a
literal-minded model behave wrongly or unpredictably:

1. **The Gauntlet mode rule licenses red-teaming fog.** The mode line says a
   gauntlet "may start at Tier 3 only when [the operator] explicitly requests a
   gauntlet **or** the existing context already satisfies Tiers 0-2." Read
   literally, an explicit request alone permits starting at Tier 3 with zero
   context — which directly contradicts the skill's own Contract ("Do not
   red-team fog. Clarify before attacking"), its Anti-Patterns list, and its own
   benchmark (row `adversarial-thinking-002` rewards running Tier 0 first on an
   explicit gauntlet request with no context). It is also mechanically
   impossible: Tier 3's direction set is selected by the output type fixed in
   Tier 0, so Tier 3 cannot run correctly before Tier 0 has happened.
2. **Tier exit criteria contradict the Confidence Gate.** Five tiers say "Exit
   only after … confidence 9 or 10", but the gate's progression rules say at
   7-8 the council should advance "when the last set already stopped paying",
   and the Contract says to advance when "the last set has stopped yielding new
   signal." A compliant executor cannot satisfy both; the losing behavior is
   grinding a tier with follow-ups — which the skill's own Anti-Patterns section
   names as a failure.

Fixing the text settles the spec so the benchmark (plans 008/010) can be
aligned against a single, coherent definition of correct behavior.

## Current state

Relevant file (the only file in scope):

- `skills/adversarial-thinking/SKILL.md` — a 371-line fat-markdown skill; the
  text is loaded verbatim as a system prompt (both by agents and by the
  `gbrain skillopt` rollout harness, `src/core/skillopt/rollout.ts:86`).

Excerpts as of commit `77ecd736` (line numbers included):

Contract bullet (the diminishing-returns advancement rule) — line 28:

```
- Advance when the tier's governing question is genuinely answerable and the last set has stopped yielding new signal; from Tier 2 up, demonstrate that readiness rather than just asserting a number.
```

Contract bullet (clarify-before-attacking) — line 31:

```
- Do not red-team fog. Clarify before attacking.
```

Confidence Gate progression rules — lines 54-59:

```
Progression rules:

- **9 or 10:** advance to the next tier and ask its first question set.
- **7-8:** stay in tier; ask a narrower follow-up set targeting weak spots — unless the last set already stopped paying, in which case advance.
- **4-6:** stay in tier; reframe, because the current structure is unstable.
- **1-3:** pause and ask whether the premise, mode, or desired output is wrong.
```

The Gauntlet mode line — line 84 (operator-specific address redacted here):

```
- **Gauntlet:** may start at Tier 3 only when <operator-address> explicitly requests a gauntlet or the existing context already satisfies Tiers 0-2. If not, run the missing earlier tiers first.
```

Why Tier 3 depends on Tier 0 — line 102 and line 170:

```
102: This answer is load-bearing: it selects the red-team direction set in Tier 3, so pin it before going further. ...
170: Pull the direction set matching the output type fixed in Tier 0. ...
```

The five per-tier exit lines that hard-require 9-10 — lines 112, 138, 162, 216, 240:

```
112: Exit only after the output type is fixed, at least one answered Tier 0 set, and confidence 9 or 10.
138: Exit only after at least one answered Tier 1 set and confidence 9 or 10.
162: Exit only after at least one answered Tier 2 set and confidence 9 or 10.
216: Exit only after at least one answered Tier 3 set and confidence 9 or 10.
240: Exit only after at least one answered Tier 4 set and confidence 9 or 10.
```

Tier 5's exit line (line 273) has its own escape clause and is NOT in scope:

```
273: Exit after the draft plus at least one answered confirmation, and confidence 9 or 10, or explicitly label the artifact's gaps.
```

Frontmatter version field — line 3: `version: 0.4.0`.

Benchmark evidence that clarify-first is the intended gauntlet behavior —
`skills/adversarial-thinking/skillopt-benchmark.jsonl` row `adversarial-thinking-002`
(task: "Run a gauntlet on this … I have not explained the context, stakes,
alternatives, or what output I want." — checks require `Tier 0` and clarifying
behavior). Do not edit the benchmark in this plan; plan 008 owns it.

Repo conventions that apply:

- Skills are fat markdown files; the conformance test
  (`test/skills-conformance.test.ts`) requires frontmatter `name` +
  `description` and the sections `## Contract`, `## Anti-Patterns`,
  `## Output Format`. Your edits must not remove or rename any of these.
- The skillopt optimizer is forbidden from editing frontmatter, but manual
  edits like a version bump are normal (see `skills/skill-optimizer/SKILL.md`,
  "Iron Law").

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Skill conformance tests | `bun test test/skills-conformance.test.ts > /tmp/plan006_conf.txt 2>&1; echo "EXIT=$?"` | `EXIT=0`; file ends with `0 fail` |
| Typecheck (sanity; no src changes expected) | `bun run typecheck > /tmp/plan006_tsc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Benchmark still parses | `bun -e "const {loadBenchmark}=await import('./src/core/skillopt/benchmark.ts'); const b=loadBenchmark(process.cwd()+'/skills/adversarial-thinking/skillopt-benchmark.jsonl'); console.log('tasks',b.tasks.length)"` | prints `tasks 15` |

Repo iron rule: never pipe test output through `tail`/`head` directly —
redirect to a file first (as above), then inspect the file.

## Scope

**In scope** (the only file you should modify):

- `skills/adversarial-thinking/SKILL.md`

**Out of scope** (do NOT touch, even though they look related):

- `skills/adversarial-thinking/skillopt-benchmark.jsonl` — plan 008 aligns it
  after this plan lands; editing it here creates a merge hazard.
- `skills/RESOLVER.md`, `skills/manifest.json` — routing surface is unchanged
  (triggers and description stay as they are).
- Any file under `src/` or `test/`.
- The operator-specific personalization throughout the file — a separate,
  deferred decision (see `plans/README.md`); do not genericize names in this
  plan.
- Tier 5's exit line (line 273) — it already has a correct escape clause.

## Git workflow

- Branch: `advisor/006-fix-skill-contradictions` off the current branch.
- One commit, conventional-commit style matching repo history, e.g.
  `fix(skills): resolve gauntlet-entry and tier-exit contradictions in adversarial-thinking`.
- Do NOT push, do NOT open a PR, do NOT run any release/ship tooling — the
  operator ships via `/ship`.

## Steps

### Step 1: Fix the Gauntlet mode line

In `skills/adversarial-thinking/SKILL.md` (line 84 at planning time), replace
the entire Gauntlet bullet beginning `- **Gauntlet:** may start at Tier 3`
(regardless of its operator-specific address term):

```
- **Gauntlet:** may start at Tier 3 only when <operator-address> explicitly requests a gauntlet or the existing context already satisfies Tiers 0-2. If not, run the missing earlier tiers first.
```

with:

```
- **Gauntlet:** an explicit request selects this mode, but it starts at Tier 3 only when the existing context already satisfies Tiers 0-2 — including an output type fixed per Tier 0, which Tier 3's direction set depends on. Otherwise run the missing earlier tiers first, however the mode was requested.
```

**Verify**: `grep -c "explicitly requests a gauntlet or the existing context" skills/adversarial-thinking/SKILL.md` → `0`, and
`grep -c "however the mode was requested" skills/adversarial-thinking/SKILL.md` → `1`

### Step 2: Harmonize the five tier exit lines with the Confidence Gate

Replace each of the five exit lines (do NOT touch Tier 5's line 273):

Line 112 (Tier 0), replace:

```
Exit only after the output type is fixed, at least one answered Tier 0 set, and confidence 9 or 10.
```

with:

```
Exit only after the output type is fixed, at least one answered Tier 0 set, and the Confidence Gate clears — 9-10, or 7-8 when the last set has stopped yielding new signal (see Progression rules).
```

Lines 138 / 162 / 216 / 240 (Tiers 1-4), replace each:

```
Exit only after at least one answered Tier N set and confidence 9 or 10.
```

with (substituting the matching tier number N ∈ {1,2,3,4}):

```
Exit only after at least one answered Tier N set and the Confidence Gate clears — 9-10, or 7-8 when the last set has stopped yielding new signal (see Progression rules).
```

**Verify**: `grep -c "and confidence 9 or 10\." skills/adversarial-thinking/SKILL.md` → `1`
(the sole survivor is Tier 5's line: `and confidence 9 or 10, or explicitly label…` — confirm with
`grep -n "confidence 9 or 10" skills/adversarial-thinking/SKILL.md` → exactly one hit, on the Tier 5 exit line)
and `grep -c "the Confidence Gate clears" skills/adversarial-thinking/SKILL.md` → `5`

### Step 3: Bump the skill version

In the frontmatter, change `version: 0.4.0` to `version: 0.5.0` (behavioral
semantics changed). Touch nothing else in the frontmatter — `name`,
`description`, and `triggers` are routing surface and must stay byte-identical.

**Verify**: `grep -n "^version:" skills/adversarial-thinking/SKILL.md` → `3:version: 0.5.0`
and `git diff skills/adversarial-thinking/SKILL.md | grep "^[-+]" | grep -iv "gauntlet\|Exit only\|Confidence Gate\|version:\|^[-+][-+]" | wc -l` → `0`
(no lines changed beyond the three edits above)

### Step 4: Run the full verification set

**Verify**: all three commands from "Commands you will need" succeed with the
stated expected results.

## Test plan

No new test files. The machine gates are:

- `bun test test/skills-conformance.test.ts` — exits 0 (frontmatter + required
  sections intact for all 65 skills).
- The grep assertions in steps 1-3 (they are the regression tests for this
  text-level fix; plan 008 then encodes the corrected semantics into benchmark
  checks, and plan 010 adds a benchmark row that specifically exercises the
  7-8-with-diminishing-returns advancement).

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `grep -c "explicitly requests a gauntlet or the existing context" skills/adversarial-thinking/SKILL.md` → 0
- [ ] `grep -c "the Confidence Gate clears" skills/adversarial-thinking/SKILL.md` → 5
- [ ] `grep -c "confidence 9 or 10" skills/adversarial-thinking/SKILL.md` → 1 (Tier 5 only)
- [ ] `grep -n "^version:" skills/adversarial-thinking/SKILL.md` → `3:version: 0.5.0`
- [ ] `bun test test/skills-conformance.test.ts` exits 0
- [ ] `bun run typecheck` exits 0
- [ ] `git status --porcelain` shows only `skills/adversarial-thinking/SKILL.md` modified (plus `plans/README.md` if you update the status row)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The drift check shows `skills/adversarial-thinking/SKILL.md` changed since
  `77ecd736`, or any excerpt above does not match the live file.
- The exit lines are not found verbatim (e.g. someone already partially fixed
  them) — reconcile with the operator rather than guessing intent.
- The conformance test fails after your edit.
- You find yourself wanting to edit the benchmark, the resolver, or any file
  under `src/` — those are other plans' scope.

## Maintenance notes

- Plan 008 (benchmark alignment) and plan 010 (benchmark growth) both assume
  the post-fix semantics: gauntlet requests do not skip unmet tiers, and 7-8
  with diminishing returns is a legitimate advancement path. If a reviewer
  rejects either edit here, those plans must be re-scoped before execution.
- Reviewer attention: the wording "the Confidence Gate clears" is deliberately
  a cross-reference to the `## Confidence Gate` section — if that section is
  ever renamed, these five lines must follow.
- The skillopt optimizer may later rewrite body text via its own validated
  loop; that is expected and fine. What must never regress is the pair of
  invariants this plan establishes: (1) no Tier 3 entry without Tiers 0-2
  satisfied, (2) tier exits reference the gate rather than a bare 9-10.
