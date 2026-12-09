---
name: adversarial-thinking
version: 0.5.1
description: Pressure-test a difficult decision through a live Socratic dialogue, exposing assumptions, counterarguments, and stronger options. Use when the user wants to reason together; use auto-council for an unattended panel.
triggers:
  - "think through a hard problem"
  - "poke holes"
  - "red-team this"
  - "distill my thinking"
  - "hard decision"
  - "socratic council"
mutating: true
writes_pages: false
---

# Adversarial Thinking

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Reason together about a difficult question, then preserve the useful yield.
`auto-council` owns a panel that works while Will is away. A requested interview
about a spec belongs to `grilling`; critique alone does not imply an interview.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path.

Read [the council method](references/method.md) for crux questions, the five
output types and their pressure directions, repair, and artifact formats. Share
that reference with unattended work; do not import live dialogue into it.

- **Start where the evidence is.** Reuse the user's question, output type,
  constraints and prior answers. Clarify fog before attacking it. Ask about the
  output type only when uncertain: decision, strategy, doctrine, creative
  direction or personal clarity. A worked thread can go straight to distillation;
  a clear gauntlet request can go straight to its serious objections.
- **Keep the dialogue live.** Ask a small useful question set, then wait for the
  answer before reasoning from it. One precise or emotionally salient question
  may be enough. Bring knowledge as well as questions; look up external facts
  and ask only for private facts, preferences and interpretations Will holds.
  Structured choices help with a closed choice; thinking questions stay prose.
- **Find what changes the answer.** Separate facts, values, assumptions and
  constraints. Name the crux and how to resolve it. Attack the strongest version
  fairly; test sacred cows and the option set. Personal clarity keeps a warmer
  posture and competing hypotheses. Challenge ideas without attacking dignity.
- **Repair and move when useful.** Show the surviving version, its limits and
  strongest contrary case. Turn a useful objection into a test. Continue while
  an answer could change the conclusion; move on when the evidence is adequate
  or answers stop adding signal. No numbered-tier ceremony, readiness score,
  answered-set quota or permission gate is required. Honor a requested pace,
  explicit tier skip or named lens without forcing missing ceremonial rounds.
- **Draft the yield.** For Taste Extraction mode, follow the method's taste
  extraction guidance. Give the smallest artifact that keeps the insight, with
  assumptions, dissent, what would flip it and a concrete next test. Do not
  summarize before there is worked thinking, or demand a confirmation answer
  merely to finish. Ask about a genuine remaining ambiguity if it matters.

Use the method's capture guidance for a requested durable note or useful offer.
Current authorization applies; an inferred preference remains a proposal.
