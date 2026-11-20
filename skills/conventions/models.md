# Model roles

All subagents default to GPT-6.2-sol (`gpt-6.2-sol`), including skill-spawned
reviewers, researchers, source analysts and X researchers, unless
Will names another model. Source: Will's explicit Oct 20 review, 2026-10-20,
moved from 6.1 to 6.2 at Will's request on 2026-11-20; scope: global. `interrogate` reviewers and `auto-council` seats use the council
roster below instead. Resolve the selection against the live host catalog,
including configured custom models, supported options and restrictions.

| Role key | Default |
| --- | --- |
| `implementer` | `gpt-6.2-sol` |
| `reviewer` | `gpt-6.2-sol`, independent context; `interrogate` draws from the council roster |
| `council_seat` | council roster, led by `gpt-6-astra` |
| `researcher` | `gpt-6.2-sol` |
| `source_analyst` | `gpt-6.2-sol` |
| `x_research` | `gpt-6.2-sol`, with actual X access |

`$WSTACK_HOME/config.json` → `model_roles` may select provider/options; it cannot
replace this model default without Will naming the alternative. Values are
objects with `provider`, `model` and `options`; omit `provider` for the current
provider and use only live option IDs/values. `model: "inherit"` is valid only
when the parent's actual model matches the required selection. Otherwise pass
the required model explicitly; never fall back to an arbitrary host model.

Never use any Google model, including Gemini, in any role, alone or alongside
another model, except Gemini 4 Neon as a council roster member (below). That
includes Gemini 4 Argon and anything else served through Antigravity. Use Claude Fable only with Will's manual approval for the task;
a parent already on Fable is not approval. When Will authorizes another model
choice for which Fable would otherwise be selected, use Claude Opus instead.
These restrictions remain from Will's 2026-10-19 ship instructions (scope:
global); the Oct 20 default replaces the earlier Grok and role-specific defaults.
The Argon exception: `council` may seat Gemini 4 Argon as a read-only guest
whose score is ignored, only to record its mistakes under `GEMINI_FLUB`; it is
never a member or a replacement (Will, 2026-10-26; scope: council).

The council roster is one strong model from each of five providers: GPT Astra
(`gpt-6-astra`), the latest Claude Opus, Muse Wonder Full
(`muse-wonder-full-1.0`), Grok 4.7 (`grok-4.7`) and Gemini 4 Neon
(`gemini-4-neon`, served through Antigravity), unless Will names others.
Astra takes Sol's place here, and Muse Wonder Full is the only Muse model for this
roster. `council` uses all five, which overrides the three-delegate default in its
text. `interrogate` reviewers and `auto-council` seats draw from it, starting with
Astra and spreading further seats across the other four. Will agreed to that use
and confirmed the first four members on 2026-10-26 (scope: council, interrogate,
auto-council). Will added Neon as a full, scored member on 2026-11-20, after it
held a weighted seat in his 19 Nov catalog-ops audit: its findings and score count
like any other member's. Neon is the only Google model allowed outside the Argon
guest seat, and only in this roster; Argon stays a read-only guest. If Antigravity
cannot open a Neon session, report the gap rather than substituting.

`look-at-this-tweet` reads X through Grok 4.7, the roster model with X access,
unless Will names another model (Will's repeated instruction "have grok look at
this tweet", 2026-10-18 to 2026-11-03; scope: look-at-this-tweet).

Never silently replace an unavailable selection. Report it, continue independent
work and ask for a substitute only if needed; an unattended worker returns the
precise missing coverage. Missing X access is a capability gap: ordinary web
research must not be reported as X research. Do not infer effort, speed, budget
or new provider bans from an earlier task.

Use the host operation in [hosts.md](hosts.md); a native tool's short model list
does not necessarily cover configured host models. Record the actual model with
consequential delegated evidence. Agreement alone is not validation.
