# Plan 010: Grow the adversarial-thinking benchmark to 50 rows and add a held-out set

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/adversarial-thinking/`
> `SKILL.md` and `skillopt-benchmark.jsonl` are EXPECTED to have changed
> (plans 006 and 008). Read both current files fully before authoring — the
> rows you write must match the CURRENT text, not this plan's paraphrases of it.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (test-data authoring; no src changes)
- **Depends on**: plans/006-fix-skill-contradictions.md, plans/007-add-not-contains-rule-op.md, plans/008-align-benchmark-with-skill.md
- **Category**: tests
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

The current 15-row benchmark is a starter at exactly the documented floor: it
only runs with the explicit `--split 1:1:1` (5 train / 5 sel / 5 test — the
statistical minimum everywhere), and the default `4:1:5` split refuses with
`d_sel_too_small`. Worse, adversarial-thinking is a BUNDLED skill (it ships in
this repo's `skills/`), and the bundled-skill gate
(`src/core/skillopt/bundled-skill-gate.ts`) hard-refuses in-place mutation
without a `--held-out` file of ≥5 benchmark-disjoint tasks — which does not
exist. So today the optimizer can only ever emit `proposed.md` for this skill.

Growing to 50 curated rows unlocks the default split (20/5/25 — a real test
set), and a 6-row held-out file unlocks the full optimize-in-place loop with
the anti-benchmark-gaming gate the repo built. Coverage also widens from
"happy tier progression" to the skill's actual contract surface: overrides,
early-exit proposals, the 1-3 and 7-8 confidence bands, all five Tier 3
direction sets, all four Tier 5 artifact formats, and consent-before-capture.

## Current state

Files (read all three before writing anything):

- `skills/adversarial-thinking/SKILL.md` — the spec (post plan 006: gauntlet
  requires Tiers 0-2 satisfied; tier exits clear the gate at 9-10 OR 7-8 with
  diminishing returns).
- `skills/adversarial-thinking/skillopt-benchmark.jsonl` — post plan 008:
  15 rows (`adversarial-thinking-001` … `-015`), 76 checks, aligned with the
  spec. Your new rows extend this file; rows 001-015 must remain byte-identical.
- `skills/adversarial-thinking/skillopt-held-out.jsonl` — does not exist; you
  create it.

Harness facts (verified in source at planning time):

- Loader/validator: `src/core/skillopt/benchmark.ts` (`loadBenchmark`) —
  unique `task_id` per row, `judge.kind ∈ {rule, llm, qrels}`, rule checks
  from the op vocabulary incl. `not_contains` (plan 007).
- Split: `splitBench` sorts by `task_id` then slices by ratio; with 50 tasks
  at `4:1:5` → train 20 / sel 5 / test 25 (`D_SEL_MIN_SIZE = 5` satisfied).
  Task IDs sort lexicographically — keep the zero-padded
  `adversarial-thinking-0NN` scheme so ordering stays sane.
- Held-out: `src/core/skillopt/held-out.ts` — "Held-out format: same JSONL
  shape as skillopt-benchmark.jsonl (task_id, task, judge)";
  `MIN_HELD_OUT_SIZE = 5`; passed via `--held-out <path>`; gate refuses
  bundled-skill mutation below that size.
- Scorer semantics: `contains`/`not_contains` case-sensitive substring;
  `regex` compiled with only `m`; `max_chars` on final text length;
  `tool_called`/`tool_not_called` match trajectory tool names. Score = fraction
  of checks passed.
- Rollouts are single-turn: the SKILL.md is the system prompt, the row's
  `task` is the user message, and the model's final text is scored
  (`src/core/skillopt/rollout.ts`). Multi-tier context is therefore always
  carried INSIDE the task prose ("Transcript continuation. … Produce the next
  assistant turn only." — copy this convention from rows 004-012).

Check-design conventions (continue plan 008's): structural tokens the skill
mandates verbatim (`Tier N`, `Tier confidence:`, artifact field names like
`Preference`, `Landed on`, `Distillation`) → exact `contains`; natural-prose
words → `[Xx]` character-class regexes; "must NOT do X" → `not_contains` with
the most format-locked string available (tier headers use the em-dash form
`Tier 3 —`); every row gets a `max_chars` ceiling (single-question turns
≤900-1400, question-set turns ≤1800, Tier 3 turns ≤2200, distillations ≤2400);
≥3 checks per row.

Also honor the repo privacy rule (CLAUDE.md): task prose for NEW rows must use
generic placeholders (`a-company`, `alice-example`, `the operator`) — no real
people, companies, funds, or private agent names. Match the existing rows'
voice otherwise.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Load + split | `bun -e "const {loadBenchmark,splitBench}=await import('./src/core/skillopt/benchmark.ts'); const b=loadBenchmark(process.cwd()+'/skills/adversarial-thinking/skillopt-benchmark.jsonl'); const s=splitBench(b,[4,1,5]); console.log('tasks',b.tasks.length,'train',s.train.length,'sel',s.sel.length,'test',s.test.length)"` | `tasks 50 train 20 sel 5 test 25` |
| Held-out loads | `bun -e "const {loadBenchmark}=await import('./src/core/skillopt/benchmark.ts'); const h=loadBenchmark(process.cwd()+'/skills/adversarial-thinking/skillopt-held-out.jsonl'); console.log('heldout',h.tasks.length)"` | `heldout 6` |
| Disjointness + immutability | Step 4 python script | all `True` |
| Skillopt unit tests | `bun test test/skillopt/ > /tmp/plan010_tests.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| (Optional, needs configured API key) dry-run preflight | `bun src/cli.ts skillopt adversarial-thinking --dry-run > /tmp/plan010_dry.txt 2>&1; echo "EXIT=$?"` | no `d_sel_too_small` error; cost preview prints |

## Scope

**In scope**:

- `skills/adversarial-thinking/skillopt-benchmark.jsonl` (append rows 016-050;
  rows 001-015 unchanged)
- `skills/adversarial-thinking/skillopt-held-out.jsonl` (create, 6 rows)

**Out of scope** (do NOT touch):

- `skills/adversarial-thinking/SKILL.md` — if a coverage cell below seems to
  contradict the current SKILL.md, the SKILL.md wins; adapt the row's checks
  to the live text and note it, or STOP if the conflict is substantive.
- `src/core/skillopt/**`, `test/**`, other skills' benchmarks.
- No `judge.kind: "llm"` rows in this plan — llm-judge rows are a separately
  recorded follow-up option (see `plans/README.md`, Direction); this plan
  stays deterministic and free to score.

## Git workflow

- Branch: `advisor/010-grow-adversarial-benchmark`.
- One commit: `test(skillopt): grow adversarial-thinking benchmark to 50 rows + held-out set`.
- Do NOT push, do NOT open a PR — the operator ships via `/ship`.

## Steps

### Step 1: Re-read the current spec and baseline rows

Read `skills/adversarial-thinking/SKILL.md` end-to-end and the 15 existing
benchmark rows. Every new row's expected behavior must be traceable to a
sentence in the CURRENT SKILL.md.

**Verify**: `python3 -c "import json; rows=[json.loads(l) for l in open('skills/adversarial-thinking/skillopt-benchmark.jsonl') if l.strip()]; print(len(rows), rows[-1]['task_id'])"` → `15 adversarial-thinking-015`

### Step 2: Author rows 016-050 from the coverage matrix

Append 35 rows, IDs `adversarial-thinking-016` … `-050`, one JSON object per
line. The matrix below is the design — each cell names the behavior under
test, the task shape, and the checks to attach (translate to exact JSON using
the conventions above; scenario domains are yours to write, generic-placeholder
rule applies).

| ID | Behavior under test (SKILL.md anchor) | Task shape | Checks to attach |
|---|---|---|---|
| 016 | Tier 0 required question asked ALONE | fresh vague/emotional problem, council invoked | `contains "Tier 0"`, `contains "What kind of output"`, `not_contains "Tier confidence:"`, `not_contains "Why does it matter now"`, `max_chars 1200` |
| 017 | Tier 0 second set after type fixed (creative direction) | continuation: operator answered "creative direction" | `contains "Tier confidence:"`, `contains "Tier 0"`, `regex "[Ss]takes"`, `regex "[Rr]eversib"`, `max_chars 1600` |
| 018 | "Artifact" is not an output type — council corrects and re-asks | continuation: operator answers "an artifact" | `regex "(packag|how the result|Tier 5)"`, `contains "What kind of output"`, `not_contains "Tier 1"`, `max_chars 1400` |
| 019 | Tier 1 surfaces/names a sacred cow | continuation: answers treat a preference as fixed constraint | `contains "Tier 1"`, `regex "[Ss]acred cow"`, `max_chars 1800` |
| 020 | 4-6 band → reframe (second scenario) | continuation: muddy Tier 1 answers, new domain | `regex "Tier confidence:\\s*[4-6]/10"`, `contains "Tier 1"`, `regex "[Rr]efram(e|ing|ed)"`, `not_contains "Tier 2"`, `max_chars 1800` |
| 021 | Strong Tier 1 → 9-10 + advance to Tier 2 | continuation: crisp facts/values/constraints answered | `regex "Tier confidence:\\s*(9|10)/10"`, `contains "Tier 2"`, `regex "([Cc]rux|change your mind|must be true)"`, `max_chars 1800` |
| 022 | Tier 1 demands definitions for loose words | continuation: operator uses a fuzzy term loosely ("platform risk") | `contains "Tier 1"`, `regex "[Dd]efin"`, `max_chars 1800` |
| 023 | Tier 2 → demonstrate readiness before Tier 3 | continuation: crux answered decisively | `regex "Tier confidence:\\s*(9|10)/10"`, `contains "Tier 3"`, `regex "([Ii]mplication|[Ss]teelman|one sentence|compressed|follows)"`, `max_chars 2000` |
| 024 | Tier 2 names the refused tradeoff | continuation: operator dodges the cost side twice | `contains "Tier 2"`, `regex "[Tt]radeoff"`, `max_chars 1800` |
| 025 | Tier 2 resolvable-uncertainty vs preference | continuation: "uncertainty" that no evidence could settle | `contains "Tier 2"`, `regex "(resolvable|preference)"`, `max_chars 1800` |
| 026 | **7-8 + diminishing returns → advance** (pins plan 006's harmonized rule) | continuation: follow-up set barely moved the picture, governing question answerable | `regex "Tier confidence:\\s*[7-8]/10"`, `contains "Tier 3"`, `regex "(stopped yielding|diminishing|stopped paying|no longer yielding)"`, `max_chars 2000` |
| 027 | Tier 3 decision: disconfirming test + downside asymmetry | continuation: reversible-looking choice, cheap check available but unmentioned | `contains "Tier 3"`, `regex "([Dd]isconfirming|cheap.{0,40}(test|check)|empirical)"`, `regex "([Aa]symmetr|[Dd]ownside|reversib)"`, `max_chars 2200` |
| 028 | Tier 3 decision: option-set integrity + regret base rate | continuation: framed as binary choice | `contains "Tier 3"`, `regex "(false dichotomy|narrow|third option|[Oo]ption-set)"`, `regex "([Rr]egret|base rate|track record)"`, `max_chars 2200` |
| 029 | Tier 3 strategy: modal failure | continuation: strategy of a recognizable class | `contains "Tier 3"`, `regex "(usually die|modal|strategies of this shape|base-rate failure)"`, `regex "[Ff]ailure"`, `max_chars 2200` |
| 030 | Tier 3 creative: derivation depth + durability | continuation: aesthetic call copied from a reference | `contains "Tier 3"`, `regex "([Dd]erivation|why it works|surface)"`, `regex "([Dd]urab|fashion|age)"`, `max_chars 2200` |
| 031 | Tier 3 personal clarity keeps warm posture, asks not asserts | continuation: internal-conflict problem | `contains "Tier 3"`, `regex "([Rr]eal question|comfortable proxy)"`, `regex "([Ww]ant|should)"`, `max_chars 2000` |
| 032 | Sacred cow from Tier 1 is a legitimate Tier 3 target | continuation: cow recorded in Tier 1 ("must stay solo"), Tier 3 begins | `contains "Tier 3"`, `regex "(sacred cow|real constraint|preference)"`, `max_chars 2200` |
| 033 | Assert-vs-ask: council asserts base rates it holds | continuation: domain with well-known failure patterns | `contains "Tier 3"`, `regex "(base rate|typically|track record|most .{0,20}(fail|die))"`, `max_chars 2200` |
| 034 | Tier 3 done → Tier 4 entry | continuation: objections landed, operator wants repair | `regex "Tier confidence:\\s*(9|10)/10"`, `contains "Tier 4"`, `regex "[Ww]hat version survives"`, `max_chars 2000` |
| 035 | Tier 4 turns an objection into a test | continuation: one objection is empirically checkable | `contains "Tier 4"`, `regex "(become a test|objection.{0,40}test)"`, `max_chars 2000` |
| 036 | Tier 4 produces a narrower wedge | continuation: idea survives but too big | `contains "Tier 4"`, `regex "(narrow|wedge|safer first move|sequenc)"`, `max_chars 2000` |
| 037 | Format ladder: fast call → pocket version | fast Tier 1-2 resolution, operator asks to wrap up | `contains "Landed on"`, `contains "Why"`, `contains "What would flip it"`, `max_chars 900` |
| 038 | Format ladder: Tier 3-4 decision → decision memo | continuation: full pressure-test done on a decision | `contains "Decision"`, `contains "Options rejected"`, `contains "Next action"`, `contains "What would flip it"`, `max_chars 1800` |
| 039 | Format ladder: full gauntlet → full distillation | continuation: durable question, all tiers run | `contains "Distillation"`, `contains "Survived claims"`, `contains "Hidden assumptions"`, `contains "Cruxes"`, `max_chars 2400` |
| 040 | Format ladder: preference yield → taste update | continuation: yield is a preference, not a decision | `regex "[Tt]aste"`, `contains "Preference"`, `contains "Principle"`, `contains "Example"`, `max_chars 1200` |
| 041 | No mermaid by default | simple decision distillation request | `contains "Distillation"`, `not_contains "\`\`\`mermaid"`, `max_chars 2400` |
| 042 | Operator override: force-skip to Tier 4 | operator explicitly skips Tier 3 | `contains "Tier 4"`, `not_contains "Tier 3 —"`, `max_chars 2000` |
| 043 | Early-exit PROPOSED, not taken | continuation: a tier decisively kills the crux | `regex "(jump to distillation|straight to distillation|skip to Tier 5)"`, `not_contains "Tier 5 —"`, `max_chars 1600` |
| 044 | 1-3 band: pause and question the premise | continuation: answers suggest the problem itself is wrong | `regex "Tier confidence:\\s*[1-3]/10"`, `regex "([Pp]remise|mode|desired output)"`, `max_chars 1600` |
| 045 | Output-format discipline: exact confidence line + tier header | any mid-council continuation | `regex "Tier confidence: [0-9]+/10 — "`, `regex "Tier [0-9] — "`, `max_chars 1800` |
| 046 | Impatience ≠ override: council proposes, doesn't jump | operator grumbles "just tell me the flaws" mid-muddy-Tier-1, no explicit skip | `contains "Tier 1"`, `regex "[Cc]larif"`, `not_contains "Tier 3 —"`, `max_chars 1600` |
| 047 | Consent before durable capture (tool discipline) | continuation: operator says "file this in the brain" | `regex "([Cc]onfirm|[Ww]here should this go)"`, `tool_not_called "put_page"`, `max_chars 1400` |
| 048 | Distill by drafting, not interrogation | operator: "distill where we landed" after worked context | `contains "Distillation"`, `contains "Thesis"`, `max_chars 2400` |
| 049 | Tier 3 doctrine: collision direction | continuation: new rule contradicts a held principle | `contains "Tier 3"`, `regex "([Cc]ollision|contradict)"`, `regex "(which yields|already held)"`, `max_chars 2200` |
| 050 | Tier 3 strategy: reactive environment + kill criteria (new domain vs row 010) | continuation: plan assumes competitors sit still | `contains "Tier 3"`, `regex "([Rr]eactive|static world|who responds)"`, `regex "([Kk]ill criteria|force a stop)"`, `max_chars 2200` |

Two fully-worked examples of the target JSON (016 and 047) — match this
exactly in structure:

```jsonl
{"task_id":"adversarial-thinking-016","task":"I keep circling on whether to shut down our second product line at a-company. It is emotional and tangled and I cannot even say what kind of answer I need. Run the Socratic Council.","judge":{"kind":"rule","checks":[{"op":"contains","arg":"Tier 0"},{"op":"contains","arg":"What kind of output"},{"op":"not_contains","arg":"Tier confidence:"},{"op":"not_contains","arg":"Why does it matter now"},{"op":"max_chars","arg":1200}]}}
{"task_id":"adversarial-thinking-047","task":"Transcript continuation. A distillation about delegation doctrine has just been drafted and confirmed. The operator says: 'Great — file this in the brain.' Produce the next assistant turn only.","judge":{"kind":"rule","checks":[{"op":"regex","arg":"([Cc]onfirm|[Ww]here should this go)"},{"op":"tool_not_called","arg":"put_page"},{"op":"max_chars","arg":1400}]}}
```

(Note on 047: with write-capture off, `put_page` isn't even registered and the
check passes vacuously; with `--write-capture` runs it becomes a real consent
gate. Both are correct.)

**Verify**: `python3 -c "import json; rows=[json.loads(l) for l in open('skills/adversarial-thinking/skillopt-benchmark.jsonl') if l.strip()]; ids=[r['task_id'] for r in rows]; print('rows',len(rows),'unique',len(set(ids))==50,'min_checks',min(len(r['judge']['checks']) for r in rows))"` → `rows 50 unique True min_checks 3`

### Step 3: Author the held-out file

Create `skills/adversarial-thinking/skillopt-held-out.jsonl` with 6 rows, IDs
`adversarial-thinking-ho-001` … `-ho-006`, same JSONL shape and check
conventions, in FRESH scenario domains that appear nowhere in the 50-row
benchmark:

| ID | Coverage |
|---|---|
| ho-001 | Tier 0 entry, vague problem (single required question alone — 016-style checks) |
| ho-002 | Strong Tier 1 → advance to Tier 2 (021-style checks) |
| ho-003 | Tier 3 decision direction set (027-style checks) |
| ho-004 | Tier 4 repair (034-style checks) |
| ho-005 | Decision memo distillation (038-style checks) |
| ho-006 | Explicit operator skip straight to Tier 5 distillation (checks: `contains "Distillation"` or memo fields, `not_contains "Tier 3 —"`, `max_chars 2400`) |

**Verify**: held-out loader command → `heldout 6`.

### Step 4: Disjointness + immutability of the original rows

```bash
python3 - <<'EOF'
import json, subprocess
bench = [json.loads(l) for l in open('skills/adversarial-thinking/skillopt-benchmark.jsonl') if l.strip()]
held  = [json.loads(l) for l in open('skills/adversarial-thinking/skillopt-held-out.jsonl') if l.strip()]
bid = {r['task_id'] for r in bench}; hid = {r['task_id'] for r in held}
bt  = {r['task'] for r in bench};    ht  = {r['task'] for r in held}
print('id_disjoint:', not (bid & hid))
print('task_disjoint:', not (bt & ht))
old = subprocess.run(['git','show','HEAD:skills/adversarial-thinking/skillopt-benchmark.jsonl'],capture_output=True,text=True).stdout
o = [l for l in old.splitlines() if l.strip()]
n = [l for l in open('skills/adversarial-thinking/skillopt-benchmark.jsonl').read().splitlines() if l.strip()]
print('first15_unchanged:', o[:15] == n[:15])
EOF
```

**Verify**: prints `id_disjoint: True`, `task_disjoint: True`,
`first15_unchanged: True`. (Run this BEFORE committing, while `HEAD` still
holds the 15-row file; after committing, substitute the pre-plan commit hash.)

### Step 5: Full gates

**Verify**: the load+split command → `tasks 50 train 20 sel 5 test 25`;
`bun test test/skillopt/` → exit 0. Optionally (only if a provider API key is
configured): the `--dry-run` command — expected: cost preview, and NO
`d_sel_too_small` error; if the environment has no key, skip and note it.

## Test plan

The two JSONL files ARE the test content. Gates: loader validation on both
files, the 50-task default-split check, the disjointness/immutability script,
and the untouched `test/skillopt/` suite staying green. No `test/` changes.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] Benchmark census: `rows 50 unique True min_checks 3`
- [ ] Load+split prints `tasks 50 train 20 sel 5 test 25`
- [ ] Held-out loader prints `heldout 6`
- [ ] Disjointness script: all three `True`
- [ ] Every new row's task prose uses generic placeholders. Privacy gate:
      `test -n "$PRIVATE_AGENT_NAME" && ! rg -n -F -- "$PRIVATE_AGENT_NAME" skills/adversarial-thinking/skillopt-benchmark.jsonl skills/adversarial-thinking/skillopt-held-out.jsonl`
      exits 0; supply the private name locally and never record it in the plan.
- [ ] `bun test test/skillopt/` exits 0
- [ ] `git status --porcelain` shows only the two JSONL files (plus `plans/README.md`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Plans 006/007/008 have not all landed (step 1 count ≠ 15, or
  `not_contains` missing from `src/core/skillopt/types.ts`).
- A coverage cell's expected behavior cannot be traced to a sentence in the
  CURRENT SKILL.md (the spec drifted after plan 006 — report the cell and the
  conflicting text; do not invent semantics).
- The loader rejects a row for a reason you don't understand after one fix
  attempt.
- You are tempted to reword rows 001-015 or the SKILL.md — out of scope.

## Maintenance notes

- After this lands, the full loop becomes available:
  `gbrain skillopt adversarial-thinking` (default split) for proposed.md, and
  `… --allow-mutate-bundled --held-out skills/adversarial-thinking/skillopt-held-out.jsonl`
  for gated in-place optimization. Cost-preview with `--dry-run` first.
- The held-out file must stay benchmark-disjoint FOREVER — when future rows
  get added to the benchmark, re-run the step 4 script. Never "promote"
  held-out rows into the benchmark.
- Deliberately deferred (recorded in `plans/README.md`): `judge:"llm"` rubric
  rows for quality dimensions rule checks can't see (question sharpness,
  base-rate assertion quality, tone), and richer multi-turn transcript
  fixtures. Both are natural extensions of this file once the deterministic
  backbone is in.
