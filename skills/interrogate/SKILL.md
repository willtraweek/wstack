---
name: interrogate
version: 0.1.0
description: Independently challenge a code change or design, verify objections, and synthesize actionable findings. Use for adversarial code review, multi-model review, or finding blind spots in an implementation.
triggers:
  - "/interrogate"
  - "adversarial code review"
  - "multi-model review"
  - "find blind spots in this implementation"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/interrogate
  notes: Owned host-neutral review, configurable independent models, evidence-bound reuse and lead judgment. Standalone reviews do not apply fixes.
---

# Interrogate

For an interactive local session, follow the [skillpack update check](../skillpack-update/references/start.md)
once; that reference skips delegated runs and skill-authoring work.

Return a supported judgment about the requested code or design. Standalone,
do not apply changes. Inside ship, return findings to its owner, who validates
and repairs them. Do not start `auto-council`; its workflow is independent.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md`, its selected host guidance, and
`skills/conventions/models.md`; remote consumers use revision-bound delivered
references. Choose available reviewers from that model policy and live host
catalog. Model diversity supplies independent signal; there is no fixed seat count.
Every extra reviewer needs a distinct coverage purpose. If independent delegation
is unavailable, report the exact limitation; a local read is not independent review.

State the intended result and constraints from the task, adequate existing plan
and repository. Resolve the actual base and diff or design revision; include
staged, unstaged and task-owned untracked work when relevant. Read callers,
callees and invariants, not only changed lines. An ambiguity requires a question
only when the missing answer materially changes review and cannot be recovered.

Give each reviewer an independent, read-only context using
[reviewer prompt](references/reviewer-prompt.md), [rubric](references/rubric.md)
and [code quality lens](references/code-quality-review.md). Include the host's
scoped shared-policy capsule and exact evidence identity. Initial reviewers do
not see each other's conclusions. Additional review targets changed claims or a
new hypothesis, with prior findings/dispositions supplied when needed to test it.

Synthesize with [lead judgment](references/lead-judgment.md). Merge duplicate
claims, retain which models raised them and disagreements, and validate each
claim against actual code/design constraints. Reviewer agreement is not proof;
a single model can find the decisive defect. Reuse valid findings tied to
unchanged revisions, scope and environment; re-review affected claims instead
of restarting every panel after each repair.

Return intent, evidence identity/coverage and reviewer models, then **Act on**,
**Consider**, **Noted**, and **Dismissed** buckets, each with a reason and supporting
location/evidence. Include unresolved findings, the agreement map and limits of
the review. Empty buckets and “no findings” are valid. The caller keeps ownership
of task scope, repair authority, PRs, release versions and completion.
