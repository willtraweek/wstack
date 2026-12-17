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
- Required evidence/artifacts and final format: `RESULT.md` under 200 words with
  files, exact gate receipt/log path, risks, decisions, actual model and revision.
  Workers pass the repo's fast/affected gate before returning; targeted tests
  alone are insufficient. A blocker is explicit, never a false pass.
- Start every child with a fresh context window, never a fork of the parent
  conversation. Some hosts fork by default; a forked child inherits the parent's
  context and conclusions, which defeats independent review and research.
- Select the latest GPT Astra (`gpt-astra`, from [models.toml](models.toml)) for
  every seat unless Will names another model, with these explicit exceptions:
  `x_research` uses latest Grok; `hill-climb` implementers follow
  `hill_climb.default_implementer` in `models.toml` (parent spawns subagents of
  its own type/model by default, offering `hill_climb.openai_implementer_option`
  at intake); every code review must use a reviewer from a different model
  family than the author (latest `gpt-astra` for non-OpenAI authors; the latest
  Claude Opus for OpenAI authors). For `ship`, also send a separate review
  to the Gemini Neon council roster member.
  `interrogate` reviewers, `auto-council` seats and `hill-climb` judges use the
  council roster. Follow [models](models.md). Carry
  the full-gate attempt count and remaining budget;
  the owner commissions gates in workers and never executes one itself.

Compact inline policy capsule (fill in task-specific authority and decisions):

> Complete the assigned scope using known answers and supported routine decisions.
> Follow the host hierarchy and explicit task limits; inherit the parent's scoped
> authorization, with no new external authority or redundant approval gates.
> Return evidence or artifacts to the parent. Do not restart global routing,
> re-ask settled decisions, start a competing PR/release, or turn a helper call
> into a user interview. Verify material claims; label missing coverage honestly.
> Repeat useful work within the shared gate budget; never reset it in a child.
> Keep source facts, inference and accepted preferences distinct. Inferred standing
> preferences remain inactive proposals. Preserve requested dialogue, alternatives
> and neutral source scope when those are part of the assignment.

For a new independent review round, send the original brief, prior findings,
responses and unresolved objections together—except for `hill-climb` blind
scoring rounds, which send only current evidence, the fixed rubric and an
optional neutral change summary (never prior findings, peer scores or target
scores; see `hill-climb`'s scoring protocol). Use the host's task
lifecycle from [hosts.md](hosts.md). Reuse a live child only when its process
or workspace state is needed and that host supports it; do not launch duplicate
work after a timeout.
The parent validates the returned evidence and diff before claiming completion.
