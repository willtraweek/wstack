---
name: create-verification-skill
version: 0.1.1
description: Create, register or maintain a project verification skill, proven by driving a real user journey with existing tools. Use when repeated UI, CLI or service QA needs a reusable check or an existing one has drifted.
triggers:
  - "/create-verification-skill"
  - "create a verification skill"
  - "make a control skill for this repo"
  - "build reusable user journey checks"
  - "give this project a QA skill"
  - "maintain the verification skill"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/create-verification-skill
  notes: Owned project-local generation, registration and execution with existing harness discovery first.
---

# Create a verification skill

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Build a reusable way to prove user-visible behavior when the authorized task
needs it. Ordinary changes can run existing checks directly. Skill generation
must earn maintained reuse; a one-off QA request does not require new tooling.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery rather than guessing paths. Any useful delegation follows
`skills/conventions/delegation.md` and roles in `skills/conventions/models.md`.

1. Discover project instructions, existing verification skills, feature maps,
   scripts, browser/API/CLI harnesses and CI. Reuse adequate checks. If a skill
   exists, return it, or maintain it for the affected journeys instead of
   duplicating it; report product regressions without editing product code.
   Read the actual launch/seed/auth requirements and available interaction tools.
2. Identify the user surface, usable readiness condition, observables and isolated
   runtime resources. A process responding is insufficient if migrations or seed
   data are incomplete. Do not drive an unidentified or human-owned session.
   Unavailable startup/auth/browser capability is a named blocker; do not invent
   working commands or silently repair unrelated product code.
3. Write a project-local `verify-<area>/SKILL.md` in that project's established
   skill directory and portable frontmatter format. Follow
   [generated skill contract](references/generated-skill-contract.md) for launch,
   doctor, drive, evidence, cleanup, registration and coverage. No live provider
   roots are edited. Use real commands, stable handles and project nouns with no
   unresolved placeholders. A thin wrapper around an existing harness is enough.
4. Seed the feature index with relevant user journeys and entry points, each
   stating preconditions, actions and independently observable outcomes. Mark
   coverage gaps; never substitute internal setters for the real user path.
   For an agreed visual target, load [visual parity](references/visual-parity.md);
   ordinary visual QA can check hierarchy and responsive states without claiming
   exact parity.
5. Execute the generated skill cold: launch, doctor, drive a mapped real journey,
   capture the action and outcome, verify relevant side effects, then cleanup.
   Confirm proof artifacts survive cleanup. Clean failed iterations too. Fix
   verification defects and rerun affected instructions. An unexecuted skill,
   missing target environment or incomplete registration remains a draft.
6. Register through the target project's own discovery mechanism: local catalog,
   documented loader or scoped project instructions as appropriate. Make the
   description name when affected changes should invoke it; verify the effective
   registered path and discovery without relying on this conversation. Do not
   create a recurring schedule unless requested.

Return the skill/registration paths, exact commands, verified revision and working
changes, environment, journey evidence and unverified journeys. Distinguish real
target execution from a stand-in. The parent owns fixes and PRs; use maintenance
for future affected journeys or a requested full audit.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
