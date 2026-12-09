---
name: create-formal-verification-skill
version: 0.1.1
description: Check a consequential invariant that ordinary tests cover poorly using a feasible formal or bounded check, and create a reusable project skill when warranted. Use for races, retries or state-machine properties; reuse existing verification before generating tooling.
triggers:
  - "/create-formal-verification-skill"
  - "model-check this race"
  - "prove this invariant"
  - "bounded verification of this"
  - "formal verification for this"
  - "ordinary tests miss ordering bugs"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/create-formal-verification-skill
  notes: Owned conditionally selected specialist; code correspondence, failing variants and explicit bounds precede claims.
---

# Create a formal verification skill

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Eligible automatically when a consequential property is poorly covered by tests
and a proportionate bounded check is feasible within the authorized change.
Routine labels, docs and ordinary low-risk changes gain no proof stage. Existing
project checks are the first choice; generating a maintained skill requires a
reuse case, not just a property that could be modeled. When the model is a TLA+
state machine, `/statechart` checks it with TLC and draws the states and the
shortest path to each broken rule for the reader.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery. Any useful specialist delegation follows
`skills/conventions/delegation.md` and `reviewer`/`implementer` roles from
`skills/conventions/models.md`, resolved against the live host catalog.

1. State the property, user harm, weak test coverage and connection to the caller's
   change. Discover existing models, verifiers, checks and CI. Reuse an applicable
   project check; re-examine correspondence when its guarded implementation changes.
   Do not search for a more consequential but unrelated subsystem.
2. Choose the lowest-cost adequate tool for the question: a bounded state model
   for interleavings, a verifier over real code for input/memory properties, or a
   proof when the required claim exceeds finite bounds. Prefer project tooling;
   do not default every property to a particular language or solver. Record the
   tool/version, feasible bounds and assumptions before interpreting a result.
3. Load [correspondence and validation](references/correspondence-and-validation.md).
   Map model state, actions, atomic steps and assumptions to concrete code at an
   exact revision plus working changes. Explain omitted behavior. Check the real
   implementation when the tool supports it; a hand model needs explicit abstraction
   justification and a means to detect stale correspondence.
4. Run the check and exercise a deliberate failing variant for each claimed
   property. Include a scratch mutation of guarded code, and establish that the
   verification or its correspondence guard detects it; a broken hand model alone
   does not show sensitivity to product changes. Use isolated scratch/worktrees,
   preserve findings, restore only owned mutations and rerun the original check.
   A timeout, unreachable property or tool failure is inconclusive, never a pass.
5. If maintained reuse warrants generation, write a project-local verification
   skill with portable frontmatter and real rerun commands. Include property,
   code/model mapping, bounds, assumptions, failure interpretation, counterexample
   replay, tool pin and relevant-change triggers. Register using the project's own
   means, without live provider roots. Follow that generated skill cold, including
   its failing-variant recipe and restored baseline; otherwise label it draft.

Return the property and harm in plain language, code/check identity, command and
tool/version, bounds/assumptions, observed pass or counterexample, failing-variant
evidence, exclusions and registration if generated. A model pass covers only its
stated abstraction and bounds; it is not whole-system correctness. Do not weaken
a valid property to hide a defect. Report product findings to the caller; repair
only under separately established implementation scope, never implied by this role.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
