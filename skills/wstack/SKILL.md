---
name: wstack
version: 0.1.3
description: Apply shared working conventions and route a task to its owning capability. Use for wstack, workflow selection, or help finding the right skill.
triggers:
  - "use wstack"
  - "/wstack"
  - "wstack help"
  - "which wstack skill"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Will Traweek; adapted from Lauren Tan
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/poteto-mode
  notes: Owned replacement of poteto-mode and poteto-help; scoped delegation replaces poteto-agent. MIT attribution retained in LICENSE.md.
---

# wstack

One task owner carries authorized work to a useful handoff. Load the common policy,
choose a useful capability, and retain the task's scope and known decisions.

## Load and bootstrap

For a local installation, resolve this `SKILL.md` through symlinks and walk its real
ancestors to the root containing `skillpack.json` and `scripts/skillpack-update.py`.
Resolve every repo path below from that root. Hosts register skill directories
individually, so lexical sibling paths from a registration may not exist. Do not
assume the working directory or `~/skillpack` is the installation.

Read `skills/conventions/policy.md`, then applicable deliberate preferences at
`$WSTACK_HOME/preferences.md` (default `~/.wstack/preferences.md`) if present.
Apply its source/scope/date and inactive-proposal rules. Missing optional local
context does not block a leaf skill's outcome contract.

Once per **interactive session**—unless a `SessionStart` hook already reported
`wstack-update:`—follow the existing
[update procedure](../skillpack-update/references/start.md) in full, using the
resolved root's `skills/skillpack-update/references/start.md`:

```bash
python3 "<skillpack-root>/scripts/wstack-setup.py" update session
```

That reference owns saved consent, update choices, caching and refusal/recovery.
Claude Code and Codex run `wstack-setup.py update hook` automatically at session
start; leaf skills carry a thin fallback check for hosts without a `SessionStart`
hook. Remember a completed session check so it runs at most once per session.
Skip it for delegated/subagent runs, MCP-only consumers, and when merely reading,
reviewing or editing skills. If updated, re-read this entrypoint and loaded policy
before continuing. An optional update question does not block the task.

## Route and return

Use [references/capability-map.md](references/capability-map.md) for routing and
overlap boundaries; [references/capabilities.json](references/capabilities.json)
is the authoritative availability/ownership map. Load only relevant procedures.
Help comes from that map (locally, `node "<skillpack-root>/skills/wstack/scripts/help.mjs"`).
Every capability currently listed is available. Simple work needs no new
workflow. An existing parent keeps ownership when it calls a helper.

Use `figure-it-out` for repairs, `how` for code questions, `architect` for
unsettled designs or compared artifacts, and `look-at-this-tweet` for an X link. `ship` owns PR
completion, including `interrogate`, verification, docs and release preparation;
`technical-writing` owns standalone docs. Reuse project checks before creating
verification skills. `recall` recovers context; `show-me-your-work` preserves it.
The map covers the remaining specialists and helper return boundaries. GStack
is retired; missing replacement outcomes stay explicit rather than invoking it.

For host operations, read `skills/conventions/hosts.md` once and its applicable
binding. Resolve model roles only when needed. Send the scoped capsule from
`skills/conventions/delegation.md` to children; they return evidence/artifacts,
without restarting routing or owning a competing PR or release.

## How policy loads

- Local sessions: setup's thin managed provider-instruction reference points to
  this entrypoint in the designated install clone. Verify the real path/revision;
  installing a link alone does not prove loading.
- Delegated children: the parent supplies the scoped policy capsule and relevant
  decisions, even when the provider differs.
- Remote GBrain: follow `skills/conventions/delivery.md`. Fetch the declared
  convention assets at the exact skill revision; sibling links are not delivery.
  If unavailable, report missing personal-policy coverage, preserve the task's
  supplied authority and continue independently usable leaf contracts.
