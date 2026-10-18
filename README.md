# skillpack

> **Built to run alongside [gstack](https://github.com/garrytan/gstack).** gstack owns the build
> pipeline (`/office-hours` → `/autoplan` → `/ship`); these skills fill the gaps around it. Install
> gstack first. **Which skill when: [docs/WORKFLOW.md](docs/WORKFLOW.md).**

Will's private agent skills, packaged as a [gbrain skillpack](https://github.com/garrytan/gbrain/blob/master/docs/skillpack-anatomy.md).
These used to live inside the private gbrain fork (`willtraweek/gbrain-private`); they moved
here on 2026-09-28 (fork commit `cdd725ff6` has the full prior history) so upstream gbrain
merges stop conflicting on generated skill registries.

## Skills

Grouped to match the lanes in [docs/WORKFLOW.md](docs/WORKFLOW.md).

### Building (alongside gstack's `/autoplan` → `/ship`)

| Skill | What it's for | Origin |
|---|---|---|
| `tdd` | Red→green in vertical slices; uses the gstack eng-review Test Plan as its agreed seams | vendored: `mattpocock/skills` |
| `codebase-design` | Deep-module vocabulary: depth, seams, adapters, deletion test, design-it-twice | vendored: `mattpocock/skills` |
| `domain-modeling` | Challenge terms; maintain the repo's `GLOSSARY.md` and `docs/adr/` | vendored: `mattpocock/skills` |
| `grill-with-docs` | `grilling` + `domain-modeling` together (user-invoked) | vendored: `mattpocock/skills` |
| `improve` | Codebase audit → self-contained executor plans | **git submodule** → [`willtraweek/improve`](https://github.com/willtraweek/improve) (your fork of shadcn/improve); skill file at `skills/improve/skills/improve/SKILL.md` |
| `wizard` | Generate an interactive bash wizard for steps only a human can do | vendored: `mattpocock/skills` |

### Thinking and learning

| Skill | What it's for | Origin |
|---|---|---|
| `grilling` | Relentless round-by-round interview to reach shared understanding on a plan | vendored: `mattpocock/skills` |
| `adversarial-thinking` | Socratic council / red-team / distillation for hard problems | private |
| `auto-council` | `adversarial-thinking` unattended: one intake, 4-8 isolated seats run while you're away, back with the artifact and the questions only you can answer | private |
| `wait-what` | "Re-pitch that": plain-language restatement using the glossary (user-invoked) | vendored: `mattpocock/skills` |
| `in-your-own-words` | Play back the user's goal and the problem before starting (user-invoked) | vendored: `cursor/plugins` pstack |
| `teach` | Topic-graph tutoring with assessment ledger | vendored: `mattpocock/skills` (heavily extended) |
| `loop-me` | Find and spec delegable personal loops (needs `grilling`) | vendored: `mattpocock/skills` |

### Brain (gbrain)

| Skill | What it's for | Origin |
|---|---|---|
| `brain-deep-research` | Clarification-first, brain-backed, cited research reports | private |
| `ingestion-thread` | Link-drop thread → researched, filed brain pages | private |
| `longform-digest` | Deep, section-by-section digests of long media (Scribe transcripts) | private |

### Media

| Skill | What it's for | Origin |
|---|---|---|
| `explainer-video` | Bespoke 3Blue1Brown-style narrated explainer videos on any topic | private (Karpathy 2026-10-02) |

## Consumers

- **Hermes** — `skills.external_dirs: [~/skillpack/skills]` in `~/.hermes/config.yaml`.
- **gbrain MCP** — `gbrain config set mcp.skills_dir ~/skillpack/skills` (with `mcp.publish_skills=true`),
  so remote MCP clients can `list_skills` / `get_skill`.
- **Claude Code / Codex / Antigravity** — symlinked by `scripts/link-skills.sh` (below).
- **Grok / Muse** — no links of their own; both read the `~/.claude/skills` links (see Install below).

## Install (symlinks)

Every agent reads the skills straight out of this checkout. Use `/skillpack-update`
to update now or opt into automatic updates; `git pull` also works.

```bash
git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack
~/skillpack/scripts/link-skills.sh            # links every skill in skills/manifest.json into
                                              #   ~/.claude/skills/<name>, ~/.codex/skills/<name>,
                                              #   and ~/.gemini/antigravity-cli/skills/<name> (if installed)
```

- **Once per machine:** `~/skillpack/scripts/link-skills.sh --install-hook` adds a git post-merge hook, so every
  `git pull` relinks automatically (new skills linked, links for removed/renamed skills pruned).
- `--dry-run` shows what would change; `--unlink` removes every link that points into this repo.
- **Grok** needs no links of its own: it scans `~/.claude/skills` by default (`[compat.claude] skills = true` in
  `~/.grok/config.toml`), so it sees everything linked for Claude Code.
- **Muse** needs no links of its own either: it reads user skills from `~/.agents/skills`, `~/.claude/skills`,
  and `~/.codex/skills`, in that priority order (verified with Muse 1.4.8), so it sees everything linked for
  Claude Code unless `~/.agents/skills` has a same-named skill, which wins. Check with `muse skills list --source user`.
- Other hosts: `SKILLPACK_TARGETS="$HOME/.agents/skills" ~/skillpack/scripts/link-skills.sh`.
- It never overwrites a real directory or a symlink that points elsewhere (it prints `skip`).
  gstack's `./setup` likewise only removes entries that point into gstack, so the two coexist in `~/.claude/skills`
  and `~/.gemini/antigravity-cli/skills`.
- New Claude Code / Codex / Antigravity sessions pick the skills up; already-running sessions don't.

## Keeping skillpack up to date

Like gstack, skillpack checks for updates when a local skill starts (once per session,
with network checks cached for one hour). When there are new commits, it offers
**Update now**, **Always keep me up to date**, **Not now**, or **Never ask again**.
Choosing **Always** saves consent for this installation, then future skill runs
install available updates automatically. **Not now** snoozes for 24 hours, then
48 hours, then a week; **Never** disables checks. No daemon runs while agents are idle.

`skillpack-update` also works as a standalone skill. For terminal use (Python 3.9+ and Git):

```bash
python3 ~/skillpack/scripts/skillpack-update.py check --force  # check now, without installing
python3 ~/skillpack/scripts/skillpack-update.py update         # update once
python3 ~/skillpack/scripts/skillpack-update.py config auto    # opt into future automatic updates
python3 ~/skillpack/scripts/skillpack-update.py config ask     # switch back to asking
python3 ~/skillpack/scripts/skillpack-update.py config off     # disable checks and automatic updates
```

Updates fast-forward a clean checkout on **origin's default branch**, initialize/update
pinned submodules, and relink skills, including additions and removals. The check uses
commit IDs, so changes between version bumps are detected. Local edits, untracked files,
diverged/local-only commits, detached HEADs, and development worktrees are left for you
to resolve. Conflicting ignored files are preserved too; ignored files inside submodules
must be moved before updating. Network/authentication failures are reported without blocking the skill's task.
If setup fails after Git advances, the result reports an incomplete update and recovery
instructions; it does not claim a rollback. Preferences, cache, and the updater lock live
under the installation's `.git/skillpack-update/`, shared by agents using that checkout.

Existing installations need one manual `git pull --ff-only` and `scripts/link-skills.sh`
to receive this updater. Startup checks cover the local skills maintained here; the
separate `improve` submodule is updated with the pack but does not run the startup check
itself. MCP-only clients cannot update the host checkout. New skills may require a new
agent session to appear. Vendored upstream merges remain a separate reviewed operation.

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

**Weekly drift alert (Mac Studio only).** `com.willtraweek.skillpack-upstream-check` (Mondays 09:00)
runs `scripts/upstream-check.sh`, which runs `check` and writes `~/.gbrain/skillpack-upstream.status`.
The gbrain autopilot watchdog (`~/bin/gbrain-autopilot-watchdog.sh`, signal S5) messages Will on
Telegram (Clawdius bot, token read from `~/.hermes/.env`) once per new upstream commit with updates pending (weekly reminder), and daily if the
check errors or hasn't run for 9 days. Nothing is ever applied automatically.

## History

`docs/plans/` holds the improve-generated implementation plans for teach and
adversarial-thinking (July 2026), moved from the gbrain fork's `plans/` directory.

## Checks

```bash
bun test test          # unit tests (skill helper scripts)
bun test e2e           # e2e (no database needed)
gbrain skillpack doctor .
```
