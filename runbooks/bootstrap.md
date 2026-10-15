# Bootstrap a new machine

This runbook is displayed, never auto-executed. Walk it deliberately.

1. Clone with submodules: `git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack`
   (already cloned? `git -C ~/skillpack submodule update --init --recursive`).
2. Hermes: add `~/skillpack/skills` under `skills.external_dirs` in `~/.hermes/config.yaml`,
   then restart the Hermes gateway.
3. gbrain (brain host only): `gbrain config set mcp.skills_dir ~/skillpack/skills` and confirm
   `mcp.publish_skills` is `true`; restart `gbrain serve --http`.
4. Claude Code / Codex / Antigravity: `~/skillpack/scripts/link-skills.sh` (symlinks every manifest skill into
   `~/.claude/skills/`, `~/.codex/skills/`, and `~/.gemini/antigravity-cli/skills/` if `~/.gemini/antigravity-cli` exists; `SKILLPACK_TARGETS=...` for other hosts).
   Grok and Muse need no extra step: both read `~/.claude/skills/`.
   Then `~/skillpack/scripts/link-skills.sh --install-hook` so `git pull` relinks automatically.
5. Verify: `gbrain skillpack doctor ~/skillpack`, and ask an agent to use `longform-digest`.
