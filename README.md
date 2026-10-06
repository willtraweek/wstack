# skillpack

Will's private agent skills, packaged as a [gbrain skillpack](https://github.com/garrytan/gbrain/blob/master/docs/skillpack-anatomy.md).
These used to live inside the private gbrain fork (`willtraweek/gbrain-private`); they moved
here on 2026-09-28 (fork commit `cdd725ff6` has the full prior history) so upstream gbrain
merges stop conflicting on generated skill registries.

## Skills

| Skill | What it's for | Origin |
|---|---|---|
| `longform-digest` | Deep, section-by-section digests of long media (Scribe transcripts) | private |
| `explainer-video` | Bespoke 3Blue1Brown-style narrated explainer videos on any topic | private (Karpathy 2026-10-02) |
| `ingestion-thread` | Link-drop thread → researched, filed brain pages | private |
| `adversarial-thinking` | Socratic council / red-team / distillation for hard problems | private |
| `brain-deep-research` | Clarification-first, brain-backed, cited research reports | private |
| `improve` | Codebase audit → self-contained executor plans | **git submodule** → [`willtraweek/improve`](https://github.com/willtraweek/improve) (your fork of shadcn/improve); skill file at `skills/improve/skills/improve/SKILL.md` |
| `teach` | Topic-graph tutoring with assessment ledger | vendored: `mattpocock/skills` (heavily extended) |
| `loop-me` | Find and spec delegable personal loops | vendored: `mattpocock/skills` |

## Consumers

- **Hermes** — `skills.external_dirs: [~/skillpack/skills]` in `~/.hermes/config.yaml`.
- **gbrain MCP** — `gbrain config set mcp.skills_dir ~/skillpack/skills` (with `mcp.publish_skills=true`),
  so remote MCP clients can `list_skills` / `get_skill`.
- **Claude Code / Codex / Grok** — symlink `~/.agents/skills/<skill>` → `~/skillpack/skills/<skill>`
  (the pattern `willtraweek/improve`'s `scripts/install.py` uses for improve).

## improve (git submodule)

`skills/improve` is a git submodule pointing at `willtraweek/improve` — a reference, not a copy.
Develop improve in its own repo, then bump the pointer here:

```bash
git clone --recurse-submodules https://github.com/willtraweek/skillpack.git   # fresh clone
git submodule update --init                                                   # existing clone
git submodule update --remote skills/improve && git commit -am "bump improve"  # take its latest main
```

Because its SKILL.md is nested (`improve/skills/improve/SKILL.md`), `skills/manifest.json` lists
every skill explicitly for gbrain's MCP catalog — add new skills there too (`test/catalog-manifest.test.ts`
fails if it drifts). improve is not in `skillpack.json` (its SKILL.md carries no gbrain trigger list).

## Vendored skills

`skills/_vendored.json` pins each third-party skill to an upstream commit.
`bun scripts/sync-vendored-skills.ts check` reports upstream drift (safe unattended);
`apply [name]` 3-way-merges upstream changes while keeping local frontmatter adaptations
(review the diff first — these files are instructions agents execute; never cron `apply`).

## History

`docs/plans/` holds the improve-generated implementation plans for teach and
adversarial-thinking (July 2026), moved from the gbrain fork's `plans/` directory.

## Checks

```bash
bun test test          # unit tests (skill helper scripts)
bun test e2e           # e2e (no database needed)
gbrain skillpack doctor .
```
