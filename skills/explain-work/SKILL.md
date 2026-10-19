---
name: explain-work
version: 0.1.0
description: Explain a code change or subsystem plainly, connecting its purpose, behavior and design reasons to the reader's question. Use for a bounded walkthrough of work; ongoing courses and mastery reviews belong to teach, and confusion about the last answer belongs to wait-what.
triggers:
  - "/explain-work"
  - "explain this subsystem"
  - "walk me through this code"
  - "explain the work"
  - "explain this implementation"
  - "walk me through this diff"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/teach
  notes: Plain code explanation kept separate from Will's durable mastery-workspace teach; how and why are conditional helpers.
---

# Explain work

Explain the work itself, at the depth the reader needs. Resolve this SKILL.md
through symlinks to the root containing `skillpack.json`. Load
`skills/conventions/policy.md` and its selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery rather than guessing an installed path.

Infer the reader's purpose and existing context from the question and conversation:
reviewing a diff, preparing a change, diagnosing behavior or getting oriented.
Read the relevant code, diff and entrypoints. Choose the few mechanisms that
answer that question; do not catalogue every symbol or quiz the reader for intake.

Use direct inspection for a small answer. Call `how` when runtime flow needs
tracing, and `why` when design reasons require evidence beyond the current code.
Give a helper the bounded question, known answers and relevant revision. Reuse
valid evidence and return to this explanation; do not start a broader investigation
or require both helpers for every question. Distinguish documented intent from
inference and preserve their confidence qualifications.

Lead with what the thing does and why it matters here. Then follow one concrete
input or user action through the relevant decisions and observable result. Connect
the behavior to its constraints and supported rationale. Include an edge case or
small code excerpt when it resolves the reader's likely confusion. Link to exact
source locations for claims that benefit from inspection.

Use a diagram or worked example when it makes a mechanism clearer, following the
host's rendering capabilities. Build up a complicated explanation in useful
pieces; do not impose a diagram count, image generator or artifact format.

Give the smallest complete answer consistent with the requested depth. In a live
conversation, let follow-up questions guide further detail. In a one-shot handoff,
deliver the complete requested explanation and its material uncertainty. Return
the explanation, not a process report. No curriculum, mastery state, assessment
or code edit is implied.

For a hard-to-trace explanation, load
`skills/conventions/principles/minimize-reader-load.md` when useful. Use the common
policy for prose style; this skill does not own a second writing policy.
