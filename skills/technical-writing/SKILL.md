---
name: technical-writing
version: 0.1.1
description: Write or update technical documentation and check its coverage against actual behavior. Use for a standalone docs pass, README or guide work, documentation drift, or editing technical prose. Inside ship, return the requested docs work to its owner.
triggers:
  - "/technical-writing"
  - "standalone docs pass"
  - "sync documentation"
  - "write the README"
  - "clean up this prose"
  - "write technical docs"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/technical-writing
  notes: Owned documentation coverage and writing; retains factual editing checks and uses the separate upstream unslop skill when requested.
---

# Technical writing

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Produce documentation a reader can use and trust. Resolve this SKILL.md through
symlinks to the root containing `skillpack.json`. Load
`skills/conventions/policy.md` and its selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery rather than guessing an installed path. The common policy owns writing
style for docs, PR descriptions and commit messages; repository style and the
task's requested format guide this document.

1. Establish the reader's goal, requested output and evidence scope from the
   task, repository and caller. Read relevant existing docs and their sources
   before editing. A prose-only request needs factual spot checks, not an
   unrelated repository audit. A request to update docs for a change needs the
   documentation-impact procedure in [coverage.md](references/coverage.md).
2. Choose a useful document structure: a tutorial walks a learner to a working
   result, a how-to solves a task, reference supports lookup, and explanation
   answers how or why. Split and link when readers need different paths; do not
   reorganize an adequate page merely to satisfy this classification.
3. Write against the real commands, symbols, flags and behavior. Show prerequisites,
   the action and its observable result in procedures. Put consequential conditions
   before the action they constrain. Keep lookup facts beside their options and
   limits; explain tradeoffs where the reader needs to make a decision.
4. Check each claim for a source or observable mechanism. Replace generic promises
   with the behavior they describe. Remove invented jargon and unsupported
   attributions; keep one name for each concept. Preserve qualified findings,
   uncertainty, quotations and exact code spelling. Use the common policy's prose
   guidance as the editing pass. When the user requests `unslop`, load that skill
   and apply its original checklist within the requested editing scope.
5. Verify examples, links and cross-document consistency using the repository's
   checks and safe representative commands. Regenerate derived docs from their
   source. Report untested commands and unavailable evidence plainly.

Return the edited artifact or requested draft, what changed, verification and any
remaining coverage gaps. A justified no-change result names the inspected scope
and why existing docs already cover it. Do not claim a coverage audit from prose
polish alone.

Inside `ship`, reuse its exact candidate, impact audit, decisions and permitted
files. Return checked prose, coverage observations and limits to ship; it retains
release metadata, PR and completion ownership. Standalone docs work does not
start ship, bump a version, publish or commit unless the task includes that scope.

For an explanation whose structure is hard to follow, load
`skills/conventions/principles/minimize-reader-load.md` when useful.
