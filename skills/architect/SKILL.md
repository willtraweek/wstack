---
name: architect
version: 0.1.2
description: Sketch interfaces, module ownership and data flow, compare useful alternatives, and review an architecture plan before implementation. Use when a consequential design choice is unsettled; preserve sketch-only requests and adequate existing plans.
triggers:
  - "architect this"
  - "sketch the module boundaries"
  - "review the architecture plan"
  - "design the interfaces"
  - "compare isolated alternatives"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/architect
  notes: Owned design workflow with conditional alternatives, scoped implementation and disposable prototypes.
---

# Architect

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Return a design a caller can implement: usage, interfaces, ownership, data flow,
invariants and the reasons for consequential choices. Advisory and sketch-only
callers receive that artifact; implementation proceeds only within the caller's
authorized scope. Crossing a function boundary does not itself warrant this skill.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery rather than guessing installed paths. Delegation uses
`skills/conventions/delegation.md` and role keys in `skills/conventions/models.md`.

1. Ground the requested change in relevant callers, state owners and existing
   constraints. Reuse an adequate plan and evidence for the same revision and
   working changes. Use `how` only for a material unanswered question.
2. Write realistic caller usage before deriving types and signatures. Trace
   inputs, validation, state transitions, errors and outputs. Keep sketches out
   of executable product paths unless an authorized implementation needs them.
   Load [design lenses](references/design-lenses.md) when screening a shape.
3. Compare materially different viable designs when that could change the choice.
   A local comparison usually suffices. When isolated candidate artifacts and
   independent judgment would add useful evidence, build them in separate
   worktrees from the same brief and revision (see [prototype](references/prototype.md));
   do not start another contest over a settled choice. Use [candidate brief](references/candidate-brief.md)
   and [rationale](references/rationale.md) for substantial alternatives.
   For an empirical or visual fork, use [prototype](references/prototype.md).
4. Select a coherent shape, state accepted tradeoffs and distinguish measured
   facts from taste and assumptions. If only one shape is viable, explain the
   constraint rather than manufacture a second candidate. `interrogate` can
   challenge a consequential design when distinct coverage would help.
5. Return the sketch when requested. Otherwise continue authorized implementation
   against it, verifying affected behavior. Revise the plan when evidence changes
   a load-bearing assumption; ordinary signature refinements do not restart all
   design work. Repeated ownership leaks or workaround patterns justify a focused
   redesign, delivered in useful increments within scope.

Hand off the chosen sketch, alternatives actually considered, supporting code or
observations, unresolved risks and the next implementation step. The calling
owner retains task, release and PR ownership. A requested checkpoint remains a
checkpoint; no default approval gate or automatic PR is added here.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
