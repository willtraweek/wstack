# Skillpack update check

Updates run through two layers:

1. **Host `SessionStart` hooks** (Claude Code `~/.claude/settings.json` and Codex
   `~/.codex/hooks.json`, managed by `wstack-setup.py setup` / `hooks write|remove`)
   invoke `python3 "<skillpack-root>/scripts/wstack-setup.py" update hook` before
   turn 1. In `auto` mode, the hook runs synchronously under a short (~5s)
   wall-clock budget, always exits 0 (fail-open), and prints a single
   `wstack-update:` status line so the session knows the check already ran. In
   `ask` mode it exits silently with zero network I/O; in `off` mode it prints
   `wstack-update: disabled` with zero network I/O.
2. **In-session fallback** (the wstack bootstrap and every owned leaf skill's
   managed update-check preamble) runs `update session` once per interactive
   session when no `SessionStart` hook reported `wstack-update:` (covering
   Antigravity, Muse, Grok, Hermes and other hosts without hooks, plus `ask`
   mode prompts).

The skillpack-update skill owns explicit update requests directly. Skip this
flow in delegated/subagent runs and when merely reading, reviewing, or editing a
skill. If served over MCP without local filesystem access, continue the
requested workflow; updates run on the machine that owns the checkout.

Resolve the invoking `SKILL.md` through symlinks, then find its enclosing skillpack
checkout (the root containing `skillpack.json` and `scripts/wstack-setup.py`).
Use that root, **not the task's current working directory** or a guessed install.
If no such local installation exists, skip the check. Substitute its absolute
path for `<skillpack-root>` below; quote paths, including paths with spaces.

```bash
python3 "<skillpack-root>/scripts/wstack-setup.py" update session
```

The helper prints JSON. In `auto` mode, `session` installs available updates using
the saved consent. In default `ask` mode it checks without installing. The check
is cached for one hour. No idle background daemon runs.

For `UPDATE_AVAILABLE`, ask once using the host's question tool or plain text:
"skillpack has {commits} new commit(s), {current short hash} → {latest short hash}.
How would you like to update?"

- **Update now** → run `update`; keep the existing preference.
- **Always keep me up to date** → run `config auto`, then `update`. Explain that
  future updates install automatically via the Claude Code/Codex `SessionStart`
  hooks and the once-per-session leaf-skill fallback on other hosts, with checks
  cached for one hour.
- **Not now** → run `snooze`. Report its duration (24h, then 48h, then 7 days).
- **Never ask again** → run `config off`. Mention `/skillpack-update` can re-enable.

Each command uses the same `python3 "<skillpack-root>/scripts/wstack-setup.py" update`
prefix. The previous `scripts/skillpack-update.py` command remains an equivalent
alias with the same saved consent, cache, lock and recovery under the install
clone's `.git/skillpack-update/`; no preference migration is needed.
Save a preference only after the user chooses it; an unanswered prompt
does not authorize an update. Continue independent task work while awaiting an
answer. If the host cannot leave a question pending, defer this optional decision
and continue the original task; never turn it into a final blocking question.
Do not ask again within the same session. If the user already authorized
one of these choices, execute it directly.

- `UPDATED`: report the short previous/latest hashes and any `warnings` or
  `wiring_status: COLLISIONS`; a completed update may still need collision repair.
  Re-read the invoking skill from disk before continuing, because its instructions may have changed. New
  skill discovery may need a new agent session.
- `UP_TO_DATE`, `DISABLED`, `SNOOZED`, `SKIPPED`, `BUSY`: continue quietly.
- `BLOCKED`, `ERROR`, `UPDATE_INCOMPLETE`: briefly report the reason/recovery once,
  then continue the original task. Never describe a failed check as up to date.
  An incomplete update may have advanced Git; it has not been rolled back.

The updater refuses local edits, local commits that cannot fast-forward, detached
HEADs, linked development worktrees, and branches other than origin's default.
Preserve that refusal; never stash, reset, change branches, or force an update to
make an automatic check succeed. It updates improve to the revision pinned by
skillpack, and never runs `sync-vendored-skills.ts apply` or submodule `--remote`.
