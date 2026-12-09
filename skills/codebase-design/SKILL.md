---
name: codebase-design
version: 1.1.2
description: "Design simpler module interfaces and choose where behavior belongs. Use when restructuring code, removing shallow wrappers, comparing interfaces, or making public behavior easier to test."
triggers:
  - "deep module"
  - "where should the seam go"
  - "is this module too shallow"
  - "design this interface"
  - "design it twice"
  - "make this more testable"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: "Will Traweek; adapted from Matt Pocock and Lauren Tan"
  version: "1.0.0"
  upstream: "https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/poteto-mode/playbooks/refactoring.md"
  notes: "Owned interface/design reference. Matt Pocock provenance stays independently pinned in skills/_vendored.json. Conditional refactoring and design-rule references preserve public contracts and meaningful coverage."
---

# Codebase Design

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Adapted from Matt Pocock's module-design guidance and Lauren Tan's PStack
refactoring and design principles.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Use this as a design reference within the existing task. Advisory requests return
an interface recommendation and tradeoffs; apply structural edits only within
authorized implementation scope, and return scoped refactor evidence. `architect` owns broader
design exploration when materially different options need investigation; `improve`
owns a whole-codebase audit and executor plans. Neither is a required ceremony
for an ordinary interface choice.

## Vocabulary

- **Module:** a function, class, package or other body of behavior with callers.
- **Interface:** everything callers must know, including inputs, results, errors,
  ordering, configuration and performance promises.
- **Depth:** useful behavior hidden behind a manageable interface. Lines of code
  do not measure it.
- **Seam:** a place where behavior can be substituted or observed without editing
  its consumer. An **adapter** supplies a concrete implementation at that seam.
- **Leverage:** how much the interface does for its callers. **Locality:** how much
  a change can be understood and verified in one place.

Use these terms when they clarify a choice; preserve the repository's established
domain language. A module may expose several interfaces to different consumers.

## Design judgment

Start from actual callers and the knowledge they repeat. Prefer an interface that
hides a meaningful decision, keeps related behavior together and makes useful
checks natural. Consider both layers a reader must trace and mutable state they
must hold in mind.

The deletion test is a heuristic: would removing a wrapper remove needless work,
or spread important policy into callers? A one-caller adapter can still isolate
an external service, authorization rule, transaction or deployment boundary.
Do not invent a second adapter just to justify one, or remove a real boundary to
meet a wrapper count. Inject dependencies when it gives control over meaningful
variation; do not thread every dependency through every caller by default.

Prefer pure calculation where it helps, and keep effects explicit where effects
are the purpose. Queues, persistence, concurrency and authorization can require
validation inside the application. A static type does not validate untrusted or
stale runtime data. See [design rules](references/design-rules.md) for boundary,
data-shape, retry and migration decisions.

## Conditional references

- Restructuring existing code: [refactoring](references/refactoring.md), including
  behavior pins, public compatibility and supported deletion.
- Consolidating a cluster with dependencies: [deepening](DEEPENING.md).
- Comparing candidate interfaces: [design it twice](DESIGN-IT-TWICE.md).

Use existing contracts and tests before creating infrastructure. Report the caller
experience improved and the evidence that the chosen design preserves its promises.
