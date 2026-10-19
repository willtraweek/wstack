# Portable skill authoring

Adapted from Lauren Tan's [PStack authoring playbook](https://github.com/cursor/plugins/blob/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/poteto-mode/playbooks/authoring-a-skill.md), MIT; see [LICENSE.md](LICENSE.md).

Use when the workflow should become a reusable skill or an existing skill needs
revision. Own the skill's voice; no built-in authoring tool is required.

- Define the result and invocation boundary before adding procedure. Descriptions
  should let an agent choose the skill without opening it. Add negative routing
  examples where a neighboring skill would be a plausible wrong choice.
- Inspect the target repository's skill format and existing resources. Preserve
  deliberate invariants and upstream attribution. Keep only instructions that
  change a decision; point to structural sources rather than copying them.
- Keep the front door small. Put substantial conditional mechanics in references
  linked with when to read them. Use shared policy and host capabilities instead
  of per-skill model defaults, tools, installation paths or transcript guesses.
- Give deterministic, repeated transformations a small local helper only when it
  has a concrete consumer. Choose checks that exercise behavior; do not turn
  subjective wording edits into mirrored tests.
- Validate frontmatter, resource paths, invocation metadata and routing examples.
  For behavior changes, verify a realistic input and the important exception.
  Record what was actually checked and any missing capability.

An advisory authoring request returns a spec or draft with design choices and
validation notes. It does not implement the proposed automation, create a PR,
register a skill, publish it or start a recurring job. If the task already
includes implementation, do that scoped work; use `ship` only when PR preparation
is part of the authorized result.
