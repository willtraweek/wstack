# Plan 009: Add routing-eval fixtures for adversarial-thinking

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/RESOLVER.md skills/adversarial-thinking/ src/core/routing-eval.ts`
> If the RESOLVER row for adversarial-thinking or `routing-eval.ts` changed
> since this plan was written, compare against the "Current state" excerpts
> before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (independent of plans 006–008 and 010)
- **Category**: tests
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

24 skills in this repo carry a `routing-eval.jsonl` that pins "given this user
intent, the resolver routes to this skill" — including `ralph-loop`, the other
skill ported from the same upstream workspace. `adversarial-thinking` has
none, so its resolver row (six trigger phrases) is the only skill-dispatch
surface with zero regression coverage: a future RESOLVER.md edit, a new skill
with overlapping triggers (e.g. the adjacent `grilling` skill already owns
"stress-test this plan"), or a trigger-phrase rewording would silently break
routing for the operator's highest-touch thinking skill. The harness
(`gbrain routing-eval`, 163 fixtures, currently 100% top-1) exists; this plan
just plugs the missing skill into it.

## Current state

Files:

- `skills/RESOLVER.md:137` — the routing row (verify it is unchanged):

```
| "think through a hard problem", "poke holes", "red-team this", "distill my thinking", "hard decision", "socratic council" | `skills/adversarial-thinking/SKILL.md` |
```

- `skills/adversarial-thinking/` — contains `SKILL.md` +
  `skillopt-benchmark.jsonl`; NO `routing-eval.jsonl` today.
- `src/core/routing-eval.ts` — the harness. Facts your fixtures must respect:
  - Layer A normalizes text (lowercase, strip punctuation) and passes a
    fixture iff the expected skill's trigger phrase is a substring of the
    intent AND no other skill's trigger matches (`structuralRouteMatch`).
  - `expected_skill: null` = negative case (nothing specific may match).
  - Always-on skills (`signal-detector`, `brain-ops`, `ingest`) are exempt
    from ambiguity.
  - Fixture linter (D-CX-6) REJECTS an intent whose normalized text is
    verbatim-identical to one of the expected skill's trigger phrases —
    fixtures must embed triggers in natural sentences, not copy them.
  - Loader accepts `//` and `#` comment lines.
- Exemplar file to match, `skills/ralph-loop/routing-eval.jsonl` (first lines):

```
// Routing eval fixtures for skills/ralph-loop.
{"intent":"please run a ralph loop on this implementation plan","expected_skill":"ralph-loop"}
{"intent":"use the iterative adversarial review loop for this feature","expected_skill":"ralph-loop","ambiguous_with":["cross-modal-review"]}
```

- Baseline measured at planning time: `bun src/cli.ts routing-eval` →
  `routing-eval: OK — 163 case(s), 100% top-1 accuracy`, exit 0.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Routing eval | `bun src/cli.ts routing-eval > /tmp/plan009_routing.txt 2>&1; echo "EXIT=$?"; cat /tmp/plan009_routing.txt` | `EXIT=0`; summary line reports 100% top-1 |
| Harness unit tests | `bun test test/routing-eval.test.ts test/routing-eval-cli.test.ts > /tmp/plan009_tests.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |

## Scope

**In scope** (the only file you should create):

- `skills/adversarial-thinking/routing-eval.jsonl` (new)

**Out of scope** (do NOT touch):

- `skills/RESOLVER.md` — if a fixture fails, fix the FIXTURE (see escape
  hatch), never the resolver, in this plan.
- `skills/adversarial-thinking/SKILL.md` frontmatter `triggers:` — routing
  surface stays invariant.
- Other skills' routing-eval files.

## Git workflow

- Branch: `advisor/009-adversarial-routing-eval`.
- One commit: `test(skills): add routing-eval fixtures for adversarial-thinking`.
- Do NOT push, do NOT open a PR — the operator ships via `/ship`.

## Steps

### Step 1: Record the pre-edit baseline

Run the routing eval command. Record the case count `N_before` (163 at
planning time; it may have grown).

**Verify**: exit 0, `100% top-1 accuracy`.

### Step 2: Create the fixture file

Create `skills/adversarial-thinking/routing-eval.jsonl` with exactly:

```jsonl
// Routing eval fixtures for skills/adversarial-thinking.
{"intent":"I need to think through a hard problem: whether to wind down the fund this year","expected_skill":"adversarial-thinking"}
{"intent":"can you poke holes in my plan to self-host all the agents","expected_skill":"adversarial-thinking"}
{"intent":"red-team this pricing change before I commit to it","expected_skill":"adversarial-thinking"}
{"intent":"help me distill my thinking from this long thread into something reusable","expected_skill":"adversarial-thinking"}
{"intent":"I'm facing a hard decision about leaving the board and keep going in circles","expected_skill":"adversarial-thinking"}
{"intent":"convene the socratic council on this essay concept","expected_skill":"adversarial-thinking"}
{"intent":"poke holes in this rollout strategy before we announce it","expected_skill":"adversarial-thinking"}
{"intent":"what is the capital of australia","expected_skill":null}
{"intent":"convert 32 celsius to fahrenheit for me","expected_skill":null}
```

Design notes (already checked against the linter and the resolver row): each
positive embeds exactly one of the six trigger phrases inside a longer natural
sentence (never verbatim-equal, satisfying D-CX-6); all six triggers are
covered, with "poke holes" covered twice (it is the shortest, highest-risk
phrase); the two negatives are deliberately far from every resolver domain.

**Verify**: `python3 -c "import json; [json.loads(l) for l in open('skills/adversarial-thinking/routing-eval.jsonl') if l.strip() and not l.startswith('//')]" && echo PARSE_OK` → `PARSE_OK`

### Step 3: Run the eval and compare

Run the routing eval command again.

**Verify**: exit 0; case count = `N_before + 9`; still `100% top-1 accuracy`.

If accuracy drops below 100%:

- A POSITIVE failed as `missed` → the intent doesn't contain the trigger after
  normalization; fix the fixture sentence (do not touch RESOLVER.md).
- A POSITIVE failed as `ambiguous` (another skill's trigger also matched) →
  first choice: reword the fixture's surrounding words so only the intended
  trigger matches; if the collision is with a skill that legitimately co-fires
  on that phrasing, add `"ambiguous_with":["<that-skill>"]` (the ralph-loop
  exemplar shows the shape) and note which skill in the commit message.
- A NEGATIVE failed as `false_positive` → replace that negative with another
  clearly-unrelated intent and note the collision in the commit message.

### Step 4: Harness unit tests

**Verify**: `bun test test/routing-eval.test.ts test/routing-eval-cli.test.ts` → exit 0.

## Test plan

The fixture file IS the test. Gates: JSONL parse check (step 2), the eval run
at 100% with exactly +9 cases (step 3), and the harness's own unit tests
(step 4). No `test/` file changes.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `skills/adversarial-thinking/routing-eval.jsonl` exists with 9 fixtures + 1 comment line
- [ ] `bun src/cli.ts routing-eval` exits 0, reports `N_before + 9` cases, 100% top-1 accuracy, no malformed-line warnings
- [ ] `bun test test/routing-eval.test.ts test/routing-eval-cli.test.ts` exits 0
- [ ] `git status --porcelain` shows only the new fixture file (plus `plans/README.md`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The RESOLVER.md row for adversarial-thinking no longer matches the excerpt
  (triggers changed → fixtures need re-design against the new row).
- After the step 3 escape-hatch adjustments, any fixture still fails — that
  means a genuine trigger collision exists in the resolver; report which
  skills collide rather than papering over it with `ambiguous_with`.
- The routing-eval CLI itself errors (exit ≠ 0 for infrastructure reasons).

## Maintenance notes

- When anyone edits the adversarial-thinking resolver row or adds a skill with
  adjacent triggers (pressure-testing / critique / red-team territory —
  `grilling` and `ralph-loop` are the nearest neighbors today), this file is
  what catches the regression: run `bun src/cli.ts routing-eval` after any
  RESOLVER.md change.
- `gbrain skillopt --bootstrap-from-routing` can now also seed additional
  benchmark tasks from these fixtures if ever useful (see
  `skills/skill-optimizer/SKILL.md` decision tree).
