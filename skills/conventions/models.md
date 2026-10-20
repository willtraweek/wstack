# Model roles

Choose only when delegation or research helps the task. Resolve each role against
the **live host catalog**, including configured custom models and restrictions:

1. Explicit task model/provider requests and restrictions.
2. `$WSTACK_HOME/config.json` → `model_roles` for that role.
3. The repo defaults below, then a suitable available host model.

| Role key | Repo default |
| --- | --- |
| `implementer` | For an ordinary Codex child, GPT-6.1-Sol (`gpt-6.1-sol`). Other providers inherit their host model. |
| `reviewer` | An independent context on a permitted model; no fixed provider or family. |
| `council_seat` | A permitted model suited to the seat. GPT-6-Astra is acceptable; no mandatory cast. |
| `researcher` | An available model with the required source/tool access; no fixed family. |
| `source_analyst` | A current high-reasoning Grok for non-trivial ingestion and longform coordination/chapter analysis; resolve model and highest available reasoning option from the live catalog. |
| `x_research` | A current high-reasoning Grok with actual X access; resolve model and highest available reasoning option from the live catalog. |

Until Will changes it, default delegated subagents to GPT-6.1-Sol (`gpt-6.1-sol`) or
Grok 4.7 (`grok-4.7`) where the host can run them, because they cost much less.
Never use any Google model, including Gemini (for example `gemini-4-argon-high` or
`gemini-3.8-flash-high`), in any role, alone or alongside another model. Use Claude
Fable models (for example `claude-fable-5-1`) only with Will's manual approval for
the task, and use Claude Opus (for example `claude-opus-5-5`) where Fable would
otherwise be chosen; a parent session already running on Fable is not that approval.
These rules take precedence over the role defaults and `inherit` above. Source:
Will's explicit instructions in the wstack ship run, 2026-10-19; scope: global. The
Google ban followed a Gemini Argon review that fabricated citations; the defaults
are for cost.

Optional local values are objects with `provider`, `model`, and `options`. `provider`
names a provider instance in the live catalog; omit it to use the current provider.
`model: "inherit"` means the parent model (omit the tool's model override).
`options` contains only option IDs/values the chosen host currently exposes. Example:

```json
{"model_roles":{"implementer":{"provider":"codex","model":"gpt-6.1-sol"},"council_seat":{"provider":"codex","model":"gpt-6-astra"}}}
```

Do not infer global effort, speed, budget or provider bans from an earlier task.
An explicit restriction applies at every resolution level. Never silently replace
an explicitly required unavailable model. Report the unavailable selection and
continue independent work; ask for a substitute only when needed and a user is
available. Under an unattended brief, return the precise missing coverage. For an
unavailable local/default preference, choose a suitable permitted available model
and record the substitution. Missing X access is a capability gap: ordinary web
research may cover other sources but must not be reported as X research.

Use the host operation in [hosts.md](hosts.md); a native tool's short model list
does not necessarily cover the host's configured models. Record the actual model
used with consequential delegated evidence. Model diversity can add coverage;
agreement alone is not validation.
