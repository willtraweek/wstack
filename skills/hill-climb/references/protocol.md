# Hill-climb scoring and prompt protocol

Load before pitching the Climb Spec or dispatching Round 1.

## 1. Intake pitch template

Present this compact spec and confirm before Round 1 (unless Will already
specified all fields and told you to start):

```markdown
### Climb Spec
- **Hill & scope:** <target surface>; out of scope: <exclusions>
- **Signal type:** programmatic | blind panel | hybrid
- **Oracle / rubric:**
  - *Hard gate / oracle:* <command + baseline ratchet / counter-metrics>
  - *Rubric categories (1–10, if panel/hybrid):*
    1. <Category 1> — <what separates a 6 from a 9>
    2. <Category 2> — ...
    3. <Category 3> — ...
  - *Reference / anchor (optional):* <baseline tag, competitor screenshots, or reference output>
- **Preserve (counter-metrics):** <e.g., maintain character/heart, tests green, no bloat>
- **Target bar (internal, hidden from judges):** <required floor> required / <aspirational target, default 9/10> stretch; no category < <floor>
- **Models (from `skills/conventions/models.toml`):**
  - *Judges:* <`council_roster` from `models.toml`, or requested swaps/subset/gating>
  - *Implementers:* <default: parent spawning subagents of its own type/model; option: `hill_climb.openai_implementer_option` from `models.toml` (e.g., fast/parallel workers), or another model Will picks>
- **Budget:** max <5> rounds (stop early on target met or 2-round plateau)
```

## 2. Blind judge prompt template

Dispatch every active judge in parallel, read-only, in a **fresh context
window** (`skills/conventions/delegation.md`).

**Anti-leakage rules (check before sending):**
- Never include any target score (`9/10`, "aiming for X", "almost there").
- Never ask for approval, sign-off or whether the change is "ready to ship".
- Never include other judges' scores, names or conclusions.
- Never tell a judge which round number is "final".

### Round 1 brief

```text
Read-only evaluation. Do not edit files, commit, push, comment on PRs or start subagents.
Subject: <what is being evaluated>
Repo / artifacts: <abs path> @ <exact commit SHA>
Visual / runtime evidence: <paths to screenshots, rendered HTML, simulator captures, or reference anchor>
Preservation constraints: <what must NOT be sacrificed, e.g., brand character, game heart, lean scope>

Evaluate the current state frankly on a 1–10 scale across these categories (10 = category-leading craft; 7 = solid with clear flaws; 5 = rough/incomplete):
1. <Category 1>: <criteria>
2. <Category 2>: <criteria>
3. <Category 3>: <criteria>
...

Inspect the actual code/artifacts/screenshots before scoring. Do not speculate without checking.
For code or UI climbs, flag low-value, redundant or over-engineered tests and abstractions, and do not deduct points for missing permanent tests on narrow fixes or UI polish when runtime or visual proof is provided.
Return:
1. Score table: each category (1–10) + Overall (1–10)
2. Top 5–8 findings ranked by impact: each with [category], exact file:line or screenshot/region, concrete defect, and highest-leverage fix
3. Preservation check: whether any constraint above is currently threatened
```

### Round 2+ brief

Keep the exact same rubric, anti-leakage rules and fresh context. Add only:
- Updated commit SHA (`<current SHA>`, baseline `<baseline SHA>`).
- Current screenshots/artifacts (and baseline-vs-current comparison or annotated
  diff images when visual changes are subtle).
- Optional short factual changelog of what changed since baseline (neutral,
  never framing it as "we fixed your feedback — please raise your score").

## 3. Programmatic oracle and ratchet checklist

Use when the hill is programmatic or has a programmatic layer:
1. **Audit the oracle first:** run it against a known-good and known-bad or
   mutated state (or contrasting workloads) so a miscalibrated check cannot
   steer the climb toward a bug.
2. **Fast feedback:** keep inner-loop checks fast (seconds to a few minutes);
   move slow checks to a secondary gate if they bottleneck iteration.
3. **Hard counter-metrics:** every speed, size or score gain is rejected if
   correctness, error counts or existing tests regress.
4. **Held-out set (for evals, prompts or skills):** split train and held-out
   cases; read only train failures when patching, and revert any train-only gain
   that regresses held-out cases.
5. **Committed ratchet:** record the improved baseline in the repo/check so
   future changes fail non-zero if the number slides back.

## 4. Gated panels (optional cost control)

When Will requests gated judging or a seat has tight usage limits:
1. Run 1–2 fast/high-signal seats from `council_roster` in
   `skills/conventions/models.toml` during early rough climbs until their scores
   clear a staging floor (for example, 7.5–8.0).
2. When expanding to the full configured roster, compute round-over-round
   deltas, keep-or-revert ratchet decisions and plateau checks over **common
   seats** present in both compared rounds so newly added seats cannot trigger a
   false rollback.
3. Always run the full configured roster on the final scoring round before
   calling target met.

## 5. Scoreboard format

Maintain both tables in the thread across rounds:

```markdown
### Hill-climb scoreboard (baseline `<tag>` @ `<sha>`)

| Judge | R1 | R2 | R3 | Delta |
| --- | --- | --- | --- | --- |
| GPT Astra | 6.5 | 7.8 | 8.9 | +2.4 |
| Claude Opus | 6.0 | 7.5 | 8.8 | +2.8 |
| Muse Wonder Full | 6.2 | 7.6 | 8.7 | +2.5 |
| Grok | 6.8 | 8.0 | 9.0 | +2.2 |
| Gemini Neon | 6.4 | 7.9 | 9.1 | +2.7 |
| **Mean** | **6.38** | **7.76** | **8.90** | **+2.52** |

| Category | R1 | R2 | R3 | Lowest seat (latest) |
| --- | --- | --- | --- | --- |
| <Category 1> | 6.0 | 7.6 | 8.9 | 8.5 (Muse) |
| <Category 2> | 5.4 | 7.2 | 8.4 | 8.0 (Opus) |
```

If a seat fails or is unavailable, write `unavailable` and report the gap; never
invent a score or drop the seat silently.

## 6. Plateau and local-maximum escape

If two consecutive rounds produce less than `+0.2` mean gain (or within oracle
noise), or scores oscillate as fixes trade one category against another:
1. Stop cosmetic iteration immediately.
2. Diagnose whether the ceiling is: (a) a real architectural/design basin
   (propose a clean restart from `<baseline-tag>` using lessons learned as a
   reference), (b) rubric ambiguity/saturation (propose adding a sharper anchor
   or competitor comparison), or (c) diminishing returns where the required floor
   is already good enough to ship.
