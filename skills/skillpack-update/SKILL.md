---
name: skillpack-update
version: 1.0.0
description: Update the installed skillpack and manage its automatic-update preference. Use for "update skillpack", "keep skillpack up to date", or changing skillpack update reminders.
triggers:
  - "update skillpack"
  - "upgrade skillpack"
  - "keep skillpack up to date"
  - "skillpack auto updates"
mutating: true
writes_pages: false
---

# Skillpack update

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
and sessions. Do not edit gstack's settings or apply vendored upstream changes.
