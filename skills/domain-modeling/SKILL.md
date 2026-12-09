---
name: domain-modeling
version: 1.1.1
description: "Clarify domain concepts and relationships, maintain GLOSSARY.md, and record consequential tradeoffs in ADRs. Use when changing the domain model or documenting an architectural decision."
triggers:
  - "update the glossary"
  - "add this to GLOSSARY.md"
  - "write an ADR"
  - "record this decision as an ADR"
  - "what should we call this"
  - "sharpen our domain language"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: "Will Traweek; adapted from Matt Pocock and Lauren Tan"
  version: "1.0.0"
  upstream: "https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/principle-model-the-domain"
  notes: "Owned domain-model refinement; Matt Pocock provenance stays independently pinned in skills/_vendored.json. Record settled concepts and consequential tradeoffs without automatic terminology interviews."
---

# Domain Modeling

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Adapted from Matt Pocock's domain-modeling guidance and Lauren Tan's PStack
model-the-domain principle.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Capture meaningful changes to the project's concepts, relationships and invariants.
Merely reading a glossary does not start this workflow. Use existing decisions,
code and concrete examples to resolve language; an incidental term does not need
an interview. Ask only when a remaining ambiguity changes the actual model.

1. Read `GLOSSARY-MAP.md` if present to locate the relevant context; otherwise use
   the existing root glossary. Follow the repository's ADR location and format.
   Create files only when there is something settled to record.
2. Compare the intended concept with code and existing definitions. Check concrete
   cases: who owns it, which states are valid, how relationships change. When code
   and intent disagree, distinguish observed behavior from the intended change;
   code alone cannot decide a business rule. Recommend a resolution with evidence.
3. Update resolved domain terms using [GLOSSARY-FORMAT.md](GLOSSARY-FORMAT.md).
   Keep definitions short and focused on domain meaning and relationships.
   Implementation recipes and task scratch notes belong elsewhere. Preserve
   established aliases when callers or users still depend on them.
4. Record an authorized consequential decision using [ADR-FORMAT.md](ADR-FORMAT.md)
   when it involves real alternatives, is costly to reverse and needs context a
   future reader would otherwise miss. An unsettled proposal stays proposed;
   do not label an agent inference as an accepted human decision. Routine naming
   choices do not need an ADR or another permission round.

When changing code, load [model the domain](../conventions/principles/model-the-domain.md)
for choosing a structure that expresses the resolved concepts. Consult
`codebase-design` only for a material interface question; verify changed behavior
through the caller's relevant checks.

Return the concepts/relationships changed, the glossary or ADR paths, and any
unresolved model contradiction. The caller keeps implementation and task ownership.
