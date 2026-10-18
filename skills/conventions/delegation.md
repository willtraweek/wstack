# Scoped delegate brief

The parent owns the task, routing and final handoff. Assume a child cannot see
the parent's conversation. Supply a capsule containing:

- The requested result, scope, allowed actions and return boundary. Name files or
  outputs the child owns, read-only areas, and any forbidden side effects.
- Known answers, accepted decisions, applicable user-set limits, current findings
  and unresolved objections. Give the relevant base/head or working-diff identity,
  workspace and evidence pointers; file pointers work only when the child can read them.
- For local children, the resolved `skills/conventions/policy.md` absolute path
  and source Git revision (plus relevant dirty changes). Tell them to read it;
  do not assume inheritance or select another installed copy by recency.
- For remote or other-provider children, inline the scoped common-policy capsule
  below and any applicable deliberate preferences, with their source, scope and
  date. Alternatively deliver the declared GBrain assets at the exact fetched
  skill revision using [delivery.md](delivery.md). No local path substitutes for
  remote delivery. Never include credentials or unrelated private history.
- The required evidence/artifacts and final response format, including actual
  checks, limitations, model used and enough revision identity to evaluate reuse.

Compact inline policy capsule (fill in task-specific authority and decisions):

> Complete the assigned scope using known answers and supported routine decisions.
> Follow the host hierarchy and explicit task limits; inherit the parent's scoped
> authorization, with no new external authority or redundant approval gates.
> Return evidence or artifacts to the parent. Do not restart global routing,
> re-ask settled decisions, start a competing PR/release, or turn a helper call
> into a user interview. Verify material claims; label missing coverage honestly.
> Repeat work for changed evidence or a useful next hypothesis, not a cycle count.
> Keep source facts, inference and accepted preferences distinct. Inferred standing
> preferences remain inactive proposals. Preserve requested dialogue, alternatives
> and neutral source scope when those are part of the assignment.

For a new independent review round, send the original brief, prior findings,
responses and unresolved objections together. Use the host's task lifecycle from
[hosts.md](hosts.md). Reuse a live child only when its process or workspace state
is needed and that host supports it; do not launch duplicate work after a timeout.
The parent validates the returned evidence and diff before claiming completion.
