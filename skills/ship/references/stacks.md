# Optional stacks

Adapted from PStack's autopilot-stack, MIT © 2026 Lauren Tan (see ../LICENSE.md).

Use a stack when requested or necessary for the task's dependency structure, not
as a mandatory PR-size exercise. One topology owner coordinates the branches and
bases. Independent work targets the repository base; dependent work targets its
parent branch. Native workspace/tasks own isolation and lifecycle.

Only the PR next to merge bumps VERSION or equivalent numeric sources; other
layers write under `## Unreleased`. Do not re-bump after a base merge. Resolve
VERSION/CHANGELOG conflicts mechanically using scripts/current Git, without
re-review for those conflicts alone.

Record each link's head, intended parent, release intent and evidence. Review each
actual base-to-head diff and validate lower-link changes against affected upper
links. A rebase or parent change needs comparison of content and dependencies,
not automatic acceptance because a patch ID matches. Reuse unaffected evidence;
rerun invalidated checks/reviews. Link every layer to the host thread.

Return the dependency-ordered chain with per-link readiness and exact outstanding
conditions. Do not merge, retarget after landing, or arm auto-merge as part of ship.
Landing needs its own scope and a single coordinated owner.
