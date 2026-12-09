# Bootstrap wstack

This runbook is displayed, never auto-executed. **Run the live sequence only
once this work is merged to `master` and Will says go.** Live retirement,
fresh-host selection and a live rollback exercise remain pending.

Use the designated durable regular clone, not a development worktree. The commands
below use `/Users/willtraweek/skillpack`, the clone identified during read-only
inspection. If `$WSTACK_HOME/install.json` already designates another clone, use
that clone or deliberately adopt this same-repository clone with `setup --adopt`.
The default state root is `~/.wstack`. Setup/update needs Python 3.9+ and Git;
helpers use Node or Bun.

The live path below follows the commands in this runbook. Stop on failed
preconditions or plan errors before applying; keep agent sessions quiet during
retirement. Retain the printed rollback ID for recovery.

```mermaid
flowchart TD
    authority["Merged to master; Will authorizes live operation"] --> update["Update the designated clean clone and pinned submodules"]
    update --> setup["setup"]
    setup --> before["doctor: inspect pre-retirement state"]
    before --> plan["retire-gstack: inspect plan and resolve errors"]
    plan --> quiet["Keep agent sessions quiet; no GStack updater running"]
    quiet --> apply["retire-gstack --apply"]
    apply --> backup["Keep the printed BACKUP path and rollback ID"]
    backup --> after["doctor and resolved ship links"]
    after --> fresh["Fresh host sessions: skill and policy loading; doctor and plan again"]
    fresh --> healthy{"Checks healthy?"}
    healthy -->|"Yes"| keep["Keep the cutover"]
    healthy -->|"No; preserve and reconcile later edits"| rollback["Quiet sessions; rollback by printed ID"]
    rollback --> restored["doctor; start fresh sessions again"]
```

## Prepare the designated clone

Finish or close agent sessions that could write registrations/settings and avoid
launching new ones during retirement. Use the real account HOME and unset any
experimental `WSTACK_HOME`/`SKILLPACK_TARGETS` overrides. The source must be clean
and on origin's default branch. Preserve existing work before proceeding; record
the pre-pull revision if source recovery may be needed.

For a new machine, first clone with
`git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack`.
For the designated installation:

```bash
cd /Users/willtraweek/skillpack
git status --short
git rev-parse HEAD
git -c core.hooksPath=/dev/null fetch origin master
git -c core.hooksPath=/dev/null merge --ff-only --no-autostash --no-overwrite-ignore origin/master
git -c core.hooksPath=/dev/null submodule update --init --recursive
```

Stop on an unexpected branch, dirty tree, fetch failure or fast-forward refusal. Do not reset, stash,
force-update or switch branches to bypass it. Disabling hooks for the fetch/merge avoids
running the old post-merge linker before the replacement setup is ready.

## Set up and inspect the retirement plan

```bash
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py setup
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py doctor
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py retire-gstack
```

Setup preserves preferences/history, creates missing configuration and records
the designated source. Before retirement, doctor may show `INFO GSTACK_PRESENT`
and `INFO GSTACK_COLLISION`, then `DOCTOR_OK: <N> skills, <T> targets, 0 failures`.
That proves a healthy scaffold, not which duplicate `ship` a host will choose.
Other missing links, unrelated collisions and invalid state still fail.
Ambiguous hooks, malformed settings, unverified pull-job guards and GStack in a
configured Hermes external source also fail doctor before retirement; informational
legacy shadowing does not waive those ownership and recovery checks.

If setup, doctor or link reports `Malformed managed instruction block: <path>`,
open that file. Check that the `<!-- wstack:begin -->` and `<!-- wstack:end -->`
markers each sit alone on their own line, the lines use LF rather than CRLF,
the begin marker comes before the end marker, and the end marker line ends with
a newline. If it reports `Malformed or duplicate managed instruction markers: <path>`,
the file has more than one begin or end marker; keep exactly one pair. Fix the
file by hand; never delete user content around the block.

The retirement plan is JSON with `apply: false`, `registrations`, `install_roots`,
`hooks`, `job`, `updater_processes`, `ambiguous` and `errors`. Inspect the exact paths and evidence.
Resolve all errors before applying. Only marker-owned registrations, links into
verified GStack installs or evidenced generated copies are selected. Ambiguous
name-only entries stay in place; this pack's links, unrelated synced skills and
`~/.gstack` history must not be selections. Complex hooks, unverified job guards
and configured Hermes external sources can require explicit resolution.

## Apply and keep the rollback handle

Before applying, run this manual check:

```bash
pgrep -fl '[g]stack-session-update|[g]stack-ff-update'
```

Exit 1 with no output means no updater is running. If it prints an updater, wait
for it to finish, then rerun the plan and this check. Resolve other errors before
proceeding. The SessionStart hook forks an updater that outlives the session and
is throttled to once an hour; closing sessions alone does not stop it.

Apply runs its own check before creating a checkpoint and refuses if any other
process's command line contains the updater names. `pgrep` never matches itself
or the shell that started it, but it does match an unrelated process that merely
mentions those names, such as an editor or `tail` on the hook file, or another
session running an unbracketed check. Close that process and rerun the plan and
this check.

The brackets keep this manual check from tripping apply's check if it is still
running somewhere else.

If the automatic check cannot run, apply prints a warning and continues. The
manual check beforehand is the protection: do not skip it, and resolve any
manual-check error before applying.

```bash
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py retire-gstack --apply
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py doctor
readlink /Users/willtraweek/.claude/skills/ship
readlink /Users/willtraweek/.codex/skills/ship
readlink /Users/willtraweek/.gemini/antigravity-cli/skills/ship
```

Run the Antigravity link check when that host is installed. Expected stdout
(doctor runs twice before the backup and once after relinking; informational
GStack diagnostics may also repeat on stderr):

```text
DOCTOR_OK: <N> skills, <T> targets, 0 failures
DOCTOR_OK: <N> skills, <T> targets, 0 failures
BACKUP /Users/willtraweek/.wstack/backups/cutovers/<id>
linked /Users/willtraweek/.claude/skills/ship
linked /Users/willtraweek/.codex/skills/ship
... additional linked/removed lines for changed registrations ...
LINKED: <C> changes, 0 collisions; names=
DOCTOR_OK: <N> skills, <T> targets, 0 failures
GSTACK_RETIRED: <R> registrations, <H> hooks; rollback <id>
DOCTOR_OK: <N> skills, <T> targets, 0 failures
```

The last doctor line comes from the separate `doctor` command above.
Each checked `ship` link must print `/Users/willtraweek/skillpack/skills/ship`.
Retain the actual printed BACKUP path/ID. Original registrations are moved there;
backups and registrations must share a filesystem and have room for retained
snapshots. Apply removes evidenced hook commands, reformats Claude settings JSON
while preserving unrelated values, and creates
`~/.gbrain/will-gstack-pull-disabled` when the verified job needs disabling.

`~/.gstack` history, `~/.gbrain/will-gstack-pull.sh`, its
`~/Library/LaunchAgents/com.gbrain.will-gstack-pull.plist` and recovery backups
remain. Retirement neither unloads/deletes the LaunchAgent nor cancels a pull
already running. Backups are not garbage-collected. A repeated healthy apply
reports `GSTACK_ALREADY_RETIRED: doctor is healthy; no changes`.

If retirement is interrupted, preserve the printed `RETIREMENT_INCOMPLETE`
backup handle and roll back before attempting another apply. The receipt records
mutation intent before each move/write; rollback restores touched entries and
preserves outside edits to entries the transaction never touched. A
`RETIREMENT_ABORTED` diagnostic means no target mutation began: the backup is
retained, and a fresh apply is allowed after outside writers are quiet.

## Verify fresh host loading

Start a **fresh Claude Code session**. Inspect exposed `ship` metadata and its
resolved source without running a ship workflow. It must be
`/Users/willtraweek/skillpack/skills/ship/SKILL.md`, with wstack's PR-handoff
description. Inspect the resolved wstack/policy path and revision too.

After startup, rerun:

```bash
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py doctor
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py retire-gstack
```

The plan must contain no GStack registrations/hooks, and doctor must report no
failures. Post-retirement diagnostics `GSTACK_REGISTRATION_REMAINING`,
`GSTACK_HOOK_REMAINING` or `GSTACK_PULL_JOB_ENABLED` mean something returned.
Stop the writer and preserve the returned paths/settings before recovery. A new
`--apply` does not repair returning wiring. Compare it with the retained receipt;
reconcile later edits deliberately before rollback, which otherwise refuses them.
Repeat the fresh metadata/source checks in **Codex** and **Antigravity** when
installed. Existing sessions retain old catalogs and do not prove fresh discovery.

Default links cover `~/.claude/skills`, `~/.codex/skills` and
`~/.gemini/antigravity-cli/skills/` when present. Grok and Muse need no extra step
for links: Grok needs Claude compatibility enabled; Muse reads `~/.agents/skills`,
`~/.claude/skills`, then `~/.codex/skills`, so check for higher-priority shadowing.
Hermes needs the designated clone's `skills/` in `skills.external_dirs` in
`~/.hermes/config.yaml`; setup reads but does not change it. Restart its gateway
when that configuration changes.

Managed policy references default to `~/.claude/CLAUDE.md` and
`~/.codex/AGENTS.md`. Grok/Hermes references are opt-in through setup/instructions
(see `--help`); Muse/Antigravity global bindings are unsupported. Verify actual
policy loading and the scoped capsule passed to delegated children, including
applicable deliberate preferences. A symlink alone proves neither.

For ongoing updates, `scripts/link-skills.sh --install-hook` enables post-pull
relinking, and `setup` (or `hooks write|remove`) manages fail-open
`SessionStart` hooks in `~/.claude/settings.json` and `~/.codex/hooks.json`
running `wstack-setup.py update hook` in `auto` mode. Hosts without
`SessionStart` hooks fall back to the thin once-per-interactive-session preamble
on owned skills. `python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py update`
updates once; append `config auto` only to opt in. `skillpack-update` remains
the public alias, sharing the designated clone's `.git/skillpack-update/` state.

## Complete acceptance separately

Existing isolated acceptance covers two-provider policy loading, targeted skill
selection, safe behavior and delegated loading. Repeat the relocated-copy
retirement/rollback rehearsal whenever the installer, its tests or retirement
inputs change. The PR receipt records the latest passing rehearsal and its
revision. Complete that rehearsal before the live operation. The journal saves
the complete receipt around each mutation, so allow extra I/O time and keep
outside writers quiet throughout.

For that rehearsal, use an isolated temporary HOME and deny writes outside it
and the evidence folder, except fixture-specific hashed registration locks in
the private `/tmp/wstack-link-locks-<uid>` directory. Never allow live-root lock
names. Copy only the three provider registration roots,
Claude settings, the pull-job script and its plist with bytes, modes and literal
links preserved. Create temporary designated/older clones at the intended
revision on the origin's default branch, retaining their real origin URLs and
pinned submodules. Relocate only
the original home prefix in registration symlink targets, `.source-path` files,
hook commands and the plist's ProgramArguments; record every rewrite and verify
no other copied entry changed. Never execute the copied job or load its plist.
With HOME set to that copy and WSTACK_HOME/SKILLPACK_TARGETS unset, run setup,
doctor, retirement plan/apply, doctor, repeated apply, rollback by its printed ID,
then doctor. Compare the plan with the saved read-only live inventory, prove the
repeated apply changes nothing, and compare pre-apply/restored registration,
settings, instruction, install-state and disable-marker fingerprints exactly.
Retain logs and compare protected live fingerprints before/after; local links
that still name the real home or a clone with a different origin invalidate the
rehearsal. A custom-target-only setup is not this full-machine rehearsal.
The targeted final selection set retains one podcast-saving router mismatch.
Reuse that recorded evidence within its scope. After live retirement, use disposable
projects and isolated state for remaining representative behavioral probes
on two providers: named/implicit ship and standalone docs; reproduced bug repair;
small how answers; interview versus playback; context recovery; and sufficient
research/workflow briefs without another intake. Replay the memory fixtures,
check revision-bound helper references and record outcomes rather than treating
phrase-routing tests as live behavior. Keep actual repository gates and generators.

`gbrain skillpack doctor /Users/willtraweek/skillpack` checks the catalog separately
from setup doctor. Use temporary HOME, GBRAIN_HOME and GBRAIN_AUDIT_DIR for an
isolated audit; the existing missing `manifest.llm_evals` badge yields 9/10 and exit
1 even with all five core checks passing.

On GBrain hosts, filesystem MCP (`mcp.skills_dir` and `mcp.publish_skills=true`)
serves entrypoint prose only. Authorized v2 publication must deliver each leaf's
reference/conventions closure, followed by a no-checkout same-revision retrieval
probe. No publication or remote delivery is established by this runbook. See
[delivery guidance](../skills/conventions/delivery.md). Live retirement and a
rollback exercise also need recorded results before the migration is complete.

For setup/retirement experiments, use a temporary HOME and WSTACK_HOME. Custom
registration roots use shell-quoted paths in `SKILLPACK_TARGETS` (for example
`SKILLPACK_TARGETS="'/tmp/test skills'"`); custom targets suppress native settings
and pull-job inspection, so they cannot prove full-machine retirement.

## Rollback

Use the actual printed ID or full BACKUP directory, never a guessed latest backup:

```bash
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py rollback '<printed-id>'
python3 /Users/willtraweek/skillpack/scripts/wstack-setup.py doctor
```

Expected: `ROLLED_BACK ...; source revision/pins are recorded in rollback.json;
Git work was preserved`. Repeating rollback reports `(already restored)`.
Original directories/literal links and settings bytes/mode return; only an unchanged
disable marker created by this retirement is removed. A pre-existing disable marker
stays. Doctor returns to the pre-retirement informational GStack state. Start fresh
sessions again. Backups remain.

Changed objects, a moved parent or a damaged backup make rollback restore
**nothing**. Preserve newer work and compare it with the receipt fingerprints;
never erase later settings edits just to bypass the refusal.

Wiring rollback does not restore Git revisions or submodule pins. For separately
intended source recovery, preserve local work, inspect `rollback.json`'s
`restore_source` and `dependency_pins`, and use those recorded values:

```bash
git -C '<restore_source.path>' status --porcelain
git -C '<restore_source.path>' switch --detach '<restore_source.revision>'
git -C '<restore_source.path>' submodule sync --recursive
git -C '<restore_source.path>' submodule update --init --recursive --checkout
```

The retirement receipt records source **after setup**; the pre-pull revision is
separate. Detached recovery blocks automatic updates until deliberately returned
to the intended default-branch installation. `instructions remove` separately
removes managed policy pointers and retains first-modification instruction backups.
