---
name: maintain-verification-skill
version: 0.1.0
description: Keep an existing project's verification skill, harness and journey map accurate through affected-journey maintenance or a full audit. Use for stale QA recipes, visual checks or changed user flows; report product regressions without editing product code.
triggers:
  - "/maintain-verification-skill"
  - "maintain the verification skill"
  - "audit the verify skill"
  - "refresh the verification journeys"
  - "the verification skill is stale"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/maintain-verification-skill
  notes: Owned affected-journey and full-audit modes; strict verification-only edits and live evidence.
---

# Maintain a verification skill

Edit only the target verification skill, its owned harness/feature map and the
project registration needed to keep that skill discoverable. Never change product
code under this role. A product regression stays a finding for the caller; do
not weaken a journey or baseline to make broken behavior pass.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery. Useful source-reading children use `skills/conventions/delegation.md`
and `reviewer` or `researcher` from `skills/conventions/models.md`; no fixed fan-out.

1. Locate the existing project verification skill through repository instructions
   and catalogs. Select from caller scope when several exist; an unresolved target
   remains explicit. With none, return the gap and route needed generation to
   `create-verification-skill`, rather than inventing a maintenance target.
2. Declare coverage. **Affected-journey mode** traces changed behavior plus shared
   auth, launch, navigation, storage or harness dependencies to relevant journeys.
   **Full-audit mode**, used for an unscoped audit or explicit whole-map request,
   covers every indexed feature and searches source for missing user surfaces.
   Read [coverage and triage](references/coverage-and-triage.md). Keep untouched
   journeys explicitly outside an affected pass; broaden when shared drift requires it.
3. Reconcile index entries with actual files and source behavior. Source readers
   may work independently, but one coordinator owns a shared live session. Reuse
   existing evidence only for matching revision, working state, scope and runtime.
4. Drive the selected journeys using the skill's launch/doctor/drive procedure.
   Doctor before use and after surprises; reset a stuck UI even if the process
   appears healthy. Fresh CLI sessions receive their own health checks. Capture
   actions and results with side effects, not just screenshots. For an agreed
   visual comparison, use the single owned
   [visual parity reference](../create-verification-skill/references/visual-parity.md)
   from the resolved pack. Remote publication exposes its canonical bytes at
   `references/shared-visual-parity.md` through the declaration's `source_path` mapping.
5. Correct proven documentation, map or harness drift and re-drive affected checks.
   Retain expected behavior when the product is broken. Unreachable prerequisites,
   missing tools and failed checks stay named gaps. Cleanup owned runtime residue
   after failures and at completion; verify evidence survives.

Return **clean**, **changed**, or **blocked**, the declared mode and exact coverage,
revision/environment, executed checks, surviving evidence, corrections, product
findings and gaps. A partial audit never becomes “all features verified.” No
automatic PR, recurring schedule or product fix is introduced; return corrections
to the calling owner or its already authorized handoff workflow.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
Materialize content from `source_path` when present (otherwise `path`), publish
under `path`, and omit `source_path` from the v2 file payload. Read canonical
sources from this same checkout/revision; no second maintained copy is created.
