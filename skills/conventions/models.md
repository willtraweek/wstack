# Model roles

The structured model catalog lives in [models.toml](models.toml) so edits stay
in one file; this file owns the policy, provenance and restrictions. Every
model selector resolves to the **latest** version of that model family in the
live host catalog (Will's rule, 2026-11-23; scope: global)—never pin stale
version numbers when a newer release of the same family is available.

All subagents default to the latest GPT Astra (`gpt-astra`), including
skill-spawned researchers, source analysts, implementers, and non-OpenAI-authored
code reviews (`reviewer_non_openai`), unless Will names another
model (Will's rule, 2026-12-12, replacing GPT Sol everywhere and superseding the
2026-12-08 `gpt-6.1-sol` review pin; scope: global). OpenAI-authored
code reviews use the latest
Claude Opus (`claude-opus`) instead so every review is cross-family (Will's
rule, 2026-11-21; scope: global review). X/Twitter research (`x_research`,
including `look-at-this-tweet`) uses the latest Grok (`grok`, with actual X
access; unified by Will on 2026-11-23). Source: Will's explicit Oct 20 review,
2026-10-20; moved to resolve latest across the board on 2026-11-23; replaced Sol
with GPT Astra everywhere on 2026-12-12; scope: global. `interrogate` reviewers,
`auto-council` seats and `hill-climb` judges
use the council roster below instead. Resolve every selection against the live
host catalog, including configured custom models, supported options and
restrictions.

| Role key | Default (latest in live catalog) |
| --- | --- |
| `implementer` | `gpt-astra` (latest GPT Astra) |
| `reviewer` | `gpt-astra` (latest GPT Astra) for non-OpenAI authors, `claude-opus` (latest Claude Opus) for OpenAI authors, independent context; `interrogate` draws from the council roster |
| `ship_additional_reviewer` | `gemini-neon` (latest Gemini Neon from the council roster, via Antigravity) |
| `council_seat` | council roster, led by `gpt-astra` (latest GPT Astra) |
| `researcher` | `gpt-astra` (latest GPT Astra) |
| `source_analyst` | `gpt-astra` (latest GPT Astra) |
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
member (below), including its required `ship` review. That includes Gemini Argon and anything else served through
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
GPT Astra leads the council roster (reaffirmed by Will on 2026-12-12 alongside
replacing Sol everywhere), and Muse Wonder Full is the only Muse model for
this roster. `council` uses all five, which overrides the three-delegate default
in its text. `interrogate` reviewers, `auto-council` seats and `hill-climb`
judges draw from it, starting with Astra and spreading further seats across the
other four. Always choose at least one reviewer from a different model family
than the model that wrote the changes (Will's rule, 2026-11-21; scope: global
review): for the primary `ship` reviewer or a 1-seat `interrogate`, use
latest `gpt-astra` (`reviewer_non_openai`) when a non-OpenAI
model authored the changes, and latest `claude-opus` when an OpenAI model
authored the changes; if multiple families authored the changes, pick a roster
family that did not author the primary behavior change or escalate to
multi-seat review. Reserve Neon for the separate second seat in `ship`.

Will confirmed the first four members on 2026-10-26
(scope: council, interrogate, auto-council). Will added Neon as a full, scored
member on 2026-11-20, after it held a weighted seat in his 19 Nov catalog-ops
audit: its findings and score count like any other member's. Neon is the only
Google model allowed, and only in this roster. If Antigravity cannot open a Neon
session, report the gap rather than substituting.

Will requires `ship` to include the Neon roster member alongside the primary
reviewer (2026-12-17, scope limited to `ship` and its callers). Both reviews
are required even without a full council. The primary reviewer must still
come from a different family than the author.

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
