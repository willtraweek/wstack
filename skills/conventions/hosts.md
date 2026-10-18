# Host capabilities

Use operations the current session actually exposes. Tool names below are
bindings, not requirements to install another host. Discover the current schemas
before calling tools. T3 Code is the primary host: read [t3-code.md](t3-code.md)
there. Provider model selection follows [models.md](models.md), and children get
the [scoped capsule](delegation.md).

## Outside T3 Code

| Host | Delegation/model discovery and isolation | Questions, scheduling and PR lifecycle | Own transcript and browser |
| --- | --- | --- | --- |
| Claude Code | Use the exposed native agent tool and its model schema. If worktree isolation is supported, name the base revision. A native model alias is not an arbitrary cross-provider model ID. Otherwise work directly or use an already configured host bridge. | Native question tool when available; plain text otherwise. Use only an existing scheduler when requested. Use the configured forge CLI/API for PRs; app linking/watch/unwatch are unsupported without an attached host service. | Use the exact session/subagent transcript identity supplied by the host. Browser via installed browser/MCP tools; no built-in browser assumed. |
| Codex | Use exposed native collaboration tools (`spawn_agent`, follow-up/status/interrupt operations) only for models they support. If a configured T3 bridge exists, it covers other catalog models. Without host isolation, a separate Git worktree needs an authorized child binding; a shell `cd` does not move the host thread. | `request_user_input` when exposed in the current mode, or async question tool/plain text. Only configured automation/scheduling is supported. Forge CLI/API for PRs; T3 linking/watch only with its bridge. | Use host-provided session identity/export; never select the newest rollout file. Use exposed browser tools or a documented project browser workflow. |
| Grok | Discover native tools and supported models in that session; no native delegation/isolation binding was verified here. In T3, use T3 delegation. Preserve Grok's X access for X research, checking that the selected session exposes it. | Native question tool/plain text. Scheduling and app PR lifecycle require a configured host service; otherwise report that limitation and use the forge for PR state. | Use scoped host transcript/export and exposed browser tools. If X or browser access is absent, report the missing coverage. |
| Muse | Discover session-native tools/models; standalone delegation/isolation was not verified. In T3, use its catalog and delegated tasks. | Native question tool/plain text. No standalone scheduling or app PR watcher verified; use configured host services/forge as available. | Use the session's transcript/export and browser tools; no filesystem transcript path or browser is assumed. |
| Antigravity | Discover exposed agent/model/workspace operations; standalone bindings were not verified. In T3, use its catalog and delegated tasks. | Native question tool/plain text; scheduler and PR lifecycle only when exposed by the host, with forge fallback for PR reads/writes. | Use the identified run's export and exposed browser tools; missing access is explicit. |
| Hermes | Discover installed delegation/model tools and their workspace support. No standalone bindings verified here. Use an authorized host bridge or direct bounded work when unavailable. | Native question tool/plain text; scheduling only through an existing exposed service. Forge CLI/API for PRs; no app watcher assumed. | Use only the identified run's transcript/export and installed browser tools. Do not assume other hosts' transcript paths. |
| GBrain MCP, no checkout | Skill discovery and revision-bound assets via [delivery.md](delivery.md). GBrain knowledge tools do not themselves provide agent delegation, a workspace or a model catalog; use the calling host's capabilities. | Questions, persistent scheduling and PR linking/watch belong to the calling host, not the skill server. If absent, return the precise dependency to the owner. | GBrain knowledge retrieval is not current-run transcript access. Use the calling host's own transcript/browser when available. |

Fallbacks do not turn missing required independent review, isolation or browser
verification into a passing result. Continue other useful work and return exact
missing coverage. Do not create cron jobs, substitute a top-level chat for a child,
or invent a transcript path to fill a capability gap. A scoped explicit request
to use another host/browser takes precedence over these defaults.

Verification scope (2026-10-18): T3's tool schemas and live model catalog were
inspected in a Codex-backed session. This session exposes Codex native collaboration
and question tools. Standalone provider bindings above are discovery/fallback
contracts, not claims of execution testing. Provider skill-registration search
paths are setup's concern; loading probes must verify the effective path/revision.
