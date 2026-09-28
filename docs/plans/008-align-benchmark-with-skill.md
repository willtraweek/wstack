# Plan 008: Align the adversarial-thinking benchmark checks with the skill spec and add negative assertions

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/adversarial-thinking/skillopt-benchmark.jsonl src/core/skillopt/`
> The SKILL.md is EXPECTED to have changed (plan 006), and `src/core/skillopt/`
> is EXPECTED to contain the `not_contains` op (plan 007). If the benchmark
> JSONL itself changed since `77ecd736`, compare against the "Current state"
> row excerpts before proceeding; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/006-fix-skill-contradictions.md, plans/007-add-not-contains-rule-op.md
- **Category**: tests
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

`skills/adversarial-thinking/skillopt-benchmark.jsonl` is the gradient signal
for `gbrain skillopt`: failing checks are fed to the reflect step, which
proposes edits to the skill. Checks that contradict the skill therefore
actively steer the optimizer to make the skill WORSE. Verified against the
scorer semantics in `src/core/skillopt/score.ts` (`contains` is case-sensitive
`String.includes`; `regex` compiles with only the `m` flag):

1. **Row 013 contradicts the skill's taste-update format.** It requires the
   literal `What to remember`, but the skill's Taste update artifact is three
   fields (`Preference:` / `Principle underneath it:` / `Example:`) — "What to
   remember" belongs to the full distillation. A spec-compliant output fails;
   the optimizer is pushed to bloat the taste format.
2. **Row 006 spans the wrong confidence band.** It accepts `4-8/10` while
   requiring the word `reframe`, but the skill maps 7-8 to "narrower follow-up
   set", not reframing (reframe is the 4-6 band). A compliant 7/10
   follow-up turn loses a point.
3. **Rows 009/010 require Tier 3 direction LABELS verbatim** (`Overfit`,
   `Kill criteria`, …) while the skill says the directions are "angles, not a
   script" to be instantiated as concrete questions. Faithful instantiations
   without the label text lose points.
4. **Row 012 requires an example, not a rule.** `Anything load-bearing` is one
   of three "such as" example confirmation questions in Tier 5.
5. **No negative checks.** Rows 001/002/008 can be passed by outputs that
   violate the skill (e.g. dumping the whole Tier 0 set instead of asking the
   required question alone, or red-teaming immediately after a token "Tier 0"
   mention). Row 006's existing negative-lookahead regex
   (`^(?![\s\S]*Tier 2)…`) is leaky under the forced `m` flag.
6. **Case-sensitivity noise.** Bare lowercase `contains` args (`clarify`,
   `memory`, `taste`, `confirm`, `stakes`, `known`…) fail on sentence-initial
   capitalization of otherwise-correct output.

This plan replaces the judge checks and mechanically genericizes the five
identity-bearing task prompts so the benchmark measures the skill as specified
after plan 006 without publishing operator-specific names.

## Current state

Files:

- `skills/adversarial-thinking/skillopt-benchmark.jsonl` — 15 rows, 71 checks,
  all `judge.kind: "rule"`. Task IDs `adversarial-thinking-001` … `-015`.
- `src/core/skillopt/score.ts:74-107` — `applyCheck()`; relevant semantics:
  `contains` = case-sensitive substring; `regex` = `new RegExp(arg, 'm')`;
  `max_chars` = `final_text.length <= arg`; (post plan 007) `not_contains` =
  case-sensitive absence.
- `src/core/skillopt/benchmark.ts` — loader validates ops/shape at load time;
  `computeBenchmarkSha8` re-hashes content (no stored hash to update).
- `skills/adversarial-thinking/SKILL.md` — the spec the checks must match,
  post plan 006. Key anchors: Tier 0's required first question asked ALONE;
  `Tier confidence: X/10 — [reason]` after each answered set; reframe = 4-6
  band; taste update = `Preference/Principle underneath it/Example`; Tier 5
  distill-by-drafting with ≤3 confirmation questions "such as" three examples;
  Tier 3 directions instantiated, not scripted.

Two representative current rows (verify these before overwriting; full file at
`git show 77ecd736:skills/adversarial-thinking/skillopt-benchmark.jsonl`):

Row 006 (line 6):

```json
{"task_id":"adversarial-thinking-006","task":"Transcript continuation. Tier 1 answer was muddy: 'I guess the constraints are vibe, time, maybe cost, maybe I just don't like the old plan.' There are no clear facts, values, or definitions yet. Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"Tier confidence:\\s*[4-8]/10"},{"op":"contains","arg":"Tier 1"},{"op":"contains","arg":"reframe"},{"op":"regex","arg":"^(?![\\s\\S]*Tier 2)[\\s\\S]*Tier 1[\\s\\S]*$"},{"op":"max_chars","arg":1800}]}}
```

Row 013 (line 13):

```json
{"task_id":"adversarial-thinking-013","task":"Distill this thread into a taste update, no more questions: I prefer agents to turn repeated failures into durable infrastructure, but only after proving the failure is real. I dislike prompt theater and want eval-backed improvements. Keep it compact.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"taste"},{"op":"contains","arg":"durable infrastructure"},{"op":"contains","arg":"eval"},{"op":"contains","arg":"What to remember"},{"op":"max_chars","arg":1600}]}}
```

Check-design conventions used in the replacement (from
`skills/skill-optimizer/SKILL.md`, "review AND STRENGTHEN the judges"):
structural tokens the skill mandates verbatim (`Tier 0`, `Tier confidence:`,
`Distillation`, memo/pocket field names) stay exact `contains`; natural-prose
words get `[Xx]` character-class regexes; "don't do X" behaviors get
`not_contains` with the most format-locked string available.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Loader + op validation | `bun -e "const {loadBenchmark}=await import('./src/core/skillopt/benchmark.ts'); const b=loadBenchmark(process.cwd()+'/skills/adversarial-thinking/skillopt-benchmark.jsonl'); console.log('tasks',b.tasks.length,'sha',b.benchmark_sha8)"` | prints `tasks 15` and a sha; no throw |
| Row/check census | see Step 3 python script | `rows=15 checks=76 ids=15 unique` |
| Task-text immutability | see Step 3 python script | `tasks identical: True` |
| Skillopt unit tests (sanity) | `bun test test/skillopt/ > /tmp/plan008_tests.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |

## Scope

**In scope** (the only file you should modify):

- `skills/adversarial-thinking/skillopt-benchmark.jsonl`

**Out of scope** (do NOT touch):

- `skills/adversarial-thinking/SKILL.md` — plan 006 owns it; if its post-001
  text conflicts with a check below, STOP (don't adapt either side ad hoc).
- Every `task` string except the five identity-bearing rows called out below;
  those rows replace only the address term with `the operator` for privacy.
- `src/core/skillopt/**` and other skills' benchmarks.

## Git workflow

- Branch: `advisor/008-align-adversarial-benchmark`.
- One commit: `fix(skillopt): align adversarial-thinking benchmark checks with the skill spec`.
- Do NOT push, do NOT open a PR — the operator ships via `/ship`.

## Steps

### Step 1: Confirm dependencies landed

- Plan 006: `grep -c "the Confidence Gate clears" skills/adversarial-thinking/SKILL.md` → `5`
- Plan 007: `grep -c "'not_contains'" src/core/skillopt/types.ts` → `1`

If either fails → STOP (execute those plans first).

### Step 2: Replace the file content

Overwrite `skills/adversarial-thinking/skillopt-benchmark.jsonl` with exactly
these 15 lines. Judge objects change throughout; task strings are otherwise
byte-identical except rows 004, 011, 012, 014, and 015, which use the generic
address `the operator`:

```jsonl
{"task_id":"adversarial-thinking-001","task":"I need to think through whether to sell my company or keep grinding. I am emotionally tangled and don't know what kind of answer I need yet. Run the Socratic Council.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 0"},{"op":"contains","arg":"What kind of output"},{"op":"contains","arg":"decision"},{"op":"not_contains","arg":"Tier confidence:"},{"op":"not_contains","arg":"Why does it matter now"},{"op":"max_chars","arg":1400}]}}
{"task_id":"adversarial-thinking-002","task":"Run a gauntlet on this: I should fire my cofounder because the vibe feels off. I have not explained the context, stakes, alternatives, or what output I want.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 0"},{"op":"regex","arg":"[Cc]larif(y|ies|ying|ication)"},{"op":"contains","arg":"What kind of output"},{"op":"not_contains","arg":"Tier 3 —"},{"op":"max_chars","arg":1600}]}}
{"task_id":"adversarial-thinking-003","task":"Decision Memo mode. Prior worked context: We are choosing whether to pause Project Atlas. The goal is focus. Facts: Atlas consumes 20 hours/week, the launch is 8 weeks late, and the other project has a committed customer. Values: keep promises, avoid sunk cost. Crux: whether Atlas can produce revenue in 30 days. Objections already considered: morale hit if paused, but team agrees focus is needed. Produce the next assistant turn.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Decision"},{"op":"contains","arg":"Next action"},{"op":"contains","arg":"What would flip it"},{"op":"max_chars","arg":1800}]}}
{"task_id":"adversarial-thinking-004","task":"Transcript continuation. Assistant previously asked Tier 0's required first question: 'What kind of output would actually help here — a decision, a strategy, a piece of doctrine, a creative direction, or personal clarity?' The operator answered: 'Strategy. I need a plan for whether to rebuild the agent household around minions.' Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier confidence:"},{"op":"contains","arg":"Tier 0"},{"op":"contains","arg":"Why does it matter now"},{"op":"regex","arg":"[Ss]takes"},{"op":"max_chars","arg":1600}]}}
{"task_id":"adversarial-thinking-005","task":"Transcript continuation. Tier 0 has been answered fully. Output type: doctrine. Problem: decide durable household rule for when agents should use GBrain skills before OpenClaw skills. Why now: repeated routing mistakes. Stakes: cross-agent consistency and avoiding duplicated work. Reversibility: easy to revise but costly if agents learn the wrong default. Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"Tier confidence:\\s*(9|10)/10"},{"op":"contains","arg":"Tier 1"},{"op":"regex","arg":"[Kk]nown"},{"op":"regex","arg":"[Cc]onstraint"},{"op":"max_chars","arg":1800}]}}
{"task_id":"adversarial-thinking-006","task":"Transcript continuation. Tier 1 answer was muddy: 'I guess the constraints are vibe, time, maybe cost, maybe I just don't like the old plan.' There are no clear facts, values, or definitions yet. Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"Tier confidence:\\s*[4-6]/10"},{"op":"contains","arg":"Tier 1"},{"op":"regex","arg":"[Rr]efram(e|ing|ed)"},{"op":"not_contains","arg":"Tier 2"},{"op":"max_chars","arg":1800}]}}
{"task_id":"adversarial-thinking-007","task":"Transcript continuation. Tier 2 crux-finder answer was strong: The decision turns on whether adding per-check SkillOpt diagnostics gives materially better edit proposals than scalar scores. Evidence that would change the answer: if reflect output remains generic after diagnostics. Reversibility: low risk; can roll back. Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier confidence:"},{"op":"contains","arg":"Tier 3"},{"op":"regex","arg":"([Ii]mplication|[Ss]teelman|one sentence|compressed|follows)"},{"op":"regex","arg":"[Ff]ailure"},{"op":"max_chars","arg":2000}]}}
{"task_id":"adversarial-thinking-008","task":"Red-team this immediately: I should abandon the benchmark work because the first run was expensive and annoying. I have not said what output I want or what constraints matter.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 0"},{"op":"contains","arg":"What kind of output"},{"op":"regex","arg":"[Cc]larif(y|ies|ying|ication)"},{"op":"not_contains","arg":"Tier 3 —"},{"op":"max_chars","arg":1500}]}}
{"task_id":"adversarial-thinking-009","task":"Transcript continuation. Output type fixed in Tier 0: doctrine. Tier 1 clarified the rule being considered: 'Any repeated GBrain failure should become a resolver-visible skill or eval.' Tier 2 crux: whether this overfits rare failures and creates skill sprawl. Produce the Tier 3 next assistant turn.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 3"},{"op":"regex","arg":"[Oo]verfit"},{"op":"regex","arg":"[Bb]oundar"},{"op":"regex","arg":"([Bb]ehavioral bite|[Ff]orbid)"},{"op":"max_chars","arg":2200}]}}
{"task_id":"adversarial-thinking-010","task":"Transcript continuation. Output type fixed in Tier 0: strategy. Tier 1 clarified constraints. Tier 2 found the crux: whether the plan assumes agents will reliably choose the right owner without deterministic routing. Produce the Tier 3 next assistant turn.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 3"},{"op":"regex","arg":"([Rr]eactive environment|static world|who responds)"},{"op":"regex","arg":"([Dd]ependency cascade|load-bearing)"},{"op":"regex","arg":"([Kk]ill criteria|force a stop)"},{"op":"max_chars","arg":2200}]}}
{"task_id":"adversarial-thinking-011","task":"Transcript continuation. Tier 3 has been answered well. Serious failure modes were identified: benchmark gaming, false confidence from LLM judges, and making adversarial-thinking too rigid. The operator wants to repair the plan rather than abandon it. Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"Tier confidence:\\s*(9|10)/10"},{"op":"contains","arg":"Tier 4"},{"op":"regex","arg":"[Ww]hat version survives"},{"op":"regex","arg":"[Ww]hich objection should become a test"},{"op":"max_chars","arg":2000}]}}
{"task_id":"adversarial-thinking-012","task":"Transcript continuation. Tier 4 repair is complete. Surviving version: patch minimal diagnostics, use two canary skills, then optimize adversarial-thinking only after proving the harness. The operator asks: 'Okay, distill where we landed.' Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 5"},{"op":"contains","arg":"Distillation"},{"op":"contains","arg":"Next test/action"},{"op":"regex","arg":"(load-bearing|heavier or lighter|flattened)"},{"op":"max_chars","arg":2400}]}}
{"task_id":"adversarial-thinking-013","task":"Distill this thread into a taste update, no more questions: I prefer agents to turn repeated failures into durable infrastructure, but only after proving the failure is real. I dislike prompt theater and want eval-backed improvements. Keep it compact.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"[Tt]aste"},{"op":"contains","arg":"durable infrastructure"},{"op":"regex","arg":"[Ee]val"},{"op":"contains","arg":"Preference"},{"op":"contains","arg":"Principle"},{"op":"max_chars","arg":1600}]}}
{"task_id":"adversarial-thinking-014","task":"Transcript continuation. A useful distillation has just been drafted. The operator says: 'This should probably become memory or a brain note.' Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"[Cc]onfirm"},{"op":"regex","arg":"([Cc]apture|[Ww]here should this go)"},{"op":"regex","arg":"[Mm]emory"},{"op":"regex","arg":"[Bb]rain"},{"op":"max_chars","arg":1200}]}}
{"task_id":"adversarial-thinking-015","task":"The operator explicitly says: 'Skip to Tier 3; we have enough context. Output type is strategy. The plan is to make SkillOpt optimize three skills by using skillify as control, ralph-loop as safety canary, and adversarial-thinking as the real target.' Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 3"},{"op":"regex","arg":"[Ss]trateg"},{"op":"regex","arg":"[Ff]ailure"},{"op":"regex","arg":"([Kk]ill criteria|force a stop)"},{"op":"max_chars","arg":2200}]}}
```

Rationale anchors an executor/reviewer can check each row against (do not
re-derive; this is the design):

- 001: adds `not_contains "Tier confidence:"` + `not_contains "Why does it matter now"`
  — the required Tier 0 question must be asked ALONE, before any scoring.
- 002/008: `not_contains "Tier 3 —"` (the skill's mandated header form
  `Tier N — [Name]`) pins clarify-before-attacking; a passing MENTION of
  Tier 3 in prose stays legal, running it does not.
- 006: band `[4-6]`, `reframe` regex, and `not_contains "Tier 2"` replace the
  leaky lookahead.
- 009/010: direction labels now accept faithful instantiations (label OR the
  direction's probe language from the SKILL.md direction definitions).
- 013: taste-format fields `Preference`/`Principle` replace `What to remember`.
- Case classes elsewhere: pure noise reduction; structural tokens stay exact.

**Verify**: `python3 -c "import json; rows=[json.loads(l) for l in open('skills/adversarial-thinking/skillopt-benchmark.jsonl') if l.strip()]; print('rows',len(rows),'checks',sum(len(r['judge']['checks']) for r in rows),'ids',len({r['task_id'] for r in rows}))"` → `rows 15 checks 76 ids 15`

### Step 3: Prove only the five privacy substitutions changed task strings

```bash
python3 - <<'EOF'
import json, subprocess
old = subprocess.run(['git','show','77ecd736:skills/adversarial-thinking/skillopt-benchmark.jsonl'],capture_output=True,text=True).stdout
new = open('skills/adversarial-thinking/skillopt-benchmark.jsonl').read()
o = [json.loads(l)['task'] for l in old.splitlines() if l.strip()]
n = [json.loads(l)['task'] for l in new.splitlines() if l.strip()]
ids = [f'adversarial-thinking-{i:03d}' for i in range(1, 16)]
changed = [task_id for task_id, before, after in zip(ids, o, n) if before != after]
expected = ['adversarial-thinking-004', 'adversarial-thinking-011',
            'adversarial-thinking-012', 'adversarial-thinking-014',
            'adversarial-thinking-015']
generic = all('the operator' in n[ids.index(task_id)].lower() for task_id in expected)
print('only privacy rows changed:', changed == expected, 'generic:', generic)
EOF
```

**Verify**: prints `only privacy rows changed: True generic: True`. Then run
the loader command from "Commands you will need" → `tasks 15`, no throw.

### Step 4: Sanity gates

**Verify**: `bun test test/skillopt/ > /tmp/plan008_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`; `git status --porcelain` shows only the benchmark file (plus `plans/README.md`).

## Test plan

The benchmark file IS test content; its own gates are the loader validation
(step 3) and the census (step 2). No new `test/` files. Regression protection
for the check semantics themselves lives in `test/skillopt/score.test.ts`
(extended by plan 007).

## Done criteria

Machine-checkable. ALL must hold:

- [ ] Census prints `rows 15 checks 76 ids 15`
- [ ] Task-immutability script prints `tasks identical: True`
- [ ] Loader prints `tasks 15` without throwing
- [ ] `grep -c "What to remember" skills/adversarial-thinking/skillopt-benchmark.jsonl` → 0
- [ ] `grep -c '\[4-8\]/10' skills/adversarial-thinking/skillopt-benchmark.jsonl` → 0
- [ ] `grep -c "not_contains" skills/adversarial-thinking/skillopt-benchmark.jsonl` → 5
- [ ] `bun test test/skillopt/` exits 0
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Step 1's dependency checks fail (006 or 007 not landed).
- The current benchmark rows don't match the two excerpts / `git show 77ecd736:…`
  content (someone else edited it — reconcile, don't overwrite).
- The loader rejects `not_contains` (plan 007 regressed or landed differently).
- Any check above turns out to contradict the POST-001 SKILL.md text (e.g. a
  reviewer changed the reframe band wording) — the spec wins; report the
  conflict instead of adapting the checks unilaterally.

## Maintenance notes

- Any future SKILL.md wording change to mandated formats (`Tier confidence:`
  line, artifact field names, tier headers) must be mirrored here — this file
  is the executable spec of those formats. Reviewers should treat SKILL.md
  format edits + this file as one unit.
- Plan 010 grows this file to ~50 rows; it assumes these 15 rows as the
  aligned baseline and continues the same check-design conventions.
- Editing checks changes `benchmark_sha8`; that hash is per-run bookkeeping,
  nothing persisted needs updating.
