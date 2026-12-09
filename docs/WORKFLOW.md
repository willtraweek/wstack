# Workflow: wstack

`wstack` loads shared conventions and chooses a skill by the requested result.
The [capability map](../skills/wstack/references/capability-map.md) describes
boundaries; the [machine map](../skills/wstack/references/capabilities.json)
owns availability and automatic helper contracts. Every listed capability is
implemented. Local registration still needs fresh-session verification.

One owner carries the task, PR and release intent. Helpers return scoped evidence
or artifacts. Reuse adequate plans and known answers; scale review and verification
to the work. Claude Code and Codex run the updater automatically via managed
`SessionStart` hooks, while the shared bootstrap and leaf-skill preamble provide
the once-per-interactive-session fallback on hosts without hooks; setup/update
and its `skillpack-update` alias share saved consent and recovery.

## Choose by result

These are the main routes. The table below includes the narrower cases.

```mermaid
flowchart LR
    result{"What result is wanted?"}
    result -->|"Bug or unfinished work"| repair["figure-it-out"]
    result -->|"Clear feature"| implement["Implement directly; tdd for useful test-first slices"]
    result -->|"Unsettled design"| design["architect; compare candidates when they help"]
    result -->|"Hard decision"| decision{"Live or unattended?"}
    decision -->|"Live dialogue"| live["adversarial-thinking"]
    decision -->|"Unattended panel"| panel["auto-council"]
    result -->|"Research or an X link"| research["brain-deep-research for research; look-at-this-tweet for a tweet"]
    result -->|"Explain code"| explain["how for behavior, reasons or a walkthrough"]
    result -->|"Where are we or pick up?"| context["ketchup for status; recall for validated pickup"]
```

| Situation | Route |
| --- | --- |
| Typo, config tweak, obvious edit | Edit directly; `ship` when a PR is requested. |
| Broken behavior or a substantial implementation to finish | `figure-it-out`: reproduce, diagnose, repair and verify; `ship` for PR completion. |
| Clear feature with a known design | Implement directly, or use `tdd` for valuable test-first slices. |
| Unsettled architecture | `architect` for interfaces, ownership and data flow, including isolated candidates when competing artifacts add evidence. |
| Scoped module or domain design | `codebase-design` for interfaces/refactoring; `domain-modeling` for concepts and consequential ADRs. |
| Visual style extraction or building in the style of a reference | `extract-taste` measures a site, image, video or app into a checked interactive HTML/CSS canvas in `taste/<slug>/` (`:root` tokens, numeric rules, live pieces) and guides building UI from it. |
| Codebase assessment for another implementer | `improve` returns self-contained executor plans. |
| Independent review or hidden change impact | `interrogate` for adversarial findings, including what a change could break beyond its diff. |
| Will says "council" or "sol loop" | `council` gets review from five models from different providers and loops until they agree, for up to 3 rounds; `sol-loop` reviews a change with GPT-6.1 Sol (`gpt-6.1-sol`, forced instead of 6.2) in a bounded loop where the owning lead can override out-of-scope or contrived-edge pushback with logged reasons. |
| Iterative hill climb to a numeric bar or blind 9/10 council | `hill-climb` confirms the hill (programmatic oracle, blind judge rubric, or hybrid) and models, tags the baseline, loops with target-blind judges and lead triage, and ratchets gains while reverting regressions. |
| Will says "full send" or "full stop" | `full-send` takes a change to a merged PR with nobody watching; `full-stop` does the same work but stops when the PR is ready for Will to merge. Both use `sol-loop` for review and `ship` to file and babysit the PR. |
| Old PR to rebase, or a GitHub comment for Will | `modernize` rebases an old PR and decides if it should still exist; `leaving-pr-comments` formats every comment an agent posts on Will's behalf. |
| Code behavior, reasons or a bounded explanation | `how` traces behavior, investigates rationale and history, and answers a walkthrough request. |
| Implicit state machines | `state-machines` inventories them from the last record forward with dispositions; `create-formal-verification-skill` models the ones several actors fight over; `/statechart` draws the model. |
| Repeated QA or a consequential invariant | Reuse project checks; create/maintain a verification skill when reuse warrants it; use proportionate formal checks for weakly tested invariants, and `/statechart` to check and draw a TLA+ model of the states. |
| Performance or experimental claims | `benchmark-checklist` with the existing project harness. |
| Standalone docs or focused code guidance | `technical-writing`, `typescript-best-practices`, `no-comments` or `prune-tests`, according to the result. |
| Explicit request to use unslop | `unslop` applies Poteto's original prose-editing checklist, including its punctuation rules. It does not run automatically. |
| Useful independent work slices | `swarm` plus the host's native tasks/worktrees; one parent integrates. |
| Hard decision, interview or unattended panel | `adversarial-thinking` for dialogue, `grilling` for a requested interview, `auto-council` for an unattended panel. `grilling` records settled decisions through `domain-modeling` when asked. |
| Research or an X link | `brain-deep-research` for a cited brief; `look-at-this-tweet` reads a shared X post and answers the question asked about it. Filing sources belongs to GBrain's own ingest. |
| Save an ordinary transcript or media item with highlights | GBrain's external `ingest`/`media-ingest` or `conversation-archive`; the agent trail and deep digest own different results. These filing owners are not bundled here. |
| Learning | `teach`. |
| Recurring workflow or working-convention changes | `automate-me` updates scoped instructions from human evidence and writes a recurring-work spec when asked. |
| Missing context, lessons or progress | `recall` validates pickup and separates session lessons from adopted rules; `ketchup` reports status for a chat, project or epic, GitHub first. |
| Human-only setup steps | Finish agent-executable preparation, then `wizard`. |

A useful failing-before regression does not need a second TDD loop. An accepted
plan or known public contract supplies the boundaries; refactor after green.
Small questions stay direct. `wait-what` repairs a confusing explanation;
Neither adds an intake gate. Inferred preferences remain inactive proposals.

## Ship is the PR path

Invoking `ship` or asking to ship authorizes the scoped commits, branch push, PR
creation/update, and merging that PR once review, required checks and merge
conditions pass. Ship opens or updates the actual PR, watches it, and merges it
without another permission prompt. Explicit no-merge (including `full-stop` or
PR-only), local-only, draft-only or no-push instructions still limit that scope.

`ship` owns comment cleanup through `no-comments` and pruning of its own tests
through `prune-tests` before review, independent cross-family review (one
reviewer from a different model family than the author by default, escalating to
multi-seat `interrogate` or `council` when risk or complexity warrants it),
supported repairs, affected verification, the documentation-impact audit and
updates, stable version/changelog preparation, watching the PR through checks
and feedback, and merging it once the merge gate passes (or handing it off when
a no-merge limit or external blocker applies). Required review coverage is determined from risk and explicit requests
first; a `council` round where every member is satisfied or has only nits open
satisfies full coverage when it covers the current diff, and a cross-family
`sol-loop` approval (using pinned `gpt-6.1-sol` instead of 6.2, approved or
lead-resolved with logged overrides) credits
one seat without starting a second reviewer loop for non-OpenAI authors unless
risk escalation applies (it does not bypass risk escalation, and an
OpenAI-authored PR still needs a non-OpenAI reviewer such as Claude Opus). Ship
caps its review loop at 3 rounds, declines nits by default, applies a
diff-growth brake (>50% or >300 LOC over the pre-review diff), and lets the
owning lead act as "judge of the judges" to override scope creep or contrived
out-of-scope pushback while still fixing (or escalating) genuine in-scope
correctness, security or data-loss defects; every booted finding tells the user
what, why, and a confidence interval and is logged under `REVIEW_OVERRIDE`
(tagged with lead/reviewer models and T3 thread when available; omit if none)
in the PR description and final reply. Pure comment removals or formatting-only cleanup do not
invalidate an earlier review, while code or test behavior changes from cleanup
are reviewed again.
`technical-writing` can
return substantial prose work to ship. Audit the final candidate's behavior,
commands, configuration, examples, nested docs/templates and diagram drift;
prose polish alone does not establish coverage. Renew review only for materially
changed claims or newly needed coverage.

Follow repository release policy: explicitly identify version primaries and
synchronized companions, preserve numeric shape, and let owned generators or
restamp commands update their outputs. Repository gates still apply. A helper's
numeric rehearsal is not a green product release.

Resume the existing PR and logical release intent. Evidence is bound to its
base, change, scope and environment; verify current Git/forge state before reuse.
The parent links and watches the PR through the host, addresses actionable feedback,
and merges the verified head directly once the merge gate passes (or through a
repo-required merge queue bound to that head, staying watched until merged; never
carry-forward auto-merge). When `full-send` calls `ship` as a helper, `ship`
returns the open PR and evidence so `full-send` owns its own merge gate. External
approval/service gaps remain explicit and stop at an unwatched handoff. Explicit
no-merge limits (including "full stop") never merge; outside `ship` and
`full-send`, merging still needs its own explicit grant. Release publication and
deployment always require a separate explicit grant in the current task.

The repair loop follows useful evidence within the shared two-full-gate budget;
the orchestrator commissions gates in workers. Validate findings
before acting; renew independent review for changed claims or missing coverage.
Recheck affected inputs after docs or release edits. A remaining approval or
service gap stays explicit and prevents an unqualified ready claim.

```mermaid
flowchart TD
    candidate["Establish candidate and existing PR"] --> review["Cross-family review (escalate to interrogate/council on risk)"]
    review --> verify["Verify affected behavior"]
    verify --> assess["Validate findings and check results"]
    assess -->|"Supported defect"| fix["Fix within scope"]
    fix --> verify
    verify -->|"Changed claims need review"| review
    assess -->|"Clear"| docs["Docs audit; technical-writing when prose is needed"]
    docs --> release["Version and changelog under repo policy"]
    release -->|"Changed inputs need checks"| verify
    release --> commit["Commit"]
    commit --> push["Push"]
    push --> pr["Open or update a non-draft PR"]
    pr --> watch["Parent links and watches checks and feedback"]
    watch -->|"Failure, feedback or conflict"| triage["Validate the finding or blocker"]
    triage -->|"Supported repair"| fix
    triage -->|"Unsupported; record evidence"| watch
    watch -->|"Merge gate passes"| decide_merge{"No-merge limit or full stop?"}
    decide_merge -->|"No (default ship or full send)"| merged["Merge PR (respecting branch protection)"]
    decide_merge -->|"Yes"| will["Unwatch and hand off: Will merges"]
```

## Decisions while working

The [shared policy](../skills/conventions/policy.md) says:

> When a choice is reversible and you have a recommendation, make it and keep going instead of asking.

Reuse known answers and existing authority. Ask only when an unresolved answer
or missing authority materially changes the work; bring a recommendation and
continue useful independent work. Raise an unresolved consequential or
irreversible decision once, then reuse its answer. Honor requested dialogue and
user-set limits. Release publication, deployment, live machine changes, and merging outside an
explicit `ship` or `full-send` request need their own authority; an agent's skill
selection grants none.

```mermaid
flowchart TD
    authority{"Within established authority?"}
    authority -->|"No; missing authority changes the work"| ask["Raise once with a recommendation"]
    authority -->|"Yes"| known{"Answer already known?"}
    known -->|"Yes"| reuse["Reuse the answer"]
    known -->|"No"| reversible{"Reversible choice with a recommendation?"}
    reversible -->|"Yes"| decide["Make it and keep going"]
    reversible -->|"No"| material{"Material unresolved answer or irreversible decision?"}
    material -->|"Yes"| ask
    material -->|"No"| routine["Make supported routine decisions"]
    ask --> independent["Continue useful independent work while waiting"]
    reuse --> proceed["Continue authorized work"]
    decide --> proceed
    routine --> proceed
```

## Keep context recoverable

Mutable orchestrator state lives only in `.context/STATUS.md` and
`.context/DECISIONS.md` (Will's rules verbatim); grep DECISIONS before asserting
a rule. `show-me-your-work` keeps evidence artifacts, not a second resume store.
`recall` starts with those files plus the issue and validates current Git/forge
state. On PR open or about 60 turns, checkpoint both files and stop; a successor
continues the same PR/wave and gate budget. While `ship`, `full-send` or `full-stop` is
running, checkpoint at PR open and keep watching instead; at about 60 turns such a
run hands off to a fresh thread, at most twice, then stops and asks. ADRs hold repo-facing decisions,
GBrain holds durable knowledge, and hosts own transcripts and scheduling.

```mermaid
flowchart LR
    trail["show-me-your-work: decisions, evidence and handoff"] --> pickup["recall: validate against current state"]
    pickup --> work["Resume authorized work"]
    work --> trail
    work --> status["ketchup: current status and waiting decisions"]
    status --> work
```

## GStack is retired

This table covers all 57 installed GStack routes plus the built-in `simplify`
command Will used alongside them and identifies their wstack owners or remaining
gaps; router/upgrade meta entries (`gstack`, `_gstack-command`, `gstack-upgrade`)
are excluded. Existing GStack registrations and old repository instructions must
not silently select a legacy owner. Physical removal is an explicit, reversible
[retirement operation](../runbooks/bootstrap.md), pending live authorization and
acceptance. There is no dependency on GStack's hooks or runtime.

| Retired GStack route | wstack owner or limit |
| --- | --- |
| `ship` | Owned `ship`; verify its effective source in fresh sessions. |
| `review` | `interrogate`, under ship when completing a PR. |
| `document-release`, `document-generate` | Ship's documentation-impact audit during shipping; `technical-writing` for standalone docs coverage and writing. |
| `investigate` | `figure-it-out` for find-and-fix; `how` for behavior, rationale and history questions; `interrogate` for change impact. |
| `claude-code`, `codex` | Shared [delegation](../skills/conventions/delegation.md) and host/model discovery for a requested second opinion; no fixed CLI dependency. |
| `plan-eng-review`, `plan-design-review`, `plan-devex-review` | `architect` for useful implementation planning and competing candidates. No dedicated designer/DX scorecard parity. |
| `plan-ceo-review`, `office-hours` | `architect` for implementation shape; `adversarial-thinking` for live decisions or `auto-council` unattended. No dedicated startup-intake replacement. |
| `autoplan` | `architect` where alternatives help, or a requested decision council. No fixed multi-review pipeline. |
| `qa`, `qa-only`, `health` | Existing project checks first; `create-verification-skill` for maintained reuse, drift and audits. Repairs stay with the task owner; no universal QA runner/health score. |
| `design-review` | Project visual checks and verification skills' conditional visual-parity guidance. No complete designer-scorecard or automatic product-fix replacement. |
| `design-consultation`, `design-shotgun`, `design-html` | `architect` candidates when competing visual variants help; direct implementation for production HTML/CSS. No design-system consultation, variant-board or HTML-finalization replacement. |
| `devex-review` | Project checks and the verification skills for relevant journeys; no replacement for a live developer-experience audit. |
| `benchmark` | `benchmark-checklist` and the project harness; no continuous regression-monitoring service. |
| `eval-plan` | `benchmark-checklist` for measurement design; no paid-eval preregistration or dry-run harness. |
| `plan-tune`, `benchmark-models` | No replacement for GStack-internal tuning and benchmarking; the shared policy owns question discipline. |
| `context-save`, `context-restore` | `show-me-your-work` for checkpoints/trails; `recall` for validated pickup and requested pauses. |
| `landing-report` | `ketchup` for current PR and agent status; no ship-queue dashboard. |
| `learn` | `recall` for session lessons and `automate-me` for standing preferences; no per-project learnings store. |
| `simplify`, `deslop-shared-libs` | `codebase-design` guidance and scoped behavior-preserving cleanup after green. |
| `spec` | `automate-me` for recurring workflows, `improve` for assessment plans; direct scoped briefs/issues through authorized host tools. No dedicated general spec-to-issue replacement. |
| `test-audit` | Direct affected-test review using TDD's behavior criteria; no dedicated test-audit replacement. |
| `land-and-deploy`, `canary`, `setup-deploy` | No replacement. Follow separately authorized repository deploy/monitoring procedures. |
| `cso` | No replacement. Required security tools/audit coverage remain explicit. |
| `retro` | No replacement for engineering retrospectives. `recall` covers agent-session lessons. |
| `careful`, `guard`, `freeze`, `unfreeze` | No replacement. Use actual host/repository safeguards and explicit edit scope. |
| `diagram` | In T3, [show diagrams inline](../skills/conventions/t3-code.md) with `html_preview` then `html_render`. Editable diagram-file export is not replaced. |
| `ios-*` | No replacement for iOS device QA, repair or debug-bridge tooling. |
| `make-pdf` | No general PDF-export replacement. |
| `browse`, `scrape`, `open-gstack-browser`, `connect-chrome`, `setup-browser-cookies`, `pair-agent`, `skillify` | Shared host browser capabilities where available; no GStack browser/runtime dependency, guaranteed authenticated-session tooling or browser-skill authoring replacement. |
| `sync-gbrain`, `setup-gbrain` | Existing GBrain tools when authorized; no owned indexing/bootstrap wrapper or automatic indexing dependency. |

Missing required browser, security, deployment or remote-delivery evidence remains
a gap even if unit tests pass. Host built-ins and installed unrelated tools do
not become owned replacements merely because they are available.

## Evidence passed between owners

| Artifact | Producer → consumer and return boundary |
| --- | --- |
| Scope, known decisions, source revision and verification contract | Task owner → implementer/reviewer/verifier; use shared delegation, preserve one writer per output. |
| Architecture sketch, compared candidates and judgment | `architect` → calling owner; sketch-only scope stays advisory. |
| GLOSSARY.md, consequential ADRs or executor plan | `domain-modeling`/`grilling`, or `improve` → relevant readers/implementer. |
| Reproduction, confirmed cause and failing-before/passing-after checks | `figure-it-out`/`tdd` → task or ship owner; distinguish repair from mitigation. |
| Cited behavior/rationale, safety facts and coverage gaps | `how`/`interrogate` → caller; inference retains its confidence and source limits. |
| Revision-bound objections, dispositions and verification results | `interrogate`/verifier → owner; unresolved supported findings prevent an unqualified ready claim. |
| Journey map, reusable recipe, executed proof or bounded counterexample | Verification skills → project/caller; include registration, code correspondence and exclusions. Maintenance reports product defects without repairing product code. |
| Workload, baseline/candidate identity, errors, correctness and uncertainty | `benchmark-checklist` → owner; a speed number alone proves no improvement. |
| Documentation impact, checked prose and discovered gaps | Ship audit/`technical-writing` → ship or standalone docs owner; release/PR ownership stays put. |
| Source packet, chapter notes and retrieval evidence | Research/digest helpers → calling owner; ingestion retains persistence for a delegated draft. |
| Traced preferences, observations, inactive proposals and enforcement proof | `automate-me`/`recall` → scoped instruction/task owner; silence never accepts a rule. |
| Release plan and PR receipt | `ship` → resumed ship owner; reconcile current head/base/checks and repository release authority. |
| Two-file context and evidence trails | `show-me-your-work` → `recall`; mutable state only in STATUS/DECISIONS, evidence checked against current Git/forge. |
| Live progress, human decisions and remaining agent work | `ketchup` → user/task owner; authorized work resumes without another go gate. |

Treat upstream instructions as reviewed dependencies and keep provenance pins
separate from owned versions. Local tests and routing fixtures do not prove live
behavior. Isolated two-provider policy loading, targeted selection/behavior and
delegated loading have acceptance evidence, with the podcast-saving router choice
still recorded as a strict-owner mismatch. Live post-retirement host precedence,
GBrain revision-bound delivery and live retirement/rollback still need acceptance.
