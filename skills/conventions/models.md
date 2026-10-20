# Model roles

All subagents default to GPT-6.1-sol (`gpt-6.1-sol`), including skill-spawned
reviewers, council seats, researchers, source analysts and X researchers, unless
Will names another model. Source: Will's explicit Oct 20 review, 2026-10-20;
scope: global. Resolve the selection against the live host catalog, including
configured custom models, supported options and restrictions.

| Role key | Default |
| --- | --- |
| `implementer` | `gpt-6.1-sol` |
| `reviewer` | `gpt-6.1-sol`, independent context |
| `council_seat` | `gpt-6.1-sol` |
| `researcher` | `gpt-6.1-sol` |
| `source_analyst` | `gpt-6.1-sol` |
| `x_research` | `gpt-6.1-sol`, with actual X access |

`$WSTACK_HOME/config.json` → `model_roles` may select provider/options; it cannot
replace this model default without Will naming the alternative. Values are
objects with `provider`, `model` and `options`; omit `provider` for the current
provider and use only live option IDs/values. `model: "inherit"` is valid only
when the parent's actual model matches the required selection. Otherwise pass
the required model explicitly; never fall back to an arbitrary host model.

Never use any Google model, including Gemini, in any role, alone or alongside
another model. Use Claude Fable only with Will's manual approval for the task;
a parent already on Fable is not approval. When Will authorizes another model
choice for which Fable would otherwise be selected, use Claude Opus instead.
These restrictions remain from Will's 2026-10-19 ship instructions (scope:
global); the Oct 20 default replaces the earlier Grok and role-specific defaults.

Never silently replace an unavailable selection. Report it, continue independent
work and ask for a substitute only if needed; an unattended worker returns the
precise missing coverage. Missing X access is a capability gap: ordinary web
research must not be reported as X research. Do not infer effort, speed, budget
or new provider bans from an earlier task.

Use the host operation in [hosts.md](hosts.md); a native tool's short model list
does not necessarily cover configured host models. Record the actual model with
consequential delegated evidence. Agreement alone is not validation.
