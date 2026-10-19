# Bootstrap wstack

This runbook is displayed, never auto-executed. Use the actual durable install
clone path instead of `~/skillpack` below. Do not globally register a development
worktree. Setup requires Python 3.9+ and Git; helpers use Node or Bun.

1. New machine: `git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack`.
   Existing installation: `git -C ~/skillpack pull --ff-only`, then
   `git -C ~/skillpack submodule update --init --recursive`.
2. Run `python3 ~/skillpack/scripts/wstack-setup.py setup`, then
   `python3 ~/skillpack/scripts/wstack-setup.py doctor`.
   Setup preserves `$WSTACK_HOME` (default `~/.wstack`) preferences/history and
   records the designated source. `setup --adopt` deliberately changes it to a
   new same-repository regular clone on origin's default branch.
3. Resolve reported effective-name collisions explicitly. The known shape is
   `python3 ~/skillpack/scripts/wstack-setup.py cutover --replace "$HOME/.claude/skills/ship" --replace "$HOME/.codex/skills/gstack-ship"`.
   Select only the paths actually reported. Retain the printed `BACKUP` directory;
   unresolved collisions fail cutover. GStack's Claude `SessionStart` hook
   (`~/.claude/skills/gstack/bin/gstack-session-update`, configured in
   `~/.claude/settings.json`) re-renders its registrations, including `ship`.
   Start a fresh Claude session and rerun doctor before trusting the route.
   GStack's render set, a prefix install, or removing its `ship` is Will's decision.
4. Default links cover Claude Code, Codex and `~/.gemini/antigravity-cli/skills/`
   when Antigravity is present. Grok and Muse need no extra step for skill links:
   both read `~/.claude/skills/`; Grok needs Claude compatibility enabled, and
   Muse's higher-priority `~/.agents/skills` must have no shadowing registrations.
   Setup inspects these roots, plus Grok/Hermes roots, for collisions without
   adding native Grok/Hermes links or locks in provider roots. For custom targets,
   use a whitespace-separated `SKILLPACK_TARGETS` value with shell-quoted paths
   (for example `SKILLPACK_TARGETS="'/tmp/test skills'"`).
   For setup/cutover experiments, also isolate `WSTACK_HOME` or `HOME`.
5. Managed policy pointers default to `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`.
   Grok/Hermes instruction surfaces are opt-in through setup/instructions
   (see their `--help`); Muse/Antigravity global bindings are unsupported.
   Hermes users: configure the designated clone's `skills/` in `skills.external_dirs`
   in `~/.hermes/config.yaml`, then restart the gateway. Setup only reads this config.
6. On a GBrain host, deliberately configure `mcp.skills_dir` to the designated
   clone's `skills/` and enable `mcp.publish_skills` if desired; restart its server.
   Filesystem MCP serves entrypoint prose only. The v2 closure is declared but
   unpublished; do not claim remote shared-policy/helper delivery until tested.
7. Run `~/skillpack/scripts/link-skills.sh --install-hook` for post-pull relinking.
   wstack's shared bootstrap checks updates once per interactive session; leaves
   do not. `/skillpack-update` remains the explicit command. Choose **Always keep
   me up to date** only to opt in, or retain default reminders. Terminal equivalent:
   `python3 ~/skillpack/scripts/skillpack-update.py config auto`.
8. Start fresh sessions on two providers. Confirm the physical wstack/policy/ship
   paths and revision, scoped preferences and delegated capsule; check that an
   older GStack route or duplicate `ship` cannot win. Exercise representative
   work and rollback before calling the live migration complete.
   Run `gbrain skillpack doctor ~/skillpack` as a separate catalog check.

Rollback wiring with
`python3 "<install-root>/scripts/wstack-setup.py" rollback "<printed-BACKUP-directory>"`.
It refuses unexpected later edits and retains the backup. To restore source bytes
and pins too, preserve local Git work, read `restore_source.path`,
`restore_source.revision`, `restore_source.dependency_pins` and `dependency_pins`
from the receipt, then follow the exact Git sequence in [README](../README.md#explicit-cutover-and-rollback).
Detached recovery intentionally blocks automatic updates. `instructions remove`
separately removes managed pointers while retaining first-modification backups.
