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

When `ship` owns landing for a stack, the single topology owner lands layers
strictly bottom-to-top: merge the base-targeted bottom PR directly for its
verified head (or through a repo-required merge queue bound to that head; never
carry-forward auto-merge) once its merge gate passes, retarget the next layer
onto the repository base, rebase and reconcile mechanical version/changelog
conflicts, verify invalidated checks/reviews, and continue up the chain. Stop
at the first blocked layer, unwatch and report per-link status and exact
outstanding conditions. When a parent workflow owns landing or a no-merge limit
applies (`full-stop`, draft-only, or explicit no-merge), do not merge, retarget
or arm auto-merge; return the dependency-ordered chain with per-link readiness
and exact outstanding conditions.
