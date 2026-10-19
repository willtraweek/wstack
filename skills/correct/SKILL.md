---
name: correct
version: 0.1.1
description: Turn a supported recurring mistake into a scoped structural fix or check, and prove it catches the old failure. Use to enforce an accepted correction in a repository; use reflect to explore lessons before deciding what to change.
triggers:
  - "enforce this correction"
  - "stop agents repeating this mistake"
  - "make this rule enforceable"
  - "prove the check catches the old failure"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/correct
  notes: Owned scoped enforcement and negative controls; judgment lessons stay examples instead of universal rules.
---

# Correct

Make the supported failure harder to repeat, within the authorized repository
and task. A current explicit correction can justify a fix without waiting for it
to recur. Do not launch a repository-wide cleanup after every correction.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and applicable guidance in
`skills/conventions/hosts.md`; remote consumers use revision-bound delivered
assets. Keep human authority and preference scope intact. An inferred rule stays
an inactive proposal; a task-specific preference cannot become universal policy.

Read the correction, concrete failure, affected callers and existing rules/checks.
Use related commits, reverts or review comments as evidence of behavior, not of
human adoption. Group only supported instances of the same failure. State the
intended invariant, scope and examples that must remain allowed before choosing
enforcement. If the desired behavior is unresolved, return the precise proposal
instead of encoding a guess.

Choose the highest useful level: one owner/interface that removes invalid paths;
types that actually exclude invalid states; lint/runtime validation with an
actionable error; then behavior tests. Prefer an existing check to a new tool.
Load [encode lessons in structure](../conventions/principles/encode-lessons-in-structure.md) for
the boundary between enforceable invariants and judgment. Do not rewrite unrelated
architecture, remove valid public paths or impose blanket exception approval.

Prove the selected check rejects the historical bad behavior (or a faithful
minimal reproducer), then passes the repair and representative allowed behavior.
Keep destructive failing variants in temporary copies; do not restore old bugs
in a shared working tree. Record the commands, evidence identity and actual
outcomes. Where CI exists, wire/run the same maintained check there; unrun CI is
pending, not a pass. A build alone does not prove the correction.

Maintain a compact table in the repository's existing guidance or nearest owned
reference; avoid adding competing instruction files:

| Rule and scope | Failure evidence | Enforcement location / command | Old failure rejected | Allowed behavior passes |
| --- | --- | --- | --- | --- |
| Supported invariant | Reproducer or source pointer | Interface, type, lint, runtime check or test | Actual result and revision | Actual result and revision |

For a judgment call, name its scoped example and mark enforcement as judgment;
do not claim it is impossible to repeat. Remove redundant admonitions when a
structural check makes them unnecessary, retaining the useful rule-to-enforcement
index. Return the classes repaired, level chosen and why higher levels did not
fit, checks run and remaining limits. Reuse `show-me-your-work` for a substantial
trail; do not file external backlog or start ship without that scope.
