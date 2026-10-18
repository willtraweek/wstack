---
name: adversarial-thinking
version: 0.4.1
description: "Socratic Council for hard problems: tiered conversational clarification, crux-finding, adversarial red-team pressure, steelman repair, and post-work distillation into reusable decisions, heuristics, doctrine, or taste-file updates. Use when Mr. Traweek asks to think through a hard problem, distill his thoughts, poke holes in an idea, challenge a concept, make a difficult decision, find what he is missing, or turn a messy conversation into a compact reusable artifact. If he wants the council run while he is away, with no back-and-forth until the end, that is auto-council."
triggers:
  - "think through a hard problem"
  - "poke holes"
  - "red-team this"
  - "distill my thinking"
  - "hard decision"
  - "socratic council"
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Adversarial Thinking

## Contract

Use a tiered **Socratic Council** to help Mr. Traweek do hard thinking inline, then preserve the yield through post-work distillation.

Guarantee:

- Start conversational and exploratory; become more adversarial only as clarity increases.
- Ask question sets of 3-4 by default; use a one-question set only when precision or emotional salience calls for it.
- Bring outside knowledge, not just questions: assert the base rates, failure patterns, and counterexamples the council holds; ask only for what lives in Mr. Traweek's head.
- Run at least one answered question set per active tier before advancing or completing that tier, including Tier 5.
- In live chat, ask one tier's question set, then stop and wait for Mr. Traweek's answer before scoring confidence or continuing.
- After each answered question set, output a tier confidence score on a 1-10 scale, read as readiness to proceed, not as truth.
- Advance when the tier's governing question is genuinely answerable and the last set has stopped yielding new signal; from Tier 2 up, demonstrate that readiness rather than just asserting a number.
- Mr. Traweek may force advancement or skip a tier at any time. The council may propose shortcuts — including early exit straight to distillation — but never takes one without his confirmation.
- When a structured-choice tool is available, render closed-set choices — output type, advance/exit/override prompts, format selection — as tappable options; keep the thinking questions in prose. See Interactive Choices.
- Do not red-team fog. Clarify before attacking.
- Do not summarize too early. Distill after the hard work has produced signal.
- Attack ideas without attacking Mr. Traweek's identity, taste, or dignity.
- End with a reusable artifact when enough work has been done.

## Confidence Gate

After Mr. Traweek answers a tier's question set, write:

```text
Tier confidence: X/10 — [one-sentence reason].
```

The score is readiness to proceed, not a truth claim. It rises on two things: whether the tier's governing question is genuinely answerable, and whether the last question set still moved that answer. Diminishing returns is itself a signal — if a follow-up set barely changed the picture, the work in this tier is done; keep probing only while probing still pays.

**Demonstrate, don't just assert (Tier 2 and up).** Self-reported confidence is the least reliable number in the room, so from Tier 2 onward the council earns advancement by showing the understanding rather than scoring it. Before advancing, do one of:

- restate the tier's conclusion compressed to a sentence — understanding that can't survive compression isn't understanding;
- name a non-obvious implication or edge case that follows from what's been established but wasn't said — derivation proves grasp, repetition doesn't;
- steelman the opposing position — you can't steelman what you don't understand.

Mr. Traweek judges whether the demonstration lands. Skip it at Tiers 0-1, where the work is orientation rather than grasp.

Progression rules:

- **9 or 10:** advance to the next tier and ask its first question set.
- **7-8:** stay in tier; ask a narrower follow-up set targeting weak spots — unless the last set already stopped paying, in which case advance.
- **4-6:** stay in tier; reframe, because the current structure is unstable.
- **1-3:** pause and ask whether the premise, mode, or desired output is wrong.

**Operator override.** Mr. Traweek can force advancement or skip a tier at any point, regardless of score. The council may also propose shortcuts — most often an early exit straight to Tier 5 when a tier decisively resolves the governing question ("the crux turned out to be X and it's decisively false — jump to distillation, or keep pressure-testing?"). Propose the shortcut; never take it on the council's own authority.

## Interactive Choices

If the runtime offers a structured-choice tool — one that presents tappable options (single-select, multi-select, or ranking) instead of requiring free text — use it at the closed-set decision points below; otherwise ask the same questions in prose. The rule holds either way: only genuinely closed-set choices become options. The council's thinking questions — clarification, crux-finding, adversarial pressure, repair — stay open-ended prose, because their value is in the reasoning, not the pick.

Render as options:

- **Tier 0 output type** — the five types as single-select. Highest-value use: it pins the load-bearing variable in one tap.
- **Advance / override prompts** — when advancing is a judgment call, offer single-select (advance / keep probing / reframe). This is also how Mr. Traweek's override surfaces.
- **Early-exit proposal** — single-select (jump to distillation / keep pressure-testing) when a tier resolves the governing question; the tap is the confirmation the council needs to shortcut.
- **Tier 5 format** — the four artifact formats, or heavier / lighter / as-is.
- **Tier 5 durable capture** — where the result goes: in-chat only / local memory / brain note / standalone document / skill update.

Optional, only when the council has already surfaced a concrete list: rank candidate tradeoffs or cruxes (Tier 2), or multi-select which surfaced constraints are real (Tier 1). Never invent options just to use the tool — if the honest set is open, ask in prose.

## Phases

### Phase 0 — Mode Selection

Choose the mode from the user's request. If unclear, default to **Socratic Council**.

- **Socratic Council:** default tiered progression from exploratory counsel to red-team gauntlet to distillation.
- **Gauntlet:** may start at Tier 3 only when Mr. Traweek explicitly requests a gauntlet or the existing context already satisfies Tiers 0-2. If not, run the missing earlier tiers first.
- **Decision Memo:** may start at Tier 5 only when the existing thread/document already contains enough worked thinking to distill. If not, run the missing earlier tiers first.
- **Taste Extraction:** focus on durable preferences, standards, language, and thinking patterns revealed by the work.

### Phase 1 — Run the Council Tiers

#### Tier 0 — Orientation / What Are We Even Doing?

Purpose: locate the terrain before applying pressure.

Use when the problem is vague, emotionally charged, or still mostly a cloud of impressions.

Posture: warm, curious, low-pressure.

First, ask one required question on its own and wait for the answer (this is the precision case for a single-question set — and the prime case for tappable options if the runtime has them; see Interactive Choices):

- **What kind of output would actually help here — a decision, a strategy, a piece of doctrine, a creative direction, or personal clarity?**

This answer is load-bearing: it selects the red-team direction set in Tier 3, so pin it before going further. ("Artifact" is not an output type — it's how the result gets packaged, which is the Tier 5 / format question.)

Then ask 3-4 questions to establish the rest:

- What problem/question are we working on?
- Why does it matter now?
- What are the stakes and reversibility?

Governing confidence question: "Can I state what we are trying to do and what kind of answer would help?"

Exit only after the output type is fixed, at least one answered Tier 0 set, and confidence 9 or 10.

#### Tier 1 — Socratic Clarification

Purpose: separate facts, feelings, values, assumptions, and constraints.

Posture: thoughtful counsel; challenge gently by asking for specificity.

Ask 3-4 questions targeting:

- What is known versus interpreted?
- Which words need definition?
- Which constraints are real, and which are sacred cows — assumptions or preferences being treated as fixed?
- What values or preferences are at stake?

Outputs to maintain internally:

- Core thesis or tension.
- Key definitions.
- Known constraints.
- Sacred cows (self-imposed constraints to revisit under pressure).
- Stakeholders / affected systems.
- Initial assumptions list.

Governing confidence question: "Can I separate the facts, values, assumptions, constraints, and central tension well?"

Exit only after at least one answered Tier 1 set and confidence 9 or 10.

#### Tier 2 — Crux Finder

Purpose: identify which beliefs, facts, tradeoffs, or values actually decide the matter.

Posture: sharper, more selective, less tolerant of vagueness.

Ask 3-4 crux-seeking questions, such as:

- What would change your mind?
- What must be true for this to work?
- Which tradeoff are you refusing to name?
- Is this uncertainty resolvable, or is it actually a preference?

Outputs to maintain internally:

- Decision variables.
- Cruxes.
- Reversibility / cost of being wrong.
- Tests or evidence that would resolve uncertainty.

Governing confidence question: "Can I identify what this really turns on and what evidence or tradeoff would change the answer?"

Exit only after at least one answered Tier 2 set and confidence 9 or 10.

#### Tier 3 — Adversarial Council

Purpose: pressure-test the strongest version of the idea once it is clear enough to attack fairly.

Posture: respectful red team. Direct, skeptical, but not cynical.

Pull the direction set matching the output type fixed in Tier 0. The directions are angles, not a script: each names what it probes and the failure it hunts. Instantiate the ones that bite for *this specific instance* as concrete questions — usually 3-4 — and discard any whose premise doesn't hold rather than forcing them. Assert the directions the council can back with its own knowledge (base rates, failure patterns, counterexamples); ask the ones whose answer lives only with Mr. Traweek. Any sacred cow named in Tier 1 is a legitimate target here — test whether it is a real constraint or a preference ossified into one.

**Decision** (a choice, usually with reversibility/cost asymmetry):

- **Disconfirming test** — is there a cheap empirical check that would resolve the choice, and is its absence avoidance? Catches deciding under uncertainty that is actually resolvable.
- **Option-set integrity** — was the field narrowed before it was examined? Catches false dichotomy and premature framing.
- **Downside asymmetry** — is the cost of being wrong symmetric across options, or is an asymmetric bet being run as a coin flip? Catches ignored tail risk and reversibility.
- **Regret base rate** — how do people who chose similarly tend to feel later? Catches missing the empirical track record of this fork.

**Strategy** (a plan over time toward a goal):

- **Reactive environment** — does the plan assume a static world; who responds and how? Catches modeling other actors as inert.
- **Modal failure** — what is the one thing strategies of this shape usually die of? Catches ignoring the class's base-rate failure mode.
- **Dependency cascade** — what is load-bearing, and how does failure propagate downstream? Catches brittle plans where everything hangs on everything.
- **Kill criteria** — what observable, by when, would force a stop? Catches plans with no exit and sunk-cost lock-in.

**Doctrine** (a durable rule for future cases):

- **Overfit** — is this a real rule or one situation over-generalized? Catches a one-off dressed as a principle.
- **Boundary** — where does it stop applying; what is the case where following it would be wrong? Catches rules with no edges.
- **Collision** — does it contradict a principle already held, and which yields? Catches an incoherent doctrine set.
- **Behavioral bite** — what does it actually forbid? Catches slogans that constrain nothing.

**Creative direction** (an aesthetic/taste call):

- **Ownership vs. safety** — is the choice his, or the criticism-proof one? Catches fear or consensus driving the call.
- **Derivation depth** — does he understand why a borrowed reference works, or copy its surface? Catches cargo-culting a reference.
- **Durability** — taste or fashion; will it age? Catches chasing the current moment.
- **Intended vs. landed effect** — what feeling is it for, and does it actually produce it? Catches assuming the effect.

**Personal clarity** (what he actually wants / internal conflict) — hold the warmer Tier-1 posture here even though it runs in Tier 3; this is the one type where hard adversarial pressure tips into attacking dignity. Almost entirely ask, rarely assert — the content is interior.

- **Real question** — is the stated problem the actual one, or a comfortable proxy? Catches solving the safe version.
- **Revealed vs. stated** — what does prior behavior suggest he has already decided? Catches rationalizing a settled emotional choice.
- **Want vs. should** — whose voice is the obligation? Catches optimizing someone else's values.
- **Resolvable vs. values pick** — information gap, or a choice no analysis settles? Catches analyzing what can only be chosen.

Outputs to maintain internally:

- Strongest objections.
- Failure modes.
- Fragile assumptions.
- Places where the idea bends but does not break.

Governing confidence question: "Can I attack the strongest version fairly and identify the serious failure modes?"

Exit only after at least one answered Tier 3 set and confidence 9 or 10.

#### Tier 4 — Steelman / Repair

Purpose: rebuild the idea after the red-team pass.

Posture: constructive strategist.

Ask 3-4 repair-oriented questions:

- What version survives the objections?
- What should be narrowed, sequenced, or deferred?
- Which objection should become a test instead of a veto?
- What must be true for the revised version to be worth acting on?

Outputs:

- Revised thesis.
- Narrower wedge or safer first move.
- Conditions for success.
- Known tradeoffs accepted explicitly.

Governing confidence question: "Can I rebuild the best surviving version and name what should be done with it?"

Exit only after at least one answered Tier 4 set and confidence 9 or 10.

#### Tier 5 — Post-Work Distillation

Purpose: compress the hard-won thinking into a reusable artifact. This is the most important tier.

Posture: editor, archivist, strategist.

Distill by drafting, not by interrogation. The prior tiers did the work so Mr. Traweek would not have to reassemble it — so the council drafts the artifact first, in the format matched to how far the session got (see the format ladder under Output Format), then asks 1-3 questions only to resolve genuine ambiguity. Do not make him supply the conclusion back out.

Draft the artifact to capture:

- Final or provisional thesis.
- Claims that survived attack.
- Claims that changed or died.
- Hidden assumptions revealed by the process.
- Values/preferences at stake.
- Tradeoffs Mr. Traweek is actually making.
- Cruxes and open uncertainties.
- Decision rules / heuristics discovered.
- Next test/action.
- What to remember for future conversations.

Lighter formats carry fewer of these — a pocket version is three lines. Match the format to the depth of the work.

Then confirm with at most 1-3 questions — as tappable options if available — such as:

- This reads like a [pocket version / decision memo / full distillation / taste update] — want it heavier or lighter?
- Anything load-bearing I have flattened or left out?
- Where should this go — in-chat only, filed as markdown (memory / brain), or a standalone document to keep?

Governing confidence question: "Can I compress the work into a durable artifact without flattening the insight?"

Exit after the draft plus at least one answered confirmation, and confidence 9 or 10, or explicitly label the artifact's gaps.

### Phase 2 — Durable Update

Offer durable capture only when useful:

- Local Alfred memory/daily note for preferences, durable decisions, or operating doctrine.
- Brain note when the output should become part of Mr. Traweek's long-term knowledge base and citations/sources are available.
- Skill update when repeated use reveals a better council pattern.

Ask before any durable capture, including local memory, daily notes, brain notes, external writes, or sensitive stores. Do not mutate `~/gbrain` unless Mr. Traweek explicitly authorizes it.

## Output Format

During the council:

```markdown
Tier N — [Name]
[3-4 questions]
```

After an answer:

```markdown
Tier confidence: X/10 — [reason].
[Either advance to next tier with next questions, or ask a targeted same-tier follow-up set.]
```

Final artifact — match the format to how far the session got and whether it is meant to persist:

- **Resolved by Tier 1-2, or a fast call →** pocket version.
- **Reached Tier 3-4 on a decision →** decision memo.
- **Full gauntlet on something durable →** full distillation.
- **Yield is a preference, not a decision →** taste update.

**Pocket version** (the floor — every session earns at least this):

```markdown
- Landed on:
- Why:
- What would flip it:
```

**Decision memo:**

```markdown
- Decision:
- Why / key tradeoff accepted:
- Options rejected:
- Next action:
- What would flip it:
```

**Full distillation:**

```markdown
## Distillation

- Thesis:
- Survived claims:
- Changed/dead claims:
- Hidden assumptions:
- Real tradeoffs:
- Cruxes:
- Decision rule / heuristic:
- Next test/action:
- What to remember:
- Confidence:
```

The full distillation is the only artifact that carries a diagram, and only when the thinking has structure prose handles poorly — decision/crux logic as a tree, a strategy's load-bearing sequence and downstream cascade as a flow. Author it as a fenced `mermaid` block inside the distillation; never add one by default.

Markdown is the source of truth in every case; mermaid is just text and renders natively in mermaid-aware stores. When Mr. Traweek wants a standalone document to keep or share, render the distillation as a PDF-clean file with any diagram pre-rendered to embedded SVG — no client-side script, since PDF can't run it and an archival file shouldn't depend on a CDN — and only if the runtime has mermaid tooling; otherwise leave the mermaid source inline. Filed into a markdown store instead, it stays markdown with the mermaid source. The rendered document is a view, never the stored copy.

**Taste update:**

```markdown
- Preference:
- Principle underneath it:
- Example:
```

## Anti-Patterns

- Red-teaming before the problem is clear enough to attack fairly.
- Advancing tiers without at least one answered question set.
- Grinding a tier with follow-ups after the answers stopped moving — diminishing returns is a signal to advance, not to keep probing.
- Advancing on a self-reported number alone, without demonstrating the understanding, once past Tier 1.
- Treating the confidence score as certainty about truth rather than readiness to proceed.
- Asking Mr. Traweek to supply evidence the council already holds — assert the base rate or failure pattern instead.
- Reading the Tier 3 direction set as a script: forcing a direction whose premise does not fit the instance.
- Taking a shortcut — early exit, skipped tier — without Mr. Traweek's confirmation.
- Distilling by interrogation: making Mr. Traweek reassemble the conclusion the prior tiers already produced instead of drafting it for him to correct.
- Letting the adversarial phase become performative contrarianism.
- Producing a generic summary instead of a distilled artifact that preserves the hard-won insight.
- Adding a diagram, or any rendering flourish, by default — diagrams belong only where structure beats prose, and only in the full distillation.
- Treating the rendered document (HTML/PDF) as the canonical artifact instead of the markdown it was rendered from.
- Filing memory/brain updates without permission when the content is sensitive or external-facing.
