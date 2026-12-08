# Model roles

The structured model catalog lives in [models.toml](models.toml) so edits stay
in one file; this file owns the policy, provenance and restrictions. Every
model selector resolves to the **latest** version of that model family in the
live host catalog (Will's rule, 2026-11-23; scope: global)—never pin stale
version numbers when a newer release of the same family is available, except
where Will explicitly pins a release (currently `gpt-6.1-sol` for Sol code
reviews below).

All subagents default to the latest GPT Sol (`gpt-sol`), including
skill-spawned researchers and source analysts, unless Will names another model.
Non-OpenAI-authored code reviews using Sol (`reviewer_non_openai` and
`sol-loop`) are explicitly pinned to **GPT-6.1 Sol (`gpt-6.1-sol`)** instead of
GPT-6.2 Sol (Will's rule, 2026-12-08, in response to GBrain
`software/theo-stop-trusting-gpt-6-2`; scope: global review). OpenAI-authored
code reviews use the latest
Claude Opus (`claude-opus`) instead so every review is cross-family (Will's
rule, 2026-11-21; scope: global review). X/Twitter research (`x_research`,
including `look-at-this-tweet`) uses the latest Grok (`grok`, with actual X
access; unified by Will on 2026-11-23). Source: Will's explicit Oct 20 review,
2026-10-20; moved to resolve latest across the board on 2026-11-23; scope:
global. `interrogate` reviewers, `auto-council` seats and `hill-climb` judges
use the council roster below instead. Resolve every selection against the live
host catalog, including configured custom models, supported options and
restrictions.

| Role key | Default (latest in live catalog) |
| --- | --- |
| `implementer` | `gpt-sol` (latest GPT Sol) |
| `reviewer` | `gpt-6.1-sol` (pinned GPT-6.1 Sol, not 6.2) or latest `gpt-astra` for non-OpenAI authors, `claude-opus` (latest Claude Opus) for OpenAI authors, independent context; `interrogate` draws from the council roster |
| `council_seat` | council roster, led by `gpt-astra` (latest GPT Astra) |
| `researcher` | `gpt-sol` (latest GPT Sol) |
| `source_analyst` | `gpt-sol` (latest GPT Sol) |
| `x_research` | `grok` (latest Grok, with actual X access; covers X research and `look-at-this-tweet`) |

`$WSTACK_HOME/config.json` → `model_roles` may select provider/options; it cannot
replace this model default without Will naming the alternative. Values are
objects with `provider`, `model` and `options`; omit `provider` for the current
provider and use only live option IDs/values. `model: "inherit"` is valid only
when the parent's actual model matches the required selection (or when a skill's
explicit contract—such as `hill-climb`'s same-type implementer default—calls for
parent-type subagents). Otherwise pass the required model explicitly; never fall
back to an arbitrary host model.

Never use any Google model, including Gemini, in any role, alone or alongside
another model, except the latest Gemini Neon (`gemini-neon`) as a council roster
member (below). That includes Gemini Argon and anything else served through
Antigravity. Use Claude Fable only with Will's manual approval for the task; a
parent already on Fable is not approval. When Will authorizes another model
choice for which Fable would otherwise be selected, use the latest Claude Opus
instead. These restrictions remain from Will's 2026-10-19 ship instructions
(scope: global); the Oct 20 default replaces the earlier Grok and role-specific
defaults.

The council roster is one strong model from each of five providers (each
resolved to its latest release in [models.toml](models.toml)): latest GPT Astra
(`gpt-astra`), latest Claude Opus (`claude-opus`), latest Muse Wonder Full
(`muse-wonder-full`), latest Grok (`grok`) and latest Gemini Neon
(`gemini-neon`, served through Antigravity), unless Will names others.
Astra takes Sol's place here, and Muse Wonder Full is the only Muse model for
this roster. `council` uses all five, which overrides the three-delegate default
in its text. `interrogate` reviewers, `auto-council` seats and `hill-climb`
judges draw from it, starting with Astra and spreading further seats across the
other four. Always choose at least one reviewer from a different model family
than the model that wrote the changes (Will's rule, 2026-11-21; scope: global
review): for a single-seat review (`ship` default or 1-seat `interrogate`), use
pinned `gpt-6.1-sol` (via `sol-loop` or `reviewer_non_openai`, never
`gpt-6.2-sol`) or latest `gpt-astra` when a non-OpenAI model authored the
changes, and latest `claude-opus` when an OpenAI model authored the changes; if multiple families authored the changes, pick a roster family that
did not author the primary behavior change or escalate to multi-seat review.
Will agreed to that use and confirmed the first four members on 2026-10-26
(scope: council, interrogate, auto-council). Will added Neon as a full, scored
member on 2026-11-20, after it held a weighted seat in his 19 Nov catalog-ops
audit: its findings and score count like any other member's. Neon is the only
Google model allowed, and only in this roster. If Antigravity cannot open a Neon
session, report the gap rather than substituting.

`look-at-this-tweet` and all other Twitter/X research use `x_research` (latest
Grok, the roster model with X access) unless Will names another model (Will's
repeated instruction "have grok look at this tweet", 2026-10-18 to 2026-11-03,
unified with `x_research` on 2026-11-23).

Never silently replace an unavailable selection. Report it, continue independent
work and ask for a substitute only if needed; an unattended worker returns the
precise missing coverage. Missing X access is a capability gap: ordinary web
research must not be reported as X research. Do not infer effort, speed, budget
or new provider bans from an earlier task.

Use the host operation in [hosts.md](hosts.md); a native tool's short model list
does not necessarily cover configured host models. Record the actual model with
consequential delegated evidence. Agreement alone is not validation.
