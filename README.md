# wstack · skillpack

Will's owned agent skills and working conventions, packaged as a
[GBrain skillpack](https://github.com/garrytan/gbrain/blob/master/docs/skillpack-anatomy.md).
`wstack` routes by the requested result. `ship` reviews and finishes a change,
checks documentation and release metadata, and hands Will a PR ready to merge.
The [workflow](docs/WORKFLOW.md) explains how the owners work together.

GStack is retired from this workflow. The replacement skills and reversible
retirement tooling are implemented; live retirement, fresh-host selection and
GBrain publication still need acceptance. Run the [bootstrap runbook](runbooks/bootstrap.md)
only after these changes reach `master` and Will authorizes the live operation.

## How work flows

Start with the result wanted. For a code change, the path ends with a reviewed
PR for Will to merge, or merged by `full-send` when Will says "full send".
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
    implement -->|"PR requested"| ship["ship: review, verify, docs and release metadata"]
    ship --> pr["PR ready to merge"]
    pr -->|"Default or full stop"| will["Will merges"]
    pr -->|"Full send"| fullsend["full-send merges at its merge gate"]
```

See [WORKFLOW](docs/WORKFLOW.md) for the routes, repair loops and decision rules.

## Skills by job

<!-- wstack-catalog:start -->

### Implement and deliver

| Skill | Result |
| --- | --- |
| [`figure-it-out`](skills/figure-it-out/SKILL.md) | Diagnose and fix bugs with reproduced causes and regression evidence, or carry a substantial implementation through a concrete completion check. |
| [`ship`](skills/ship/SKILL.md) | Review and finish the current change, update affected documentation and release metadata, and open or update a pull request ready for the user to merge. |
| [`full-send`](skills/full-send/SKILL.md) | Takes a change to a merged PR with nobody watching: proves it, reviews it, files it, babysits it, merges it. Say "full send". |
| [`full-stop`](skills/full-stop/SKILL.md) | Same as `full-send`, but stops when the PR is ready for you to merge. Say "full stop". |
| [`modernize`](skills/modernize/SKILL.md) | Rebases an old PR and decides if it should still exist. Say "modernize this PR" or "rebase this PR". |
| [`leaving-pr-comments`](skills/leaving-pr-comments/SKILL.md) | Formats comments that an agent posts on your behalf. Used automatically. |
| [`interrogate`](skills/interrogate/SKILL.md) | Independently challenge a code change or design, prove objections with runs against the real code, and synthesize actionable findings. |
| [`sol-loop`](skills/sol-loop/SKILL.md) | Reviews a change with GPT Sol in a loop until both agents agree. Say "sol loop". |
| [`council`](skills/council/SKILL.md) | Gets review from four models from different providers (GPT Astra, Claude Opus, Muse Wonder Full, Grok 4.7), and loops until they agree, for up to 3 rounds. Say "council". |
| [`blast-radius`](skills/blast-radius/SKILL.md) | Check what a change could break beyond its diff and test the facts its safety depends on. |
| [`swarm`](skills/swarm/SKILL.md) | Coordinate useful parallel workers with exact revisions, isolated outputs and a consolidated coverage report. |
| [`wizard`](skills/wizard/SKILL.md) | Generate a guided script for setup or cutover steps that require human access or judgment. |

### Design and decide

| Skill | Result |
| --- | --- |
| [`architect`](skills/architect/SKILL.md) | Sketch interfaces, module ownership and data flow, compare useful alternatives, and review an architecture plan before implementation. |
| [`arena`](skills/arena/SKILL.md) | Compare isolated candidate artifacts against one brief and revision, obtain independent judgment, and verify a coherent synthesis. |
| [`codebase-design`](skills/codebase-design/SKILL.md) | Design simpler module interfaces and choose where behavior belongs. |
| [`domain-modeling`](skills/domain-modeling/SKILL.md) | Clarify domain concepts and relationships, maintain GLOSSARY.md, and record consequential tradeoffs in ADRs. |
| [`improve`](skills/improve/skills/improve/SKILL.md) | Audit a codebase, identify worthwhile improvements or product directions, and write self-contained plans for another agent to execute. |
| [`adversarial-thinking`](skills/adversarial-thinking/SKILL.md) | Pressure-test a difficult decision through a live Socratic dialogue, exposing assumptions, counterarguments, and stronger options. |
| [`auto-council`](skills/auto-council/SKILL.md) | Run an independent panel on a difficult decision and return a recommendation with evidence, dissent, assumptions, and unresolved questions. |
| [`grilling`](skills/grilling/SKILL.md) | Interview the user to clarify a plan or decision, asking focused questions with recommended answers. |
| [`grill-with-docs`](skills/grill-with-docs/SKILL.md) | Interview the user about a design and capture settled concepts in GLOSSARY.md and consequential decisions in ADRs. |

### Verify and measure

| Skill | Result |
| --- | --- |
| [`tdd`](skills/tdd/SKILL.md) | Implement a feature or fix through a failing behavior test followed by the smallest passing change. |
| [`create-verification-skill`](skills/create-verification-skill/SKILL.md) | Create and register a project verification skill, proven by driving a real user journey with existing tools. |
| [`maintain-verification-skill`](skills/maintain-verification-skill/SKILL.md) | Keep an existing project's verification skill, harness and journey map accurate through affected-journey maintenance or a full audit. |
| [`create-formal-verification-skill`](skills/create-formal-verification-skill/SKILL.md) | Check a consequential invariant that ordinary tests cover poorly using a feasible formal or bounded check, and create a reusable project skill when warranted. |
| [`benchmark-checklist`](skills/benchmark-checklist/SKILL.md) | Design and vet measurements using the project's existing harness, with correct-work and error checks alongside speed or quality. |

### Explain, write and build

| Skill | Result |
| --- | --- |
| [`how`](skills/how/SKILL.md) | Trace code and runtime flow into a cited explanation of how a subsystem works, where behavior lives, and which boundaries it crosses. |
| [`why`](skills/why/SKILL.md) | Investigate the reasons behind code or a design decision across relevant history, GBrain and available workspace sources. |
| [`explain-work`](skills/explain-work/SKILL.md) | Explain a code change or subsystem plainly, connecting its purpose, behavior and design reasons to the reader's question. |
| [`technical-writing`](skills/technical-writing/SKILL.md) | Write or update technical documentation and check its coverage against actual behavior. |
| [`unslop`](skills/unslop/SKILL.md) | Cut AI tells from any writing using Poteto's original checklist, including its punctuation rules. Explicit invocation only. |
| [`typescript-best-practices`](skills/typescript-best-practices/SKILL.md) | Improve TypeScript models, signatures and validation so their guarantees match runtime behavior. |
| [`no-comments`](skills/no-comments/SKILL.md) | Review comments and suppressions for stale claims or code that can express its intent more clearly. |
| [`make-bot-ui`](skills/make-bot-ui/SKILL.md) | Build a page or dashboard whose controls send structured actions to a bot through a server-side webhook adapter. |
| [`explainer-video`](skills/explainer-video/SKILL.md) | Create a short narrated animation that explains an idea through visual reasoning. |

### Research and learn

| Skill | Result |
| --- | --- |
| [`brain-deep-research`](skills/brain-deep-research/SKILL.md) | Research a question using GBrain context and current sources, producing a cited brief or report. |
| [`ingestion-thread`](skills/ingestion-thread/SKILL.md) | Research supplied links and save useful, cited knowledge to GBrain with provenance and retrieval checks. |
| [`longform-digest`](skills/longform-digest/SKILL.md) | Create source-faithful chapter notes and a whole-work synthesis from long-form nonfiction books, podcasts, or videos. |
| [`teach`](skills/teach/SKILL.md) | Build and continue a learning program with practice, spaced review, and evidence of mastery. |

### Context and conventions

| Skill | Result |
| --- | --- |
| [`wstack`](skills/wstack/SKILL.md) | Apply shared working conventions and route a task to its owning capability. |
| [`show-me-your-work`](skills/show-me-your-work/SKILL.md) | Keep the agent’s own decision trail and handoff for substantial implementation or investigation. |
| [`recall`](skills/recall/SKILL.md) | Recover the relevant decisions and resume point from scoped history, GBrain, and current workspace or PR evidence. |
| [`automate-me`](skills/automate-me/SKILL.md) | Update the instructions agents follow from your actual words and working preferences. |
| [`reflect`](skills/reflect/SKILL.md) | Extract useful lessons from a conversation and separate observed failures, proposed changes, and accepted changes. |
| [`correct`](skills/correct/SKILL.md) | Turn a supported recurring mistake into a scoped structural fix or check, and prove it catches the old failure. |
| [`ketchup`](skills/ketchup/SKILL.md) | Catch you up on this chat's progress and current PR or agent state, with only decisions or steps that actually need you. |
| [`loop-me`](skills/loop-me/SKILL.md) | Turn recurring work into an executable workflow spec with clear triggers, inputs, outputs, and exceptions. |
| [`in-your-own-words`](skills/in-your-own-words/SKILL.md) | Play back the user's goal and the problem they are trying to solve. |
| [`wait-what`](skills/wait-what/SKILL.md) | Re-explain the previous answer in plain language with the missing context. |
| [`skillpack-update`](skills/skillpack-update/SKILL.md) | Update the installed skillpack or manage its update preference. |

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

wstack checks once per interactive session, with network results cached for an
hour. Delegated/MCP-only runs skip local prompts. Optional update choices do not
block ordinary work. Default `ask` offers **Update now**, **Always keep me up to
date**, **Not now** and **Never ask again**. Only Always enables automatic updates;
snoozes grow from 24 hours to 48 hours to a week. No idle daemon runs.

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
bun test test
bun test e2e
gbrain skillpack doctor .
```

For isolated checks, use temporary `HOME`, `WSTACK_HOME`, `GBRAIN_HOME` and
`GBRAIN_AUDIT_DIR`; GBrain doctor writes an audit event even without fixes. Core
checks and quality badges are separate: the existing undeclared `manifest.llm_evals`
badge makes doctor exit 1 even when all five core checks pass.
