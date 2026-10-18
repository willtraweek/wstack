---
name: loop-me
version: 1.0.0
description: Grill the user about specs for the recurring workflows they want to build/delegate, within a stateful workspace.
triggers:
  - "loop me"
  - "what loops in my life could I delegate"
  - "spec out this workflow"
  - "design a workflow for"
  - "find loops worth automating"
  - "write a workflow spec"
argument-hint: "A workflow to design, or nothing to go find one"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/in-progress/loop-me
  notes: "Upstream ships this in-progress (churn expected on future syncs). Hard depends on the grilling skill (skills/grilling/SKILL.md) -- always vendor/keep both together."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Loop Me

> Upstream skill content from `mattpocock/skills`, licensed MIT.

Run a stateful `/grilling` session whose only output is **workflow** specs. Use the grilling discipline (relentless, a round of questions at a time, a recommended answer attached to each) aimed at the vocabulary and goal below. Create, edit, and delete specs as the grilling resolves things.

## The loop lens

A **loop** is a recurring pattern in the user's life: their career, their week, their morning, a single repeated activity. Picturing a life as loops within loops reveals how predictable its activities really are, which is what makes them worth **delegating**. Use the lens to find loops worth specifying, and propose ones the user hasn't noticed.

A **workflow** is the spec of one loop, made real. You run a workflow on a loop: the loop is its running instantiation. Workflows live in `workflows/*.md` and are the source of truth.

## Vocabulary

A shared language, reached for only when a workflow calls for it: never a checklist. **Mandate nothing structural**: a workflow needs no AI, no checkpoint, and no schedule unless the grilling shows it does.

- **Trigger**: what fires each run, an **event** (a new email, a new issue) or a **schedule** (every morning). Event-triggering is usually the more efficient.
- **Checkpoint**: a human-in-the-loop point where the user is asked to verify or decide. Some workflows have none and run autonomously; some use no AI at all.
- **Push right**: defer the checkpoint as far as it will go. Do maximal work before involving the human, so they are asked once, late, with everything prepared.
- **Brief**: what a checkpoint presents, a tight, decision-ready summary (what was produced, why, and a link down to the asset itself), never the raw output. The user reads a brief, not a draft. Speed of review is imperative.

## Definition of done

A workflow spec is done when an implementer agent could build it without asking a single question. Grill until then; nothing is done while a question remains.

## The workspace

- `workflows/*.md`: one spec per workflow.
- `NOTES.md`: raw notes on the user's world, the tools they use, the channels they process, and their own terminology for both. When it is empty or thin, interview them about their world before specifying anything. Sharpen fuzzy terms into canonical ones as they surface, and record them here.

<!-- gbrain conventions (local addition; upstream content ends above) -->

## GBrain workspace convention

Point `workflows/` at wherever the user wants finished specs to live and to be handed to an implementer. If they already run gbrain minions or an existing automation fleet (cron jobs, OpenClaw scheduled skills), a `workflows/*.md` spec is a natural input to `skills/improve/SKILL.md`'s `plan <description>` mode or to `gbrain jobs submit` -- treat the finished spec as the implementer-agent-ready handoff document those surfaces expect. `push right` and `brief` mirror the existing household/report doctrine already in this brain (e.g. `skills/daily-household-report/SKILL.md`'s checkpoint-late, summary-not-raw-output pattern) -- reuse that vocabulary when a spec overlaps with an existing report/cron skill instead of reinventing it.

## Contract

- Depends on `grilling` (`skills/grilling/SKILL.md`): every session runs the round-at-a-time, recommended-answer discipline.
- Output is always a `workflows/*.md` spec, never code and never a direct implementation.
- A spec is not done while any question remains that would block a zero-context implementer agent.
- Structural elements (AI, checkpoint, schedule) are never assumed -- each is included only when the grilling session establishes it's needed.

## Anti-Patterns

- Writing a workflow spec without first establishing NOTES.md context on the user's actual tools/channels/terminology.
- Assuming every workflow needs a checkpoint, a schedule, or an AI step -- mandate nothing structural until grilling shows it.
- Putting a checkpoint early "just to be safe" instead of pushing it right (maximal work before involving the human).
- A checkpoint that hands the user raw output instead of a decision-ready brief.
- Declaring a spec done while it still requires the implementer to ask a clarifying question.

## Output Format

- One `workflows/<slug>.md` spec per loop, self-contained enough for a zero-context implementer agent to build from.
- Updated `NOTES.md` capturing any new canonical terminology or world-facts that surfaced during grilling.
