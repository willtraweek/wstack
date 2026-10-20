---
name: loop-me
version: 1.1.0
description: Turn recurring work into an executable workflow spec with clear triggers, inputs, outputs, and exceptions. Use to identify useful automations or specify a workflow for another agent to build.
triggers:
  - "loop me"
  - "what loops in my life could I delegate"
  - "spec out this workflow"
  - "design a workflow for"
  - "find loops worth automating"
  - "write a workflow spec"
argument-hint: "A recurring workflow to specify, or context to find one"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Will Traweek; adapted from Matt Pocock and Lauren Tan
  upstream: https://github.com/mattpocock/skills/tree/6fd947921b935b7e1e69293a200400f0fdd5c15f/skills/in-progress/loop-me
  notes: "Owned rewrite. Workflow lens from Matt Pocock; authoring and multi-phase planning from PStack 75fabace38ce507ee044546eaca64167c8c1e21b. Licenses in LICENSE.md and references/LICENSE.md."
---

# Loop Me

Turn a recurring activity into a spec an implementer can execute. The spec is the
result; implementation, scheduling, publication and a PR are separate tasks.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path.

1. **Reuse context.** Read the current request, relevant specs and existing
   `NOTES.md` if present. Establish tools, channels, terminology and the desired
   outcome from evidence. A thin or missing notes file does not require an interview.
   When finding loops, rank candidates by repetition, avoidable human effort,
   available inputs and the cost of failure; recommend the useful ones.
2. **Draft the workflow.** Describe its trigger, inputs and access, outputs,
   steps, exception/retry behavior, duplicate handling, and observable completion.
   Name the owner and boundaries of automated action. Include an AI step,
   schedule or human checkpoint only when the workflow needs it. Prefer an event
   trigger when it fits. Push a necessary checkpoint late enough that the human
   sees a concrete result and a decision-ready brief linked to the artifact.
3. **Resolve what matters.** Make supported implementation choices and label
   assumptions. Ask only about a material unresolved fact, preference or authority;
   attach a recommendation and continue independent work. Use `grilling` only
   for a requested interview or gaps that benefit from that dialogue. A sufficiently
   specified brief goes straight to a draft.
4. **Make the handoff executable.** Write `workflows/<slug>.md` under the selected
   project/workspace, or the destination already named. Preserve existing specs;
   update `NOTES.md` only for useful new world-facts or terminology. Include
   realistic examples, failure cases and acceptance evidence. If a consequential
   unknown blocks execution, label the spec provisional and name the blocker;
   do not call it implementer-ready while guessing it away.

For a workflow delivered as a skill, load [portable authoring](references/authoring-a-skill.md).
For work that needs several dependent implementation phases, load
[multi-phase planning](references/multi-phase-plan.md). These are references,
not additional public skills or automatic implementation routes.

Return the spec path, what it enables, material assumptions and any remaining
blocker. A completed spec needs no extra approval ceremony; stop at the requested
planning boundary unless implementation was separately authorized.
