# wstack · skillpack

Will's owned agent skills and default workflow, packaged as a
[GBrain skillpack](https://github.com/garrytan/gbrain/blob/master/docs/skillpack-anatomy.md).
`wstack` loads shared working conventions and routes by the requested result;
`ship` finishes a change through review, verification, affected docs, release
preparation and a PR ready for Will to merge. See [docs/WORKFLOW.md](docs/WORKFLOW.md).

wstack replaces GStack as the default route. GStack can remain installed during
evaluation, but older GStack-first guidance must not override wstack or silently
select a duplicate skill. Live cutover and provider-loading validation remain
separate from installing this first slice; planned capabilities are unavailable.

## Skills

| Skill | Result | Origin |
| --- | --- | --- |
| `wstack` | Shared policy, capability routing and map-generated help | owned PStack adaptation |
| `ship` | Reviewed, verified change with docs/release metadata and a merge-ready PR | owned PStack adaptation |
| `interrogate` | Independent supported findings on code or a design | owned PStack adaptation |
| `show-me-your-work` | Recoverable run handoffs and append-only decision trails | owned PStack adaptation |
| `tdd` | Test-first implementation in vertical slices | mattpocock/skills adaptation |
| `codebase-design` | Deep-module and interface design vocabulary | mattpocock/skills adaptation |
| `domain-modeling` | Domain concepts, GLOSSARY.md and consequential ADRs | mattpocock/skills adaptation |
| `grill-with-docs` | Requested interview plus captured design decisions | mattpocock/skills adaptation |
| `improve` | Codebase assessment and executor plans | separate willtraweek/improve submodule |
| `wizard` | Guided script for human-only steps | mattpocock/skills adaptation |
| `grilling` | Deliberate interactive clarification | mattpocock/skills adaptation |
| `adversarial-thinking` | Live Socratic critique and distillation | private |
| `auto-council` | Unattended panel with evidence, dissent and assumptions | private |
| `wait-what` | Plain-language repair when the last explanation lost you | mattpocock/skills adaptation |
| `in-your-own-words` | Requested playback of the user's goal and problem | cursor/plugins PStack adaptation |
| `teach` | Ongoing learning with mastery and review records | extended mattpocock/skills adaptation |
| `loop-me` | Recurring-work specifications | mattpocock/skills adaptation |
| `brain-deep-research` | Cited, brain-backed research | private |
| `ingestion-thread` | Supplied links researched and filed in GBrain | private |
| `longform-digest` | Source-faithful chapter notes and synthesis | private |
| `explainer-video` | Checked narrated explanatory animation | private |
| `skillpack-update` | Installer updates and saved update preferences | owned |

[`skills/conventions/`](skills/conventions/policy.md) is a reference library, **not
a skill**: common policy, host bindings, model roles and scoped delegation.
The [capability map](skills/wstack/references/capability-map.md) distinguishes
available owners from later adaptations. Existing personal skills retain their
specialist contracts; their remaining adaptations ship separately.

## Consumers

- **T3 Code** is the primary host; shared bindings cover provider discovery,
  delegation, browser access and PR linking/watching without owning orchestration.
- **Claude Code / Codex / Antigravity** receive manifest links at `~/.claude/skills`,
  `~/.codex/skills` and `~/.gemini/antigravity-cli/skills` (when installed).
- **Grok** reads `~/.claude/skills` through Claude compatibility; no native links
  are added by default. Its compatibility setting must remain enabled.
- **Muse** reads `~/.agents/skills`, `~/.claude/skills` and `~/.codex/skills`, in that
  priority order (verified with Muse 1.4.8); no separate target is needed.
- **Hermes** reads the designated clone through `skills.external_dirs` in
  `~/.hermes/config.yaml`. Setup inspects that configuration without changing it.
- **GBrain MCP** filesystem mode (`mcp.skills_dir` with `mcp.publish_skills=true`)
  serves entrypoint prose only. The declared v2 dependency closure is unpublished;
  no-checkout retrieval of shared policy/helpers is unproven. A sibling Markdown
  link is not remote delivery. See [delivery limits](skills/conventions/delivery.md).

## Install and verify

Use a durable regular clone on origin's default branch, not a development worktree.
Python 3.9+ and Git are required for setup/update; local helpers use Node or Bun.

```bash
git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack
python3 ~/skillpack/scripts/wstack-setup.py setup
python3 ~/skillpack/scripts/wstack-setup.py doctor
```

Existing installs: pull once with `git -C ~/skillpack pull --ff-only`, then run
setup and doctor. Substitute the actual clone path throughout; runtime skills
resolve their real source through symlinks and never assume `~/skillpack`.
Setup designates that clone in `$WSTACK_HOME/install.json` (default `~/.wstack`),
creates missing config/preferences and state directories, and preserves history.
Use `setup --adopt` from a new same-repository regular clone to change designation.

Setup registers Claude/Codex and Antigravity when present; other native roots and
`~/.agents/skills` are inspected for effective-name collisions. A `gstack-ship`
directory declaring `name: ship` is still a collision. Same-repository symlinks
converge to the designated clone; foreign registrations are preserved and reported.
Provider roots hold no lock files. Default managed instruction pointers go to
`~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`; Grok/Hermes surfaces are opt-in.
Muse and Antigravity global instruction bindings are unsupported. Follow the
[bootstrap runbook](runbooks/bootstrap.md) for consumer and fresh-session checks.

`scripts/link-skills.sh --install-hook` retains automatic relinking after pulls.
`--dry-run` previews links; `--unlink` removes links owned by this source.
For isolated/custom targets, use shell-quoted paths in the whitespace-separated `SKILLPACK_TARGETS` value,
for example `SKILLPACK_TARGETS="'/tmp/test skills'" scripts/link-skills.sh --dry-run`.
A skipped foreign collision is not a complete installation; resolve it explicitly.
Custom targets isolate ordinary links only. For setup, cutover or instruction
experiments, also set `WSTACK_HOME` or use a temporary `HOME` so state stays isolated.

## Explicit cutover and rollback

After representative provider/ship checks, select every occupied registration
reported by doctor. For the known ship collision shape:

```bash
python3 ~/skillpack/scripts/wstack-setup.py cutover \
  --replace "$HOME/.claude/skills/ship" \
  --replace "$HOME/.codex/skills/gstack-ship"
python3 ~/skillpack/scripts/wstack-setup.py doctor
```

GStack's Claude `SessionStart` hook (`~/.claude/skills/gstack/bin/gstack-session-update`,
configured in `~/.claude/settings.json`) re-renders GStack-owned registrations,
including `~/.claude/skills/ship`. After cutover, start a fresh Claude session and
rerun doctor before trusting the route. Changing GStack's render set, using a
prefix install, or removing GStack's `ship` is Will's decision.

Use the printed `BACKUP` directory, retained under
`$WSTACK_HOME/backups/cutovers/<timestamp-id>`, for exact wiring rollback:

```bash
python3 "<install-root>/scripts/wstack-setup.py" rollback "<printed-BACKUP-directory>"
```

The receipt retains prior registration/instruction/install bytes, modes, symlink
text, expected installed fingerprints, revision and dependency pins. Rollback
preflights changed entries and refuses later edits to them; backups remain. Moving real
registrations requires the backup and provider root on the same filesystem.
No-op relinks and setup reruns retain rollback eligibility. Unchanged receipt
entries are left alone; later updates block rollback only where they changed an
entry the cutover modified.
Wiring rollback preserves Git work. For source/pin recovery, read the receipt's
`restore_source.path`, `restore_source.revision`, `restore_source.dependency_pins`
and `dependency_pins`, preserve local work, then run:

```bash
git -C "<restore_source.path>" status --porcelain
git -C "<restore_source.path>" switch --detach "<restore_source.revision>"
git -C "<restore_source.path>" submodule sync --recursive
git -C "<restore_source.path>" submodule update --init --recursive --checkout
```

The detached recovery checkout blocks automatic updates until deliberately returned
to the intended default branch. `instructions remove` removes managed pointers;
first-modification backups remain under `$WSTACK_HOME/backups/instructions/`.

## Keeping up to date

wstack's shared bootstrap runs the existing updater once per interactive session,
with network results cached for one hour. Leaves carry no startup checks.
`skillpack-update` remains the direct owner for explicit update requests. Delegated
and MCP-only runs skip local update prompts; an optional choice never blocks work.

Default `ask` offers **Update now**, **Always keep me up to date**, **Not now** or
**Never ask again**. Only Always saves automatic-update consent. Snoozes escalate
from 24 hours to 48 hours to a week. No daemon runs while agents are idle.

```bash
python3 "<install-root>/scripts/skillpack-update.py" check --force
python3 "<install-root>/scripts/skillpack-update.py" update
python3 "<install-root>/scripts/skillpack-update.py" config auto  # opt in
python3 "<install-root>/scripts/skillpack-update.py" config ask
python3 "<install-root>/scripts/skillpack-update.py" config off
```

Updates fast-forward a clean default-branch clone, sync pinned submodules and
refresh links. Local/ignored work, local commits, detached HEADs and development
worktrees remain protected. An incomplete update may have advanced Git; follow
its recovery result. Render `UPDATED` collision warnings too. Consent, cache,
lock and recovery stay in the clone's `.git/skillpack-update/`; install.json points
there. Installer updates never apply vendored changes or submodule `--remote`.

## Upstream and release ownership

`skills/_vendored.json` records tracked merge bases and complete PStack package
dispositions. `bun scripts/sync-vendored-skills.ts check` is read-only: exit 0
means current, 1 pending review/repair, 2 source/infrastructure error. Planned
ownership is not an installed capability. Package audit pins and skill pins are
independent; adapted MIT content keeps upstream attribution and licenses.

`apply [name]` merges reviewed tracked dependencies and preserves local adaptations;
it never merges owned rewrites or exclusions. Use `review pstack <disposition-id>`
for owned comparison, and `review pstack <disposition-id> --accept <full-head-sha>`
only after reviewing. Never schedule apply/accept. The Mac Studio weekly checker
writes `~/.gbrain/skillpack-upstream.status`; `heads`/`statuses` add multi-repository
detail to the existing fields, with errors taking precedence. The live watchdog's
single-repository wording still needs reconciliation during authorized cutover.

`skills/improve` stays a separate submodule at
`skills/improve/skills/improve/SKILL.md`. Develop it in its own repository, then
deliberately bump its pin here. Both catalogs are checked; improve is only in the
host manifest because it has no GBrain trigger list. See [release policy](docs/RELEASING.md)
for owned pack/skill versions versus upstream provenance. Earlier implementation
plans remain in `docs/plans/`; pre-split history lives in the private GBrain fork.

## Checks

```bash
git submodule update --init
bun test test
bun test e2e
gbrain skillpack doctor .
```

For checks that must not write user state, use temporary `HOME`, `WSTACK_HOME`,
`GBRAIN_HOME` and `GBRAIN_AUDIT_DIR`; doctor writes an audit event even without fixes.
