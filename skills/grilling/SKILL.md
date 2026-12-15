---
name: grilling
version: 1.1.5
description: "Interview the user to clarify a plan or decision, asking focused questions with recommended answers. Use when they ask to be grilled or interviewed; research facts independently."
triggers:
  - "grill me on"
  - "grill me through"
  - "interview me about this design"
  - "ask me hard questions"
  - "interview me before"
  - "grill me and record"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/productivity/grilling
  notes: "Owned interview refinement; facts researched independently, recommendations with questions, settled answers reused. Critique alone does not trigger an interview."
---

# Grilling

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Adapted from Matt Pocock's interview guidance.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Use this for a requested interview. A critique or request to sharpen a plan alone
can be answered directly; `adversarial-thinking` owns live pressure-testing of a
hard decision. When glossary/ADR capture is requested alongside the interview,
record settled concepts and consequential decisions with `domain-modeling` after
the answers settle.

Read the conversation, plan and repository before asking anything. Reuse settled
answers. Find environmental facts yourself through repository inspection or
current sources; delegate a bounded fact lookup only when useful, following
`skills/conventions/delegation.md` and `models.md`. A fact lookup is not an excuse
to interview the user about something you can check.

Track the decisions that matter to the requested outcome and their dependencies.
Ask the next useful questions whose prerequisites are settled, in manageable
rounds. Each question gets a recommended answer and the tradeoff behind it, worded so
a plain "yes" accepts that recommendation; batch independent questions only. Finish
quick fact-finding lookups before asking the next round so you do not interrupt the
user with questions you can answer yourself, and wait for answers before deciding the
dependent work.

Stop when the requested plan or decision is clear enough to use and every needed
fact has been looked up (nothing left silently assumed), or at the user's chosen
limit. Return settled decisions, material assumptions and remaining questions to
the caller. Do not expand into every imaginable branch or require a
generic final confirmation. Existing execution authorization remains with the
task owner; an interview alone does not authorize implementing the plan.
