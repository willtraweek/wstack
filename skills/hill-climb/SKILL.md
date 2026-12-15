---
name: hill-climb
version: 0.1.1
description: Climb a chosen target through bounded iterate-and-score rounds against a programmatic oracle or a target-blind multi-model council, keeping gains and reverting regressions. Use for "hill climb", climbing to 9/10, or iterative council-scored polish.
triggers:
  - "hill climb"
  - "hill-climb"
  - "climb this hill"
  - "hill climb this"
  - "council to 9/10"
  - "climb to 9/10"
mutating: true
writes_pages: false
license: UNLICENSED
metadata:
  author: Will Traweek
  notes: "Owned. Distilled from Will's Nov 2026 blind-target council polish loops (Signal Corps, Creasefire, The Long Hearth, catalog-ops UI & backend) and GBrain concepts/hill-climbing."
---

# Hill climb

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Local search against a checkable signal: pick the hill and the models, pin the
baseline, then loop (score → triage → implement → ratchet) until a stopping rule
fires. Use `council` for a short PR/plan review (up to 3 rounds), `auto-council`
for an unattended decision panel, and `benchmark-checklist` to vet a standalone
performance claim.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md`, `skills/conventions/delegation.md`,
`skills/conventions/models.md` and `skills/conventions/models.toml`; load
`skills/conventions/hosts.md` when delegating. Read
[the scoring and prompt protocol](references/protocol.md) before pitching the
climb or starting Round 1.

## 1. Pick the hill and the models

Inspect the target first (code, UI, game, doc or artifact), then pitch a concise
**Climb Spec** and wait for Will's confirmation before starting Round 1. Skip
waiting only if Will already named the hill, signal/rubric, models and budget
and told you to go.

- **Hill and scope:** what is being climbed, what is out of scope, and what must
  be preserved (counter-metrics such as keeping the product's heart/character,
  green tests, lean diff, no scope creep).
- **Signal type (prefer programmatic whenever possible):**
  - *Programmatic oracle:* a fast numeric check + committed ratchet (non-zero on
    regression) + no-regression counter-metrics. Audit the oracle first so a
    broken check cannot steer toward a bug. Use a council only as occasional
    meta-review to pick which hill next, never as the inner-loop grader.
  - *Blind judge panel:* for subjective or creation hills (fun, UI/UX craft,
    visual character, deck/plan quality). Propose **3–6 concrete rubric
    categories** scored 1–10, plus an optional reference/competitor anchor so
    absolute scores cannot drift in isolation.
  - *Hybrid (default for UI and product climbs):* hard programmatic floor
    (build, tests, warnings, latency/size) plus a blind judge panel on the
    subjective rubric.
- **Target bar:** quantified end state with **required floor vs. aspirational
  stretch** (panel default: internal **9/10** mean with no category dragging far
  below floor).
- **Models (read current IDs from `skills/conventions/models.toml`):**
  - *Judges / scorers* (panel or hybrid): default to `council_roster` in
    `skills/conventions/models.toml` (resolved against the live host catalog).
    Let Will swap, subset or gate seats at intake (for example, an
    `approval_gated` model such as Claude Fable only when Will explicitly
    approves it for this climb, or gating expensive seats behind a faster judge
    until a floor clears).
  - *Climbers / implementers:* default to the parent spawning subagents of its
    **own type/model** (for example, native same-model workers on disjoint
    slices, or direct edits for small fixes). At intake, also explicitly offer
    the latest OpenAI implementer option from `skills/conventions/models.toml`
    (`hill_climb.openai_implementer_option`)—or any other model/effort Will
    chooses.
  - Follow `models.md` restrictions for external delegations; never silently
    substitute an unavailable model.
- **Budget:** default **5 rounds max** unless Will sets another cap.

## 2. Pin the baseline

Before changing anything:
- Separate unrelated dirty work, then commit or snapshot the intended in-scope
  baseline state **before** tagging. Create a lightweight local git tag
  (`hill-baseline/<slug>`) on that exact commit and initialize `best_sha` to it
  so full diffing, judge inputs and rollback always point to identical content.
- **Oracle / hybrid:** run the oracle and hard gate from that exact tagged
  commit to freeze baseline numbers and confirm the check actually fails on a
  bad state.
- **UI / visual hills:** capture baseline screenshots from that exact tagged
  commit across the relevant viewports or devices before editing.

## 3. Run the loop

Repeat for Round 1..N until a stopping rule fires:

1. **Hard gate first:** never spend a judge round on a broken build, failing
   tests or a regressed oracle. Repair or revert to `best_sha` first.
2. **Score independently:**
   - *Oracle hill:* run the oracle and counter-metrics (in a worker when heavy,
     per `policy.md`).
   - *Panel / hybrid hill:* dispatch active judges in parallel, read-only, each
     in a **fresh independent context** (`delegation.md`), pinned to the exact
     commit SHA and current artifacts/screenshots. Verify arrived judge findings
     against the code or rendered artifacts as results come in, but **do not
     edit files** until every active judge finishes the round.
   - **Target blindness (mandatory):** never tell any judge the target score
     (never mention `9/10`, "trying to reach X", or ask for approval), and never
     show a judge another seat's scores. Give only the rubric categories,
     current state/screenshots, preservation constraints and any reference or
     baseline-vs-current anchor.
3. **Update the scoreboard and apply keep-or-revert before stopping:**
   - Record every seat's overall and per-category scores, mean, weakest
     category, and delta from baseline and prior round. Never let an aggregate
     mean hide a lagging category or failed check. When a gated panel expands
     across rounds, compute round deltas, ratchet decisions and plateau checks
     over **common seats** present in both rounds; require the full configured
     panel before calling target met.
   - **Ratchet immediately after scoring (before any stop rule):** keep the
     candidate and advance `best_sha` only if hard checks pass, preservation
     constraints hold, and the signal improves beyond noise (or matches with
     meaningful simplification). If the latest round regressed the oracle,
     dropped the common-seat score or broke a preservation constraint, restore
     `best_sha` right away so even hitting the round cap or plateau never hands
     back a regression or an unverified trim (if rounds remain, any trimmed
     retry becomes the next candidate round and must pass hard checks and
     re-scoring before acceptance).
   - Stop when:
     - **Target met:** internal bar reached across the full configured panel
       (or oracle target met), no lagging category, hard checks and preservation
       constraints green.
     - **Round cap reached:** report the trajectory, `best_sha` and remaining
       gaps; reaching the cap is neither failure nor approval. Offer to extend,
       reframe or ship.
     - **Plateau / noise floor:** two consecutive rounds fail to move the
       common-seat or oracle signal past noise or return only nits. Stop
       cosmetic churn; offer to hand off `best_sha` or **restart from baseline**
       if stuck in a local maximum.
     - **Context checkpoint:** follow `policy.md` (`.context/STATUS.md` and
       `.context/DECISIONS.md`) if a long climb nears ~60 turns.
4. **Lead triage ("judge of the judges"):**
   - You own product judgment and may override judges. Verify high-impact claims
     against real code or rendered UI before acting.
   - Reject scope creep, busywork or edits that erode preservation constraints
     ("character", "heart", lean tests); log every override and why. Never add
     tests, wrappers or speculative helpers solely to chase nits or nudge a
     score once real gaps are addressed; if a climb's diff starts growing
     disproportionately relative to the signal gain, stop and check with Will
     (or trim/restart from baseline).
   - Pick a focused, high-leverage batch of changes aimed at the weakest
     categories and convergent defects.
5. **Climb and verify:**
   - Apply the batch directly (small edits) or dispatch the chosen implementer
     model(s) on disjoint slices/files.
   - Re-run the hard gate and oracle, then commit the candidate round cleanly
     (re-scoring in the next round applies the keep-or-revert ratchet against
     `best_sha`).
   - For **UI / visual hills**, capture after-screenshots from the committed
     candidate every round and produce annotated before/after callouts
     (arrows/boxes showing what changed and why) when visual changes are subtle
     or requested.

## 4. Handoff

Return:
- **Scoreboard:** seat × round and category × round tables (plus oracle readings
  when programmatic/hybrid). In T3 Code, render a trajectory chart with
  `html_preview` then `html_render` when 3+ rounds or multi-category curves make
  the progress clearer.
- **What moved the hill:** round-by-round summary of kept changes, reverted
  attempts and before/after visual links (for UI hills).
- **Overrides, gaps and rollback:** judge findings you overruled and why, any
  category still under bar, unavailable seats or unverified surfaces, and the
  baseline tag/SHA (`git diff <baseline-tag>..HEAD`).
- **Authority boundary:** climbing does not authorize `git push`, PR creation or
  merge. Hand off to `ship`, `full-stop` or `full-send` only when Will asks.
