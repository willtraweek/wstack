---
name: interrogate
version: 0.2.4
description: Independently challenge a code change or design, prove objections with runs against the real code, and synthesize actionable findings. Use for adversarial code review, multi-model review, or finding blind spots in an implementation.
triggers:
  - "adversarial code review"
  - "multi-model review"
  - "find blind spots in this implementation"
  - "what could this break"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/interrogate
  notes: Owned host-neutral review, configurable independent models, evidence-bound reuse and lead judgment. Standalone reviews do not apply fixes. Act-on findings need a run that the lead reruns, as upstream PStack required from 2026-10-27; unlike upstream, design and maintainability findings a run cannot show stay in Consider and Noted (Will, 2026-11-08).
---

# Interrogate

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Return a supported judgment about the requested code or design. Standalone, do
not apply changes. Inside ship, return findings to its owner, who validates and
repairs them. Do not start `auto-council`; its workflow is independent.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md`, its selected host guidance, and
`skills/conventions/models.md`; remote consumers use revision-bound delivered
references. Choose available reviewers from that model policy and live host
catalog. Model diversity supplies independent signal; there is no fixed seat
count. Always include at least one reviewer from a different model family than
the model that authored the changes (`models.md` / `models.toml` start with
latest `gpt-astra` for non-OpenAI authors, or the latest Claude Opus when OpenAI
authored the changes, and spread further seats across the remaining roster
families). Every extra
reviewer needs a distinct coverage purpose. If independent
delegation is unavailable, report the exact limitation; a local read is not
independent review.

State the intended result and constraints from the task, adequate existing plan
and repository. Resolve the actual base and diff or design revision; include
staged, unstaged and task-owned untracked work when relevant. Read callers,
callees and invariants, not only changed lines. An ambiguity requires a question
only when the missing answer materially changes review and cannot be recovered.

Give each reviewer an independent, read-only context using [reviewer
prompt](references/reviewer-prompt.md), [rubric](references/rubric.md) and [code
quality lens](references/code-quality-review.md). Include the host's scoped
shared-policy capsule and exact evidence identity. Each reviewer tries to break
the change and proves each defect with a run against the real code: a failing
test, a repro script or command output that shows the wrong behavior, in a
scratch copy the reviewer owns. For a design or plan, a prototype or a probe of
the current tree stands in. A claim without a run is reported as unproven, not
dropped. Initial reviewers do not see each other's conclusions. Additional
review targets changed claims or a new hypothesis, with prior
findings/dispositions supplied when needed to test it.

Synthesize with [lead judgment](references/lead-judgment.md). Rerun the command
behind each proven finding; it stands when the output shows the failure and the
failure breaks the stated intent within scope. A passing repro script for a
contrived or synthetic edge case outside the stated intent does not qualify for
**Act on**—route it to **Noted** or **Dismissed** with a reason. The owning lead acts as **"judge of the judges"** and may override out-of-scope,
contrived or unreachable edge-case, or discretionary reviewer pushback with a
logged rationale. Merge duplicate
claims, retain which models raised them and disagreements, and validate each
claim against actual code/design constraints. Reviewer agreement is not proof;
a single model can find the decisive defect. Reuse valid findings tied to
unchanged revisions, scope and environment; re-review affected claims instead of
restarting every panel after each repair.

Return intent, evidence identity/coverage and reviewer models, then **Act on**,
**Consider**, **Noted**, and **Dismissed** buckets, each with a reason and
supporting location/evidence. **Act on** holds only findings whose rerun confirmed the failure and whose
failure breaks the stated intent within scope, each with its command and output;
repros whose scenarios are contrived or outside the stated intent go to
**Noted** or **Dismissed**, and an unproven defect claim goes to **Consider**
with the run that would settle it. Include unresolved findings, any booted/overridden findings reported to the user
(what, why, confidence interval) and logged under `REVIEW_OVERRIDE` with lead
model, reviewer model, confidence interval, and T3 thread when available (omit
if none), the agreement map and limits of the review. Empty buckets and “no
findings” are valid. The caller keeps ownership of task scope, repair authority,
PRs, release versions and completion.
