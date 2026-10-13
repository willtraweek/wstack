# Bootstrap: wiring this skillpack on a machine

This runbook is displayed, never auto-executed. Walk it deliberately.

0. Prerequisite: gstack installed (`~/.claude/skills/gstack`, `./setup`). This pack is a gstack
   companion; see `docs/WORKFLOW.md` for which skill to use when.
1. Clone (with the improve submodule): `git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack`
2. Hermes: set `skills.external_dirs: [/Users/<you>/skillpack/skills]` in `~/.hermes/config.yaml`,
   then restart the Hermes gateway.
3. gbrain (brain host only): `gbrain config set mcp.skills_dir ~/skillpack/skills` and confirm
   `mcp.publish_skills` is `true`; restart `gbrain serve --http`.
4. Claude Code / Codex / Antigravity: `~/skillpack/scripts/link-skills.sh` (symlinks every manifest skill into
   `~/.claude/skills/`, `~/.codex/skills/`, and `~/.gemini/antigravity-cli/skills/`; `SKILLPACK_TARGETS=...` for other hosts).
   Then `~/skillpack/scripts/link-skills.sh --install-hook` so `git pull` relinks automatically.
5. Verify: `gbrain skillpack doctor ~/skillpack`, and ask an agent to use `longform-digest`.
