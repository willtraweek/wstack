# wstack · skillpack

Will's owned agent skills and working conventions, packaged as a
[GBrain skillpack](https://github.com/garrytan/gbrain/blob/master/docs/skillpack-anatomy.md).
`wstack` routes by the requested result. `ship` reviews and finishes a change,
checks documentation and release metadata, opens and watches the PR, and merges
it once the merge gate passes (unless a no-merge limit applies).
The [workflow](docs/WORKFLOW.md) explains how the owners work together.

GStack is retired from this workflow. The replacement skills and reversible
retirement tooling are implemented; live retirement, fresh-host selection and
GBrain publication still need acceptance. Run the [bootstrap runbook](runbooks/bootstrap.md)
only after these changes reach `master` and Will authorizes the live operation.

## How work flows

Start with the result wanted. For a code change, `ship` (and `full-send`) takes
it through review, checks and merge once the merge gate passes; `full-stop` or an
explicit no-merge limit hands Will a PR ready to merge.
Answers and research return their requested artifact.

```mermaid
flowchart TD
    request["Request"] --> route["wstack: route by result"]
    route --> implement["figure-it-out or direct implementation"]
    route --> design["architect: settle the design"]
    design -->|"Implementation requested"| implement
    route --> decide["adversarial-thinking or auto-council"]
    route --> knowledge["Research, explanation or context owners"]
    decide --> answer["Requested answer or artifact"]
    knowledge --> answer
    implement -->|"PR / ship requested"| ship["ship: review, verify, docs, release metadata and PR"]
    ship -->|"Merge gate passes (default or full send)"| merged["Merged PR"]
    ship -->|"Full stop or no-merge limit"| will["PR ready for Will to merge"]
```

See [WORKFLOW](docs/WORKFLOW.md) for the routes, repair loops and decision rules.

## Skills by job

<!-- wstack-catalog:start -->

### Implement and deliver

| Skill | Result |
| --- | --- |
| [`figure-it-out`](skills/figure-it-out/SKILL.md) | Diagnose and fix bugs with reproduced causes and regression evidence, or carry a substantial implementation through a concrete completion check. |
| [`ship`](skills/ship/SKILL.md) | Review and finish the current change, update affected documentation and release metadata, open and watch the PR, and merge it once the merge gate passes. |
| [`full-send`](skills/full-send/SKILL.md) | Takes a change to a merged PR with nobody watching: proves it, reviews it, files it, babysits it, merges it. Say "full send". |
| [`full-stop`](skills/full-stop/SKILL.md) | Same as `full-send`, but stops when the PR is ready for you to merge. Say "full stop". |
| [`modernize`](skills/modernize/SKILL.md) | Rebases an old PR and decides if it should still exist. Say "modernize this PR" or "rebase this PR". |
| [`leaving-pr-comments`](skills/leaving-pr-comments/SKILL.md) | Formats comments that an agent posts on your behalf. Used automatically. |
| [`interrogate`](skills/interrogate/SKILL.md) | Independently challenge a code change or design, prove objections with runs against the real code, and synthesize actionable findings. |
| [`sol-loop`](skills/sol-loop/SKILL.md) | Reviews a change with GPT-6.1 Sol (`gpt-6.1-sol`, pinned instead of 6.2) in a bounded loop with the smallest fixes, letting the owning lead override out-of-scope or contrived-edge pushback with logged reasons. Say "sol loop". |
| [`council`](skills/council/SKILL.md) | Gets review from five models from different providers (latest GPT Astra, Claude Opus, Muse Wonder Full, Grok, Gemini Neon from `skills/conventions/models.toml`), and loops until they agree, for up to 3 rounds. Say "council". |
| [`hill-climb`](skills/hill-climb/SKILL.md) | Pick the hill (programmatic oracle, blind judge rubric, or hybrid) and models, pin the baseline, and iterate with target-blind judges, lead triage and ratchets. Say "hill climb" or "climb to 9/10". |
| [`swarm`](skills/swarm/SKILL.md) | Coordinate useful parallel workers with exact revisions, isolated outputs and a consolidated coverage report. |
| [`wizard`](skills/wizard/SKILL.md) | Generate a guided script for setup or cutover steps that require human access or judgment. |

### Design and decide

| Skill | Result |
| --- | --- |
| [`architect`](skills/architect/SKILL.md) | Sketch interfaces, module ownership and data flow, compare useful alternatives, and review an architecture plan before implementation. |
| [`codebase-design`](skills/codebase-design/SKILL.md) | Design simpler module interfaces and choose where behavior belongs. |
| [`domain-modeling`](skills/domain-modeling/SKILL.md) | Clarify domain concepts and relationships, maintain GLOSSARY.md, and record consequential tradeoffs in ADRs. |
| [`extract-taste`](skills/extract-taste/SKILL.md) | Turn any visual reference (website, image, video or app) into a measured, live HTML/CSS canvas of its design language in `taste/` for agents to build from. Adapted from `ibelick/skills`. |
| [`improve`](skills/improve/skills/improve/SKILL.md) | Audit a codebase, identify worthwhile improvements or product directions, and write self-contained plans for another agent to execute. |
| [`adversarial-thinking`](skills/adversarial-thinking/SKILL.md) | Pressure-test a difficult decision through a live Socratic dialogue, exposing assumptions, counterarguments, and stronger options. |
| [`auto-council`](skills/auto-council/SKILL.md) | Run an independent panel on a difficult decision and return a recommendation with evidence, dissent, assumptions, and unresolved questions. |
| [`grilling`](skills/grilling/SKILL.md) | Interview the user to clarify a plan or decision, asking focused questions with recommended answers. |

### Verify and measure

| Skill | Result |
| --- | --- |
| [`tdd`](skills/tdd/SKILL.md) | Implement a feature or fix through a failing behavior test followed by the smallest passing change. |
| [`prune-tests`](skills/prune-tests/SKILL.md) | Delete or rewrite tests that guard no behavior: removed code, nothing a change could break, implementation details or duplicates. From caldoai; `ship` runs it on its own tests. |
| [`create-verification-skill`](skills/create-verification-skill/SKILL.md) | Create, register or maintain a project verification skill, proven by driving a real user journey with existing tools. |
| [`create-formal-verification-skill`](skills/create-formal-verification-skill/SKILL.md) | Check a consequential invariant that ordinary tests cover poorly using a feasible formal or bounded check, and create a reusable project skill when warranted. |
| [`state-machines`](skills/state-machines/SKILL.md) | Find the implicit state machines, starting from the last inventory record; record keep, make-explicit, bug or verify for each; hand off the fixes and the formal checks. |
| [`statechart`](skills/statechart/SKILL.md) | Check a TLA+ model with TLC and draw it as a Mermaid statechart, with the shortest path to each rule that breaks. Poteto's original; say "/statechart". |
| [`benchmark-checklist`](skills/benchmark-checklist/SKILL.md) | Design and vet measurements using the project's existing harness, with correct-work and error checks alongside speed or quality. |

### Explain, write and build

| Skill | Result |
| --- | --- |
| [`how`](skills/how/SKILL.md) | Trace code and runtime flow into a cited explanation of how a subsystem works, where behavior lives, which boundaries it crosses, and why it was built that way. |
| [`technical-writing`](skills/technical-writing/SKILL.md) | Write or update technical documentation and check its coverage against actual behavior. |
| [`unslop`](skills/unslop/SKILL.md) | Cut AI tells from any writing using Poteto's original checklist, including its punctuation rules. Explicit invocation only. |
| [`typescript-best-practices`](skills/typescript-best-practices/SKILL.md) | Improve TypeScript models, signatures and validation so their guarantees match runtime behavior. |
| [`no-comments`](skills/no-comments/SKILL.md) | Review comments and suppressions for stale claims or code that can express its intent more clearly. |

### Research and learn

| Skill | Result |
| --- | --- |
| [`brain-deep-research`](skills/brain-deep-research/SKILL.md) | Research a question using GBrain context and current sources, producing a cited brief or report. |
| [`look-at-this-tweet`](skills/look-at-this-tweet/SKILL.md) | Read an X post, its thread and what it links to, then answer what you asked about it. Say "look at this tweet". |
| [`teach`](skills/teach/SKILL.md) | Build and continue a learning program with practice, spaced review, and evidence of mastery. |

### Context and conventions

| Skill | Result |
| --- | --- |
| [`wstack`](skills/wstack/SKILL.md) | Apply shared working conventions and route a task to its owning capability. |
| [`show-me-your-work`](skills/show-me-your-work/SKILL.md) | Keep the agent’s own decision trail and handoff for substantial implementation or investigation. |
| [`recall`](skills/recall/SKILL.md) | Recover the relevant decisions and resume point from scoped history, GBrain, and current workspace or PR evidence. |
| [`automate-me`](skills/automate-me/SKILL.md) | Update the instructions agents follow from your actual words and working preferences. |
| [`ketchup`](skills/ketchup/SKILL.md) | Catch you up on a chat, a project or an epic: GitHub issues, PRs and checks first, then the threads that touched them, with only decisions that need you. Say "where do we sit". |
| [`wait-what`](skills/wait-what/SKILL.md) | Re-explain the previous answer in plain language with the missing context. |
| [`skillpack-update`](skills/skillpack-update/SKILL.md) | Update the installed skillpack or manage its update preference. |

### Archived

These skills stay in `skills/` for history but are out of every catalog and route,
after the 18 Oct to 8 Nov 2026 usage audit found each loaded in two sessions or
fewer: `arena` (use `architect`), `blast-radius` (use `interrogate`), `correct`
and `reflect` (use `recall`), `explain-work` and `why` (use `how`),
`grill-with-docs` (use `grilling`), `in-your-own-words` (use `wait-what`),
`loop-me` (use `automate-me`), `maintain-verification-skill` (use
`create-verification-skill`), `ingestion-thread` and `longform-digest` (use GBrain's
own ingest or `brain-deep-research`), `explainer-video` and `make-bot-ui`. Restore
one by setting its status back to `available` in `capabilities.json` and
regenerating the catalogs.

<!-- wstack-catalog:end -->

The manifest and each skill's frontmatter supply this list. For current routing
and helper boundaries, use the [capability map](skills/wstack/references/capability-map.md)
or run `node "<install-root>/skills/wstack/scripts/help.mjs"`.
[`skills/conventions/`](skills/conventions/policy.md) holds shared policy, host
bindings, model roles and 24 conditional principle references; it is not a skill.

## Install and verify

Use a durable regular clone on origin's default branch. Setup/update needs Python
3.9+ and Git; local helpers use Node or Bun.

```bash
git clone --recurse-submodules https://github.com/willtraweek/skillpack.git ~/skillpack
python3 ~/skillpack/scripts/wstack-setup.py setup
python3 ~/skillpack/scripts/wstack-setup.py doctor
```

For an existing install, follow the [runbook](runbooks/bootstrap.md): pull with
hooks disabled before setup, doctor and retirement. Substitute the actual
designated clone throughout. Setup records it in `$WSTACK_HOME/install.json`,
preserves existing preferences/history, and creates missing state under
`$WSTACK_HOME` (default `~/.wstack`):

- `config.json`, `preferences.md`, `install.json` and setup logs hold local configuration.
- `projects/.../runs/...` preserves historical trails/artifacts; mutable orchestrator
  state lives only in `.context/STATUS.md` and `.context/DECISIONS.md` in the project.
- `backups/` retains wiring and instruction recovery evidence.

Use `setup --adopt` to deliberately designate another same-repository regular
clone. Runtime skills resolve their actual source through symlinks.

Setup registers **Claude Code**, **Codex** and **Antigravity** at
`~/.claude/skills`, `~/.codex/skills` and `~/.gemini/antigravity-cli/skills`
(when Antigravity is present). Same-repository links converge; foreign entries
are preserved and reported, including aliases with the same frontmatter name.

- **T3 Code** is the primary host; its bindings use native delegation, browser and PR capabilities.
- **Grok** reads `~/.claude/skills` with Claude compatibility enabled.
- **Muse** reads `~/.agents/skills`, `~/.claude/skills` and `~/.codex/skills`, in that priority order; no separate target is needed. Check for shadowing registrations.
- **Hermes** needs the designated clone's `skills/` in `skills.external_dirs` in `~/.hermes/config.yaml`. Setup reads this configuration without changing it.
- **GBrain MCP** filesystem mode (`mcp.skills_dir`, `mcp.publish_skills=true`) serves entrypoint prose. Revision-bound shared-policy/reference delivery needs v2 publication and a no-checkout retrieval probe; neither is proven by local links. See [delivery limits](skills/conventions/delivery.md).

Managed policy pointers default to `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`;
Grok/Hermes pointers are opt-in. Muse/Antigravity global instruction bindings
are unsupported. `scripts/link-skills.sh --install-hook` enables post-pull
relinking; `--dry-run` previews links and `--unlink` removes this source's links.
For isolated experiments, set a temporary `HOME` and `WSTACK_HOME`. A shell-quoted,
whitespace-separated `SKILLPACK_TARGETS` value selects custom registration roots;
it suppresses full-machine retirement's settings/job inspection.

## Retire GStack and roll back

After merge and Will's go, run from the designated installation:

```bash
python3 "<install-root>/scripts/wstack-setup.py" retire-gstack
python3 "<install-root>/scripts/wstack-setup.py" retire-gstack --apply
python3 "<install-root>/scripts/wstack-setup.py" doctor
```

Inspect the JSON plan and resolve its errors before `--apply`. Retirement backs
up and moves evidenced GStack registrations, removes evidenced hooks and disables
the verified pull job. Ambiguous names are retained. Before retirement, doctor
reports known GStack collisions as information; afterward, returning registrations,
hooks or an enabled pull job fail doctor. Fresh Claude Code, Codex and Antigravity
sessions must verify the effective `ship` source. The [runbook](runbooks/bootstrap.md)
has the exact sequence and expected output.
Ambiguous hooks/settings, unverified pull-job guards and external-source ownership
errors fail doctor even before retirement. Evidenced legacy shadowing and
name-only ambiguous registrations are informational before retirement.

Keep the printed `BACKUP` path/ID under `$WSTACK_HOME/backups/cutovers/`:

```bash
python3 "<install-root>/scripts/wstack-setup.py" rollback '<printed-id>'
```

Rollback restores original wiring and settings bytes, preflights later edits,
and retains backups. Registrations and backups must share a filesystem. Retirement
preserves `~/.gstack` history, the pull script and its LaunchAgent; it does not
cancel an in-flight pull. Git source/pin recovery is separate from wiring rollback;
follow the receipt and [runbook](runbooks/bootstrap.md#rollback).

## Update

wstack checks at most once per hour with no idle background daemon:

- **Claude Code & Codex `SessionStart` hooks:** `wstack-setup.py setup` (and
  `hooks write|remove`) wires a fail-open `SessionStart` hook in
  `~/.claude/settings.json` and `~/.codex/hooks.json` running
  `wstack-setup.py update hook` under a ~5s budget. In `auto` mode it updates
  before turn 1 and prints a `wstack-update:` status line so leaf skills skip
  re-checking; in `ask`/`off` mode it does zero network I/O.
- **Leaf-skill & bootstrap fallback:** every owned skill carries a thin managed
  update-check preamble (kept in sync with `scripts/sync-update-preamble.py`)
  for hosts without `SessionStart` hooks (Antigravity, Muse, Grok, Hermes) and
  for `ask`-mode prompts.

Delegated/MCP-only runs skip local checks and prompts. Optional update choices
do not block ordinary work. Default `ask` offers **Update now**, **Always keep
me up to date**, **Not now** and **Never ask again**. Only Always enables
automatic updates; snoozes grow from 24 hours to 48 hours to a week.

```bash
python3 "<install-root>/scripts/wstack-setup.py" update check --force
python3 "<install-root>/scripts/wstack-setup.py" update
python3 "<install-root>/scripts/wstack-setup.py" update config auto  # opt in
python3 "<install-root>/scripts/wstack-setup.py" update config ask
python3 "<install-root>/scripts/wstack-setup.py" update config off
```

`skillpack-update` and `scripts/skillpack-update.py` remain public aliases to the
same updater. Consent, cache, lock and recovery stay in the designated clone's
`.git/skillpack-update/`. Updates fast-forward clean default-branch installs,
sync pinned submodules and relink. Local/ignored work, local commits, detached
HEADs and development worktrees are protected. Follow any incomplete-update
recovery result and collision warnings.

## Upstream, releases and checks

`skills/_vendored.json` records provenance and dispositions.
`bun scripts/sync-vendored-skills.ts check` is read-only (0 current, 1 needs review,
2 source/infrastructure error). Reviewed `apply [name]` updates tracked dependencies;
owned rewrites use `review pstack <disposition-id>` and explicit `--accept <full-head-sha>`.
Never schedule apply/accept. Installer updates do not apply upstream changes or
advance submodules with `--remote`.

`skills/improve` remains a separate submodule; develop it in its own repository,
then deliberately update its pin here. It is in the host manifest only because
it has no GBrain trigger list. [Release policy](docs/RELEASING.md) separates owned
pack/skill versions from upstream pins. Ship follows each repository's actual
version companions, generators, changelog format and gates.

```bash
git submodule update --init
bun run test
bun run test:e2e
gbrain skillpack doctor .
```

For isolated checks, use temporary `HOME`, `WSTACK_HOME`, `GBRAIN_HOME` and
`GBRAIN_AUDIT_DIR`; GBrain doctor writes an audit event even without fixes. Core
checks and quality badges are separate: the existing undeclared `manifest.llm_evals`
badge makes doctor exit 1 even when all five core checks pass.
