---
name: automate-me
version: 0.1.2
description: Update the instructions agents follow from your actual words and working preferences. Use to refresh working conventions or capture a change in how you want agents to work, while preserving rules that still apply.
triggers:
  - "refresh my working conventions"
  - "update how agents work with me"
  - "capture my working preferences"
  - "revise my agent conventions"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/automate-me
  notes: Owned evidence-to-policy refresh; preserves scoped human authority without a questionnaire, new mode, or history-mining campaign.
---

# Automate me

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Produce a small, evidence-backed change to the conventions agents follow. This
is a requested refresh, not intake before ordinary work. A requested recurring-work
spec (triggers, inputs, outputs, exceptions) is written here from known context,
without a compulsory interview or silent implementation; scheduling uses the host's
own scheduler when asked.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and the applicable guidance in
`skills/conventions/hosts.md`; remote consumers need the same revision's delivered
assets. Keep one common policy source. Use `show-me-your-work` and the existing
state helper only when a substantial refresh needs a recoverable record.

Read current instructions, existing policy, deliberate local overrides and
relevant supplied research first. Reuse known answers. Search scoped host history
and GBrain only for consequential missing evidence or conflicts; read the source
behind a summary. Record unavailable access instead of broadening into unrelated
workspaces. No fixed questionnaire, compulsory fan-out or recurring full-history
mining is required.

Use the [evidence ledger](references/evidence.md) to distinguish human instruction,
observed configuration and inference. Deduplicate by original exchange, not by
memory page count. A copied prompt, commit or agent summary cannot establish
human adoption. Trace a claimed standing preference to the human's words and
context; include counterexamples that change its scope. Reject a false docs-skip
memory rather than allowing a narrow review waiver to erase ship's docs audit.

Propose the smallest delta to `skills/conventions/policy.md` that preserves
unaffected conventions. Deliberate machine-local overrides belong in the existing
preferences file using the policy's Status / Preference / Source / Scope / Date
format; do not copy private preferences into shared policy. Keep host/model
mechanics in their existing owners. Do not create another mode skill or store.

Explicit current preferences and deliberate user edits already have authority
within their scope: apply them to the current work without asking again. Persist
them when the request covers updating that destination. New inferred standing
rules remain inactive `Status: proposal` until human adoption is evidenced. A
material unresolved conflict may need one focused question; present the evidence
and a recommendation while continuing independent work. If questions are barred,
leave that delta unresolved and complete the supported changes.

Return the proposed/applied delta, source pointers and scope, rejected claims,
and any unresolved proposal. State which files changed and which claims lack
primary evidence. Do not publish, file tickets or start ship as a side effect.
