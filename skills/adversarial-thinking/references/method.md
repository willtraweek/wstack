# Council analytical method

Shared by live `adversarial-thinking` and unattended `auto-council`. These are
analytical purposes, not tier exit gates, scores or compulsory question rounds.
The calling owner controls the method and final judgment; seats cover assigned
lenses, never own the council or start nested councils.

## Orient and clarify

Identify the question and useful output type: decision, strategy, doctrine,
creative direction or personal clarity. An artifact is packaging, not a sixth
type. Treat the type as a hypothesis when the material suggests another one.
Separate facts, interpretations, feelings, values, definitions, constraints,
sacred cows, stakeholders and unknowns. For doctrine, identify cited held
principles and the triggering incident; otherwise Collision/Overfit coverage is
missing. Do not attack a cloud of impressions as if it were a settled thesis.

## Find the crux

- What would change your mind?
- What must be true for this to work?
- Which tradeoff are you refusing to name?
- Is this uncertainty resolvable, or is it actually a preference?

Record what the answer turns on, reversibility/cost of being wrong, and what
resolves it: a gettable fact, a value only Will can express, or time. Shared
undefended premises matter even when everyone agrees.

## Pressure-test

Instantiate the directions that fit this case. State supported base rates,
failure patterns and counterexamples with provenance; label memory as unverified.
Ask Will for private facts and values, not facts a lookup can supply. Discard a
direction whose premise does not fit rather than forcing a script.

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

**Personal clarity** (what he actually wants / internal conflict) — hold a warmer exploratory posture; this is the one type where hard adversarial pressure tips into attacking dignity. Almost entirely ask, rarely assert — the content is interior.

- **Real question** — is the stated problem the actual one, or a comfortable proxy? Catches solving the safe version.
- **Revealed vs. stated** — what does prior behavior suggest he has already decided? Catches rationalizing a settled emotional choice.
- **Want vs. should** — whose voice is the obligation? Catches optimizing someone else's values.
- **Resolvable vs. values pick** — information gap, or a choice no analysis settles? Catches analyzing what can only be chosen.

## Repair

- What version survives the objections?
- What should be narrowed, sequenced, or deferred?
- Which objection should become a test instead of a veto?
- What must be true for the revised version to be worth acting on?

Retain the user's objective and constraints. A repair that changes them is a
proposal, not an assumed decision. Preserve the strongest contrary case and
what limits it. Demonstrate understanding with a compressed surviving thesis,
a non-obvious implication or a steelman; a number is not evidence.

## Distill

Draft from worked thinking; do not make Will reassemble it. Capture the thesis,
surviving and changed claims, assumptions, values, accepted tradeoffs, cruxes,
next test and what would flip the conclusion. Use a pocket version for a fast
call, a decision memo for a decision, a fuller distillation for durable work,
or a taste update for an expressed preference. Personal clarity remains
competing hypotheses, separating observations and reflection prompts, never an
assertion about motives or an invented preference.

**Pocket version:**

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

Use a diagram only when the thinking has structure prose handles poorly — decision/crux logic as a tree, a strategy's load-bearing sequence and downstream cascade as a flow. Author it as a fenced `mermaid` block inside the distillation; never add one by default.

Markdown is the source of truth in every case; mermaid is just text and renders natively in mermaid-aware stores. When Mr. Traweek wants a standalone document to keep or share, render the distillation as a PDF-clean file with any diagram pre-rendered to embedded SVG — no client-side script, since PDF can't run it and an archival file shouldn't depend on a CDN — and only if the runtime has mermaid tooling; otherwise leave the mermaid source inline. Filed into a markdown store instead, it stays markdown with the mermaid source. The rendered document is a view, never the stored copy.

**Taste Extraction mode:** focus on durable preferences, standards, language and
thinking patterns revealed by the worked session. Separate expressed taste from
inferred proposals; keep source, scope and date without inventing human adoption.

**Taste update:**

```markdown
- Preference:
- Principle underneath it:
- Example:
```


## Durable capture

Offer memory, a brain note, a document or a skill update only when useful.
Capture within existing explicit authorization; an advisory result alone does
not authorize filing. If not already requested, offer a concrete draft and
ask once before writing. Keep source, scope and date on preferences, and leave
new inferred rules inactive proposals. Do not mutate GBrain code/configuration
to file a note. Markdown is canonical; rendering is a view.
