# Changelog

All notable changes to this skillpack are documented here (Keep a Changelog format).

## [Unreleased]

## [0.20.0] - 2026-12-17

### Changed
- `ship` 0.6.0 now requires Gemini Neon alongside the cross-family reviewer, including through `full-send` 0.2.1 and `full-stop` 0.2.1. Prior reviews count toward matching seats. <!-- wstack-release:ship-neon-review -->

## [0.19.0] - 2026-12-14

### Changed
- Synced vendored `statechart` 0.2.0 (adding Lean 4 proof checking, lemma graphs, proof trees, and audit reporting alongside TLA+/TLC, keeping the 64-file GBrain delivery cap and executable script bits) and `unslop` 0.1.1 to `cursor/plugins` @ `ff7fef59`.
- Updated `tstack`-derived workflow skills (`b4260d88`), `ship` 0.5.5, and `hill-climb` 0.1.1: made `full-stop` 0.2.0 standalone (unlinked from `full-send`, routing review/filing/babysitting through `ship` under a no-merge limit with immediate `WIP:` draft conversion on pushback, preserving `draft-only` status when `draft-only` applies); updated `ship` 0.5.5 with matching WIP-on-pushback `draft-only` handling, the ephemeral-proof vs permanent-CI-test bar (`Tests kept: none`), and harness human-readable model attribution; aligned `full-send` 0.2.0 with verified-head `expectedHeadSha` merges (no carry-forward auto-merge) and the ephemeral-proof bar; updated `council` 0.1.3 and `hill-climb` 0.1.1 to verify arrived findings before editing, discourage low-value/score-chasing tests and bloat, and guard PR growth (preserving `hill-climb`'s target blindness and `council`'s five-provider roster and 3-round cap); updated `modernize` 0.1.1 and `leaving-pr-comments` 0.1.1 (trusting harness/runtime/catalog human-readable model names by default).
- Adopted `mattpocock/skills` (`665a2d04`) updates across `tdd` 1.1.3 (mock drift guard), `wizard` 1.1.2 (guarded `tput` calls with `\033[2m` `DIM` fallback while preserving the bash 3.2 apostrophe fix), `teach` 1.2.4 (session-opened URL citation rule while keeping active local `GLOSSARY-FORMAT.md`), `domain-modeling` 1.1.2 (bold glossary cross-references and deleting superseded ADRs while keeping `Status: proposed` for unsettled drafts), and `grilling` 1.1.5 (finishing quick fact-finding lookups before the next question round), and cherry-picked `extract-taste` 0.1.1 runtime fixes (`measure.mjs` keychain flags and `canvas.js` no-flash layout and `pin()` on move/nudge while preserving local ground-token and `localStorage` size guards). <!-- wstack-release:upstream-skill-updates-20261214 -->

### Removed
- Removed the archived `in-your-own-words` skill (`skills/in-your-own-words/` and `test/in-your-own-words.test.ts`) from the repository, vendored registry (marked `excluded` under `pstack`), capability catalogs, and README.

## [0.18.0] - 2026-12-12

### Changed
- Replaced GPT Sol (`gpt-sol` and pinned `gpt-6.1-sol`) with latest GPT Astra (`gpt-astra`, resolving to the latest live release such as GPT-6.3 Astra) across all wstack roles (`default_subagent`, `implementer`, `reviewer_non_openai`, `researcher`, `source_analyst`, and `hill_climb.openai_implementer_option`) and reaffirmed GPT Astra as the lead seat on the five-provider `council_roster`, across `models.toml`, `models.md`, `policy.md`, `delegation.md`, `ship` 0.5.4, and `full-send` 0.1.4. <!-- wstack-release:replace-sol-with-gpt-astra-20261212 -->

### Removed
- Removed the `sol-loop` skill (`skills/sol-loop/`) from the skillpack, catalogs, capability map, vendored registry, workflow docs, and tests; `full-send` now delegates independent cross-family review directly to `ship`. <!-- wstack-release:remove-sol-loop-20261212 -->

## [0.17.0] - 2026-12-09

### Removed
- Removed the `swarm` skill (`skills/swarm/`) from the skillpack, catalogs, capability map, workflow docs, and tests, and marked `pstack/skills/swarm/` as excluded in `skills/_vendored.json`. <!-- wstack-release:remove-swarm-skill-20261209 -->

## [0.16.0] - 2026-12-09

### Added
- Added a fast, fail-open `SessionStart` updater entry point (`scripts/skillpack-update.py hook` / `wstack-setup.py update hook`, always exiting 0 under a ~5s wall-clock budget) wired into both Claude Code (`~/.claude/settings.json`) and Codex (`~/.codex/hooks.json`) by `wstack-setup.py setup`, `link`, `doctor`, `cutover`/`rollback`, and `hooks write|remove`. In `auto` mode it updates before turn 1 and prints a single `wstack-update:` status line so leaf skills skip re-checking; in `ask`/`off` mode it performs zero network I/O.
- Added a standardized managed update-check preamble across all 39 owned catalog leaf skills (synced and verified by `scripts/sync-update-preamble.py --write|--check`) so hosts without `SessionStart` hooks (Antigravity, Muse, Grok, Hermes) still run the once-per-interactive-session check on direct leaf-skill invocations without bloating GBrain MCP delivery bundles; updated `wstack` 0.1.3 and `skillpack-update` 1.2.0. <!-- wstack-release:sessionstart-hooks-and-leaf-update-preamble-20261209 -->

## [0.15.2] - 2026-12-08

### Changed
- Pinned non-OpenAI-authored Sol code reviews (`reviewer_non_openai` and `sol-loop`) to GPT-6.1 Sol (`gpt-6.1-sol`) instead of GPT-6.2 Sol across `models.toml`, `models.md`, `policy.md`, `delegation.md`, `ship` 0.5.3, and `sol-loop` 0.1.3 (per GBrain `software/theo-stop-trusting-gpt-6-2` and empirical T3 review-loop history), keeping non-review Sol roles on latest `gpt-sol` and OpenAI-authored reviews on latest `claude-opus`. <!-- wstack-release:pin-gpt-6-1-sol-reviews-20261208 -->

## [0.15.1] - 2026-12-06

### Changed
- Added queryable `REVIEW_OVERRIDE` logging (modeled on the former `GEMINI_FLUB` log tag) across `ship` 0.5.2, `sol-loop` 0.1.2, `interrogate` 0.2.4, and `full-send` 0.1.3: whenever a review finding is booted/overridden, the lead tells the user what was booted, why, and a confidence interval, and logs a structured `REVIEW_OVERRIDE` line tagged with lead model, reviewer model, confidence interval, and T3 thread (when available; omit if none) in the final reply and PR description. <!-- wstack-release:review-override-logging-20261206 -->

## [0.15.0] - 2026-12-06

### Added
- Added `extract-taste` 0.1.0 (adapted from `ibelick/skills` under MIT) to measure websites, images, videos or apps into checked, interactive HTML/CSS design-language canvases in `taste/<slug>/`, with zero-dependency CDP bug fixes (leaked 30s timeout timer, CHECK whitespace regex, blank-canvas detection, scoped consent handling, srcset/gitignore source guards, CDP error handling, modern CSS color resolution, `--no-text` support) and regression tests. <!-- wstack-release:extract-taste-20261206 -->

## [0.14.1] - 2026-12-05

### Changed
- Gave the owning lead explicit "judge of the judges" decision authority over adversarial reviewer pushback across `ship` 0.5.1, `sol-loop` 0.1.1, `interrogate` 0.2.3, and `full-send` 0.1.2: leads may overrule scope creep, contrived or synthetic out-of-scope edge cases, nits, and over-engineered guards with logged rationale in the PR description and handoff rather than chasing reviewer `APPROVE`, while genuine reproducible correctness, security, or data-loss defects in the intended case still require fixes or user escalation.
- Added a 3-round cap, default nit decline, and diff-growth brake (>50% or >300 LOC over the pre-review diff) to `ship` (and matching diff-growth brake to `sol-loop`), tightened `interrogate` so synthetic out-of-scope repro scripts route to `Noted`/`Dismissed` instead of `Act on`, and prevented `full-send` + `ship` double-looping when a non-OpenAI author already completed cross-family `sol-loop` without risk escalation. <!-- wstack-release:lead-review-override-guardrails-20261205 -->

## [0.14.0] - 2026-11-29

### Changed
- `ship` 0.5.0 now watches opened/updated PRs through checks and feedback and merges the verified head directly once the merge gate passes (or enters a repo-required merge queue bound to that head, never carry-forward auto-merge). Explicit no-merge limits (`full-stop`, PR-only, draft-only, local-only, no-push) and parent-owned landing (`full-send`) are preserved; release publication and deployment remain separately gated. `ship` also joins `full-send` and `full-stop` in keeping PRs watched after open with the 60-turn fresh-thread handoff. <!-- wstack-release:ship-merge-pr-20261129 -->

## [0.13.0] - 2026-11-23

### Added
- `hill-climb` 0.1.0: pick the hill (programmatic oracle, blind judge rubric or
  hybrid) and models at intake, pin the baseline with a local tag, then run
  bounded iterate-and-score rounds with target-blind judges, lead triage
  ("judge of the judges"), ratchets and plateau/local-maximum escapes. Defaults
  implementers to same-type parent subagents while offering the OpenAI
  implementer option from `skills/conventions/models.toml`. Distilled from
  Will's Nov 2026 blind-target council polish loops and GBrain
  `concepts/hill-climbing`. <!-- wstack-release:hill-climb-20261123 -->
- `skills/conventions/models.toml`: single structured model catalog (roles,
  `council_roster`, `hill_climb` defaults and `approval_gated` entries) using
  unversioned family selectors that resolve to the latest release across the
  board; `publication.mjs` classifies `.toml` files as delivered references.

### Changed
- Model role policy and pack skills (`models.md`, `delegation.md`, `policy.md`,
  `ship`, `interrogate`, `swarm`, `look-at-this-tweet` 0.1.1,
  `benchmark-checklist`, `codebase-design`) now resolve to latest unversioned
  model families from `skills/conventions/models.toml`; `x_research` (covering
  Twitter/X research and `look-at-this-tweet`) unifies on latest `grok`.

## [0.12.3] - 2026-11-21

### Changed
- Ship now defaults to a single cross-family reviewer (latest Claude Opus for OpenAI authors, GPT-6.2 Sol/Astra for non-OpenAI authors) and escalates to multi-seat interrogate or council on risk; pure comment/formatting cleanup and clean rebases with unchanged dependencies preserve eligible reviews in receipt reuse. Ship 0.4.2, interrogate 0.2.2, and full-send 0.1.1. <!-- wstack-release:ship-cross-family-review-20261121 -->

## [0.12.2] - 2026-11-21

### Changed
- The council Astra seat now uses GPT-6.2 Astra (`gpt-6.2-astra`), including
  reviewers and auto-council seats drawn from the shared roster.
  <!-- wstack-release:council-astra62-20261121 -->

## [0.12.1] - 2026-11-21

### Removed
- Removed the council jester guest, its Gemini 4 Argon exception and flub logging.
  Gemini 4 Neon remains a full, scored council member.
  Council 0.1.2 and ship 0.4.1 remove the guest instructions from review workflows.
  <!-- wstack-release:remove-council-jester-20261121 -->

## [0.12.0] - 2026-11-20

### Changed
- The council roster gains Gemini 4 Neon (`gemini-4-neon`, through
  Antigravity) as a fifth, full, scored member, so `council` now seats five
  providers and `interrogate` and `auto-council` seats may draw Neon. Neon is
  the only Google model allowed outside the Argon guest seat, and only in the
  roster; Gemini 4 Argon stays a read-only, unscored guest.
  <!-- wstack-release:council-neon-20261120 -->
- The shared subagent default moves from GPT-6.1-sol to GPT-6.2-sol
  (`gpt-6.2-sol`) in every role and skill that names it.

## [0.11.0] - 2026-11-17

### Added
- `prune-tests`, tracked from caldoai/skills at `bd73b2e`: delete or rewrite
  tests that guard no behavior (tests of removed code, tests no change could
  fail, tests tied to the implementation, duplicates) and production code that
  only served them. Upstream instructions are preserved; only packaging
  metadata and a fuller routing description are added.
  <!-- wstack-release:prune-tests-20261117 -->

### Changed
- `ship` 0.4.0 runs `prune-tests` before review on the tests its diff adds or
  edits and on tests the change left guarding removed code. The rest of the
  suite is left alone; a wider pruning need is reported as a finding.

## [0.10.0] - 2026-11-08

### Added
- `state-machines`: find the implicit state machines in a repository starting
  from the last inventory record, record each family with a keep, make-explicit,
  bug or verify disposition, have it challenged, then hand fixes to implementers
  and interleaving machines to `create-formal-verification-skill`. Added after
  the 3 and 5 Nov catalog-ops runs of Steve Ruiz's prompt re-derived the same
  inventory twice. <!-- wstack-release:state-machines-20261108 -->
- `statechart`, tracked from Poteto's PStack at `6b03002`: check a TLA+ model
  with TLC and draw it as a Mermaid statechart with the shortest path to each
  rule that breaks. Instructions, scripts and explicit-only invocation are
  preserved, including the executable bits on its launcher and Java test
  helper; only packaging metadata and a tracked `pstack/skills/statechart/`
  disposition are added. Its first run installs TLC and Java through mise and
  needs the network unless `TLA2TOOLS` and `JAVA` are set.
  `create-formal-verification-skill` points at it for drawing the model it
  writes.

### Changed
- `bun run test` and `bun run test:e2e` now run only `./test/` and `./e2e/`, so a
  vendored skill's own test suite (statechart ships one that needs Java and
  TLC) is not picked up by the pack's unit run.
- `create-formal-verification-skill` 0.1.1 names `/statechart` as the checker
  and chart for a TLA+ state machine it writes.

## [0.9.0] - 2026-11-08

### Added
- `look-at-this-tweet`: read a shared X post, its thread, replies and linked
  pages through Grok 4.7 (the roster model with X access, unless Will names
  another), then answer the question asked about it. No GBrain filing, council
  or deep research without a request. Added after the 18 Oct to 8 Nov usage
  audit found seven link-drop threads with no matching route. <!-- wstack-release:usage-audit-20261108 -->

### Changed
- `ketchup` now covers a chat, a project or an epic. For project and epic scope
  it reads GitHub first (issues, PRs, checks, merge state), then the threads that
  touched those issues and their recorded state, and reports a checklist per
  item with a diagram when dependencies matter. New cues: "where do we sit on",
  "where do we stand", "status of the epics", "what happened here".
- Survivors absorb the archived skills' routes: `how` answers rationale and
  walkthrough questions, `recall` covers session lessons, `grilling` records
  glossary/ADR decisions on request through `domain-modeling`, `automate-me`
  writes a recurring-work spec, `create-verification-skill` maintains an existing
  verification skill, and `architect` builds isolated candidates when a
  comparison needs them. `models.md` names Grok 4.7 as `look-at-this-tweet`'s
  X reader.
- `capabilities.json` gains an `archived` status with `route_to`; catalog tests
  require archived owners to exist in git, stay out of both catalogs and carry
  no automatic edges.

### Removed
- Archived from every catalog and route, directories kept in git: `arena`,
  `blast-radius`, `correct`, `explain-work`, `explainer-video`, `grill-with-docs`,
  `in-your-own-words`, `ingestion-thread`, `longform-digest`, `loop-me`,
  `maintain-verification-skill`, `make-bot-ui`, `reflect` and `why`. Each was
  loaded in two sessions or fewer across T3 Code, Claude Code and Codex between
  18 Oct and 8 Nov 2026, and none was ever invoked by name. Installed links to
  them are removed on the next update.

## [0.8.3] - 2026-11-08

### Changed
- `interrogate` reviewers now try to break the change and prove each defect
  with a run against the real code, such as a failing test, a repro script or
  command output, and the lead reruns that command before a finding reaches
  **Act on**. Unlike upstream PStack's 2026-10-27 rewrite, design and
  maintainability findings a run cannot show stay in **Consider** and **Noted**
  instead of being dropped, and an unproven defect claim is reported with the
  run that would settle it. `ship` reviews inherit this. <!-- wstack-release:upstream-sync-20261108 -->
- Every delegated child now starts with a fresh context window, never a fork of
  the parent conversation, following Matt Pocock's skills. A forked child
  inherits the parent's conclusions, which defeats independent review.
- `council` now addresses outstanding PR comments, fixes known issues and runs
  relevant checks before the audit, from upstream tstack, and `full-stop` also
  triggers on a closing "Full stop." that reads like emphasis.
- Upstream nits: `grilling` words each question so a plain "yes" accepts the
  recommendation; `tdd` notes what each candidate seam catches and misses;
  `figure-it-out` proves a forced red by diffing against a pristine copy;
  `teach` varies the position of the correct quiz answer; the `wizard` template
  takes upstream's readline, `.env` quoting, symlink, EOF and browser-opener fixes.

## [0.8.2] - 2026-10-29

### Changed
- `ship` now runs `no-comments` on the change's own diff before review, as
  upstream PStack's PR flow did, so reviewers see the cleaned code. The pass
  stays evidence-first. It keeps unresolved safety warnings and never deletes
  comments in bulk. `full-send` and `full-stop` file their PRs through `ship`,
  so their runs get the same cleanup. When a review ran first, as full-send's
  `sol-loop` does, ship reviews the files the cleanup changed. <!-- wstack-release:ship-no-comments-20261029 -->

## [0.8.1] - 2026-10-26

### Changed
- A `full-send` or `full-stop` run now hands off to a fresh thread on the same
  worktree at the roughly 60-turn context checkpoint instead of stopping, at most
  twice; after that, or on a host that cannot launch threads, it stops and asks
  with the question tool. <!-- wstack-release:full-send-handoff-20261026 -->
- The council roster is now GPT Astra, Claude Opus, Muse Wonder Full and
  Grok 4.7: Grok 4.7 joins and Astra takes Sol's place. `council` uses all four,
  and `interrogate` reviewers and `auto-council` seats spread across them, led by
  Astra. `sol-loop` and the other Sol defaults are unchanged.

## [0.8.0] - 2026-10-26

### Added
- Add tstack's `council`, `full-send`, `full-stop`, `sol-loop`, `modernize`
  and `leaving-pr-comments` as tracked upstream skills at `7de017b`. Their
  instructions are preserved, except that full-send files and babysits its PR
  through `ship` and accepts a helper agent's test log it has read as proof,
  and council stops after 3 rounds unless Will asks for more. <!-- wstack-release:tstack-skills-20261026 -->

### Changed
- Model policy defines one council roster: GPT Sol, Claude Opus and Muse Wonder Full.
  `council` uses all three, and `interrogate` reviewers and `auto-council`
  seats now draw from it instead of using Sol for every seat. The Google ban
  names Gemini 4 Argon and Antigravity explicitly, with one exception: council
  may seat Gemini 4 Argon as a read-only guest whose score is ignored, only to
  log its mistakes under `GEMINI_FLUB`; it never counts as a member or drives
  changes.
- The README and workflow flowcharts end with either Will merging or
  `full-send` merging at its merge gate.
- `ship` treats a `sol-loop` approval, or a `council` round where every member is
  satisfied or has only nits open, on the current diff as its completed review
  step (a rebase that leaves the diff unchanged keeps it current), and keeps watching after PR open while `full-send` or
  `full-stop` is running.
- `ship` adopts tstack's PR title and description rules, a secrets check before
  submission, PR-size discipline for review findings, and watcher rules: act
  only on feedback newer than the latest push, check for a branch behind its
  base before calling a PR ready, and stay silent on no-op wakes. Replies to
  review threads go through `leaving-pr-comments`.

## [0.7.0] - 2026-10-20

### Added
- Add `unslop` as a separate tracked upstream skill from Poteto's PStack at
  `75fabace`. Preserve all 28 editing rules, examples, punctuation restrictions
  and explicit-only invocation; add only skillpack packaging metadata. <!-- wstack-release:unslop-original-20261020 -->

### Changed
- Technical-writing allows the separately requested unslop pass while retaining
  documentation coverage and factual verification.
- Invoking ship now explicitly authorizes the scoped commit, branch push and PR
  creation/update after review and required checks pass, without another
  publication prompt. Merge and release authority remain separate.

## [0.6.1] - 2026-10-20

### Changed
- Apply Oct 20 WStack policy for scoped orchestrators, GPT-6.1-sol workers, bounded gates and release handoffs. <!-- wstack-release:wstack-oct20-policy -->

## [0.6.0] - 2026-10-19

### Added
- Add Mermaid guides to the README, workflow reference and bootstrap runbook for routing, PR completion, decisions, context and live cutover recovery.
- Make wstack the owned workflow for review, verified repairs, documentation, recoverable release preparation and PR handoff, with reversible GStack retirement. <!-- wstack-release:wstack-first-slice -->
  Shared host/model/delegation guidance and map-generated help preserve one task
  owner. `ship` and `interrogate` include deterministic release/receipt helpers,
  documentation-impact checks and the owned release policy. `show-me-your-work`
  adds stable project identity, separate runs, atomic state/handoffs and serialized,
  spreadsheet-safe TSV appends. The GBrain v2 closure is declared but unpublished.
- Repeatable setup/doctor preserves preferences/history, converges same-repository
  links, reports effective-name collisions, manages policy references and supports
  explicit cutover backups with exact rollback.
- Complete pinned PStack dispositions distinguish tracked merges, comparison-only
  owned rewrites and exclusions. Read-only drift status exposes additions,
  removals, missing bases, broken references and conflicts; activated mappings
  describe the implemented owners across the complete catalog.
- `skillpack-update`: saved opt-in update choices, hourly caching through the shared
  session bootstrap, escalating snoozes, and an off switch. Updates fast-forward clean
  installs on origin's default branch, sync pinned submodules, and refresh skill links.
  Local work and development worktrees are preserved; failed setup is reported explicitly.
- `auto-council` runs an unattended panel with four to eight isolated seats, one
  objection round, handle-based completion, complete packets on reruns and a
  framing attack. It reports Mechanical, Taste and Will-only calls, preserves
  dissent and supports a fresh synthesizer; sufficient briefs skip redundant intake.
- Vendored `in-your-own-words` from `cursor/plugins` pstack @ `c86f349b` (user-invoked playback of the user's goal and problem). `wait-what` still re-pitches the last message.
- `docs/WORKFLOW.md`: routes scaled by task scope, with every retired GStack route
  assigned an owned capability or explicit interim action. README, bootstrap and
  pack description now make wstack the default and document setup and exact rollback.
- `scripts/link-skills.sh` automatically symlinks every manifest skill into `~/.gemini/antigravity-cli/skills`
  when `~/.gemini/antigravity-cli` is present, alongside `~/.claude/skills` and `~/.codex/skills`.
- Muse support, documented in README, bootstrap runbook and `link-skills.sh`: Muse 1.4.8 reads `~/.agents/skills`,
  `~/.claude/skills` and `~/.codex/skills` (that priority order), so the existing links cover it with no new target.
- `link-skills.sh --install-hook` (post-merge hook relinks on every pull); the script now prunes links
  for skills that left the manifest or whose target is gone.
- `scripts/upstream-check.sh` + weekly `com.willtraweek.skillpack-upstream-check` LaunchAgent: read-only
  drift report that the gbrain watchdog turns into a Telegram alert. Never applies.
- README skills table covers the current catalog and conventions reference library.
- Add the investigation family: `figure-it-out` for reproduced bug repairs and
  sustained implementation, `how` for behavior, `why` for source-grounded rationale,
  and `blast-radius` for hidden change impact.
- Add `architect`, `arena` and `swarm` for scoped architecture, compared artifacts
  and useful parallel work. Add reusable journey verification, verification upkeep,
  bounded invariant checks and `benchmark-checklist` for defensible measurements.
- Add standalone documentation coverage and writing, TypeScript modeling guidance,
  safe comment audits, plain code explanations and bot UI workflows, backed by
  24 conditional principle references.
- Add `automate-me`, `recall`, `reflect`, `correct` and `ketchup` for evidence-backed
  conventions, validated context pickup, session lessons, checked corrections and
  current progress. Inferred preferences remain inactive until accepted.
- Add explicit complete GStack retirement: an evidence-based plan, registration
  and hook removal, a background-updater guard, verified pull-job disabling,
  phase-aware doctor and retained backups with exact wiring rollback. Live
  retirement and fresh-host acceptance remain pending; history, the pull script
  and LaunchAgent are preserved.

### Changed
- Shared policy: decide and continue on reversible choices with a recommendation, within existing authority.
- Model roles: delegated subagents default to GPT-6.1-Sol or Grok 4.7 for cost; no Google model (including Gemini) is ever used; Claude Fable runs only with Will's manual approval, with Claude Opus used instead.
- `adversarial-thinking` 0.5.1: description names the hand-off to `auto-council` for unattended runs, so the two
  skills don't route on the same job.
- `tdd` 1.1.1 reuses accepted plans/public contracts without requiring a GStack Test
  Plan or invoking GStack helpers. Supplied Critical Paths remain useful behavior
  contracts. Cleanup and test pruning are direct; review/PR work uses owned
  `interrogate`/`ship`. `codebase-design` 1.1.1 checks new seams in any accepted task plan.
- Communication helpers `wait-what`, `in-your-own-words` and `grill-with-docs`
  permit their natural-language cues without unsolicited playback or interviews.
- Move installer startup checks from leaf skills to wstack's shared bootstrap,
  retaining explicit `skillpack-update` and existing consent/recovery protections.
- Extend ship for existing three-/four-part releases, explicit synchronized version
  companions, dated changelogs and complete documentation-impact checks. Preserve
  repository-owned release commands, one release intent and no-op resumes.
- Reshape personal decision, research, ingestion, digest, workflow and learning
  skills around sufficient briefs and conditional procedures. Preserve unattended
  panel guarantees, neutral source digestion and durable mastery records.
- Refine TDD, requested interviews, module/domain design, explanation repair,
  goal playback, guided human setup and rendered explainers. Preserve useful
  failing-before checks, behavior and safety constraints; retain upstream licenses.
- Route explicit updates through `wstack-setup.py update`, retaining the
  `skillpack-update` alias and the existing consent/cache/recovery state. Retire
  the upstream worktree-deletion/audit playbook without a replacement.
- Document every available owner and the GStack replacement gaps, with the live
  retirement/fresh-session/rollback sequence reserved for merge and Will's go.
- Ground conventions in the live laptop audit without adding a standing rule,
  retaining its source limits and inactive proposals. Document T3's inline HTML
  visuals; editable diagram-file export remains a gap.

### Fixed
- Recover retirement safely when an outside writer changes a target after backup:
  pre-mutation aborts permit retry, and rollback preserves entries never touched
  by the transaction while recovering interrupted moves, writes and relinks.
- Preserve unrelated foreign skill names during setup, require isolated state for
  custom-target setup, share registration locks across temporary roots, and keep
  no-op relinks/setup from invalidating cutover rollback. Unchanged rollback
  entries preserve later work; unreadable foreign skills warn without blocking
  owned links, foreign-byte decoding retains effective-name collision checks, and
  repeated cutover selections preserve correct owned links. Shared locks reject
  unsafe directories and symlinks. Ship verifies remote base freshness and reports
  unavailable independent review before a merge-ready handoff.
- Narrow ship's phrase triggers to avoid matching unrelated words, rephrase routing
  fixtures, and guard routing/lint regressions with GBrain's resolver against recorded
  baseline debt. Cutover guidance requires a fresh Claude session and doctor check
  after GStack's SessionStart hook re-renders registrations.
- Handle large release histories without Git stdout-buffer failures during ship.
- Preserve already-authorized cold recovery without a new launch gate. Distinguish
  plain transcript filing from the agent decision trail, route concurrent run
  identity to its owner, and bind reusable ship evidence to reproducible snapshots.
- Remove ordinary-language trigger collisions, restore personal workflow guarantees,
  centralize principle references, and generate current delivery declarations for
  all 43 catalog skills. Local validation does not claim remote publication.

## [0.5.0] - 2026-10-06

### Added
- Vendored `codebase-design` and `tdd` from `mattpocock/skills` @ `6fd94792`, each with a local
  "Local wiring" section (tdd's refactor stage → gstack `/simplify` + `/review`, `/test-audit` for
  pruning, injected-HOME rule; codebase-design → `improve`, gbrain storage engine as the canonical seam).

## [0.4.0] - 2026-10-06

### Added
- Vendored from `mattpocock/skills` @ `6fd94792`: `grilling`, `grill-with-docs`, `domain-modeling`,
  `wizard`, `wait-what` (gbrain frontmatter + routing evals added locally). `grilling` was already a
  hard dependency of `loop-me` but had never been vendored.
- `scripts/link-skills.sh` — symlink install of every manifest skill into `~/.claude/skills` and
  `~/.codex/skills` (idempotent, never clobbers foreign entries, `--dry-run` / `--unlink`).

### Changed
- `teach` and `loop-me` synced to upstream `6fd94792` (upstream punctuation pass; `loop-me` grilling now
  asks a round of questions at a time). Local gbrain adaptations kept.
- Bootstrap runbook and README now point Claude Code / Codex at `link-skills.sh` instead of the
  never-created `~/.agents/skills` links.

## [0.3.0] - 2026-10-02

### Added
- `explainer-video` — Karpathy's 3Blue1Brown-style narrated explainer as a discardable MP4
  (topic → scene plan → Manim CE → ElevenLabs or local TTS → ffmpeg). Helper:
  `skills/explainer-video/scripts/explainer-video.mjs` (preflight, plan validation, mux argv).

## [0.2.0] - 2026-09-28

### Changed
- `improve` is now a git submodule at `skills/improve` referencing `willtraweek/improve` (was a vendored
  copy synced by `sync-vendored-skills.ts`). Pinned at `9362d23`; bump with
  `git submodule update --remote skills/improve`. The gbrain-only trigger list and routing evals for
  improve were dropped; it is listed in `skills/manifest.json` (gbrain MCP catalog) but not in
  `skillpack.json`.

### Added
- `skills/manifest.json` — explicit gbrain MCP catalog listing (needed for improve's nested SKILL.md),
  guarded by `test/catalog-manifest.test.ts`.

## [0.1.0] - 2026-09-28

### Added
- Initial skillpack, moved out of the private gbrain fork: longform-digest, ingestion-thread,
  adversarial-thinking, brain-deep-research, improve, teach, loop-me.
- `improve` now vendors Will's modernized fork (`willtraweek/improve@9362d23f`, v2.0.0) instead of
  `shadcn/improve@03369ee6d`; `references/audit-playbook.md` and `references/example-plan.md` dropped
  to match it.
- Routing evals for ingestion-thread, adversarial-thinking, brain-deep-research; a fifth loop-me intent.
- `scripts/sync-vendored-skills.ts` + `skills/_vendored.json` (vendoring tooling from the fork).

### Removed (not carried over from the fork)
- daily-household-report, ralph-loop, session-understanding-coach, grilling, writing-great-skills,
  resolving-merge-conflicts — no evidence of use; recoverable from `willtraweek/gbrain-private` history.
