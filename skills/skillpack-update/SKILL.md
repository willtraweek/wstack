---
name: skillpack-update
version: 1.1.0
description: Update the installed skillpack or manage its update preference. Reuse the existing installer safeguards; ordinary work continues while an optional update decision is pending.
triggers:
  - "update skillpack"
  - "upgrade skillpack"
  - "keep skillpack up to date"
  - "skillpack auto updates"
mutating: true
writes_pages: false
---

# Skillpack update

This is the public alias for wstack setup/update. Resolve this SKILL.md through
symlinks to the root containing `skillpack.json`; load
`skills/conventions/policy.md` and its selected host guidance once. Remote
consumers use the supplied revision-bound conventions capsule.

Read [the shared update flow](references/start.md) for installation resolution,
the four choices, and result handling. For a direct invocation, run `check --force`
instead of `session` so an explicit request bypasses the hourly cache, snooze, and
disabled checks. Show available updates using the commit count and short hashes.

Use the user's existing authorization: "update skillpack" authorizes `update`
once; "always keep skillpack up to date" authorizes `config auto` then `update`.
Otherwise offer the four choices when an update is available. If already current,
report that. For a bare `/skillpack-update` invocation or a question about automatic
updates, offer to enable them with `config auto`, even without new commits.
Do not claim auto-updates are enabled until the config command succeeds.

To stop automatic installation while keeping reminders, use `config ask`.
To stop both checks and reminders, use `config off`. To inspect the preference,
use `config`. These settings apply to this installation and persist across agents
and sessions. Setup and this alias share the existing consent file; never copy or
reset it to enable updates. Do not apply vendored upstream changes.
