# Workflow: wstack

`wstack` is the default workflow owner. Load its shared policy and use the
[capability map](../skills/wstack/references/capability-map.md) to choose by result.
The [machine map](../skills/wstack/references/capabilities.json) is authoritative
for availability: planned owners cannot be invoked. Existing GStack installations
and older GStack-first instructions do not override these routes.

Keep one owner for the task, PR and release intent. A helper returns scoped
evidence or an artifact, then control returns to that owner. Scale planning,
review and verification to the work; reuse known answers and adequate evidence.
wstack's bootstrap owns the once-per-interactive-session installer check;
`skillpack-update` handles explicit update/preference requests.

## Pick a lane

| Situation | Route |
| --- | --- |
| Typo, config tweak, obvious edit | Edit directly; `ship` when a PR is requested |
| Broken behavior | Reproduce, diagnose, repair and verify with repo tools; `ship` |
| Clear feature, known design | Implement directly, or `tdd` when test-first is requested/useful; `ship` |
| Substantial feature, unsettled design | Write the useful plan; `codebase-design` for interface choices, `interrogate` for independent findings; implement and `ship` |
| Domain concepts need clarification | `domain-modeling`; `grill-with-docs` when an interview plus decision capture is requested |
| Another agent should implement | Supply a scoped brief through shared delegation and actual host capabilities; one parent owns integration |
| Codebase assessment or deepening | `improve` for executor plans; `codebase-design` for vocabulary; implement with relevant checks and `ship` |
| Human-only dashboard, credential or cutover steps | Prepare what the agent can, then `wizard` |
| Hard decision or requested dialogue | `adversarial-thinking`; `grilling` for a deliberate interview |
| Unattended panel | `auto-council` |
| Research, ingestion or nonfiction digest | `brain-deep-research`, `ingestion-thread`, `longform-digest` respectively |
| Ongoing learning or explanatory film | `teach` or `explainer-video` respectively |
| Recurring workflow specification | `loop-me` |

A bug's useful failing-before regression need not be duplicated by a second TDD
loop. An accepted plan or known public contract supplies TDD's agreed boundaries;
no GStack Test Plan file is required. Refactor after green with relevant checks.
Simple work needs no new planning ceremony. Missing required browser/security or
deployment coverage must be reported, not inferred from a successful unit suite.

## Ship is the PR path

Call `ship` to finish the authorized change. It owns independent review (using
`interrogate` where useful), supported repairs, affected verification, documentation
impact and updates, stable version/changelog preparation, and the current PR's
merge-ready handoff. Do not run a separate GStack review/docs/release chain first.
Only materially changed claims or new coverage needs justify renewed review.
A cycle counter never asks the user to reauthorize useful completion.

Reuse the existing PR and logical release intent on resume. Checks/reviews must
remain bound to their base, change, scope and environment; a receipt alone proves
nothing. The parent links and watches the PR using the actual host, resolves
agent-actionable feedback, and unwatches before handing back. An outstanding
external approval/service remains an explicit incomplete condition. Merge,
publication and deploy require their own requested scope.

For sustained or unattended work, `show-me-your-work` keeps decisions and current
handoffs under `$WSTACK_HOME/projects/.../runs/...`. Ship resume data lives at
`run.json` → `state.ship`, written through `update --namespace ship`. Read the
handoff and recent trail before full logs; validate current Git/forge state before
reusing evidence. ADRs remain repo-facing decisions; the run trail holds task
evidence. GBrain owns durable knowledge, and hosts own transcripts and scheduling.

## Retired default GStack routes

This inventory covers the previous WORKFLOW and reachable local wiring. GStack
may still be used when explicitly requested. The interim actions below use repo
tools or available owners; they never silently invoke an unavailable adaptation.

| Previous route | Current owner or interim action |
| --- | --- |
| `office-hours` | Direct scoped problem/design work; `adversarial-thinking` for dialogue. No dedicated replacement yet. |
| `autoplan`, `plan-ceo-review`, `plan-design-review`, `plan-eng-review`, `plan-devex-review` | Direct planning plus `codebase-design`/`interrogate` where useful. `architect`/`arena` remain planned. |
| `investigate` | Direct reproduction/root-cause investigation with repo tools; `figure-it-out`, `how` and `why` remain planned. |
| `simplify` | Direct behavior-preserving cleanup after green; host built-ins may be used explicitly if available. |
| `review`, adversarial review pass | `interrogate`, included under the `ship` owner for PR completion. |
| `ship` | Owned `ship`; verify the effective name resolves to this pack. |
| `qa` | Actual repo/browser checks through shared host capabilities. Reusable verification-skill owners remain planned. |
| `spec` | A scoped implementation brief/issue through host tools within granted authority; `loop-me` for recurring-work specs, `improve` for assessment plans. No dedicated spec owner yet. |
| `test-audit` | Inspect affected tests directly with TDD's behavior criteria; preserve meaningful coverage. No dedicated audit skill yet. |
| `context-save`, `context-restore`, decision log | `show-me-your-work` handoff/state/trail; `recall` remains planned. |
| `document-release` | `ship`'s documentation-impact audit; `technical-writing` remains planned. |
| `land-and-deploy`, `canary` | Separately authorized repo deploy/health procedures; no owned deploy/canary skill yet. |
| `careful`, `guard`, `freeze` | Explicit edit scope and actual host/repository safeguards; no owned guard plugin is implied. |
| `cso` | Required repo security tooling and supported direct audit; no dedicated security skill yet. |
| `retro` | Direct authorized history analysis; no dedicated retro skill yet. |
| `sync-gbrain` | Existing GBrain tools when indexing is authorized; no automatic indexing dependency. |

`wait-what` is eligible on clear confusion cues. `in-your-own-words` performs
requested goal playback; it is not mandatory intake. Shared host/model/delegation
references replace embedded provider commands. A child comparing interfaces does
not implement, interview the user or restart the global router.

## Evidence passed between owners

| Artifact | Producer and consumer |
| --- | --- |
| Scope/plan and public behavior | Task owner → implementer, reviewer and verifier |
| GLOSSARY.md and docs/adr/ | `domain-modeling`/`grill-with-docs` → every relevant reader |
| Executor plan | `improve` → implementing owner |
| Revision-bound findings and checks | Reviewer/verifier → task owner; retain dispositions and coverage gaps |
| Release plan and PR receipt | `ship` → resumed ship owner, checked against current Git/forge state |
| Handoff and six-column TSV | `show-me-your-work` → same run or linked successor |

Treat upstream instructions as reviewed dependencies. Preserve owned behavior,
review the selected dependency closure, and keep upstream pins distinct from
owned release versions. Live policy selection on two providers, delegated loading,
remote dependency delivery and cutover/rollback evidence are required before
calling the migration complete; documentation alone does not establish them.
