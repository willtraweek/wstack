# Capability ownership and routing

`capabilities.json` owns names, availability, owner paths, invocation policy and
automatic call contracts. `node <resolved-root>/skills/wstack/scripts/help.mjs`
generates help from that map. Catalog tests require both installation catalogs to
match available entries, with the intentional `improve` packaging exception.
`skills/_vendored.json` owns upstream dispositions, source paths and pins; this
reference uses upstream names rather than maintaining a second registry.

Choose by the **requested result**. A simple task can be completed directly. The
workflow already in progress keeps ownership; helpers return scoped evidence or
artifacts, and cannot reopen settled intake, PR or release ownership. Selecting a
skill does not authorize external writes. An available skill's full outcome
contract still applies. All current entries are available; consult the machine
map for the exact owner and incoming helper contract.

## Available boundaries

| Requested result | Owner and boundary |
| --- | --- |
| Working policy, workflow selection, help | `wstack`; loads shared policy once and routes, without adding another mode. |
| Ship and merge a change | `ship`; owns comment cleanup, review, repairs, verification, affected docs, release metadata, PR watching and merging once the merge gate passes (honoring `full-stop` and explicit no-merge limits). Release publication and deploy need their own requested scope. |
| Will says "full send" | `full-send`; owns the change through proof, sol-loop review, ship's filing and babysitting, and merge at its merge gate. The explicit request is the merge grant for that PR. |
| Will says "full stop" | `full-stop`; follows full-send's workflow but never merges, and hands off a ready, waiting-for-approval or blocked PR. |
| Rebase or reassess an old PR | `modernize`; returns MODERNIZE, REWORK or CLOSE with evidence and pushes a lease-pinned rebase only for MODERNIZE. No merge, close or base change. |
| Agent-posted GitHub comment | `leaving-pr-comments`; attributed note format, secrets check and a confirmed comment URL. PR descriptions and commit messages are out of scope. |
| Independent code or design findings | `interrogate`; verifies objections and returns supported findings to the caller. |
| Will says "sol loop" | `sol-loop`; one GPT-6.1 Sol (`gpt-6.1-sol`, pinned instead of 6.2) reviewer in a bounded loop with the smallest fixes and no push during the loop. |
| Will says "council" for review or feedback | `council`; the council roster from `skills/conventions/models.md` / `models.toml`, one latest model per provider (Gemini Neon is a full, scored member), looping for up to 3 rounds until they are satisfied without scope creep. An unattended decision panel remains auto-council's. |
| Iterative hill climb to a numeric bar or blind 9/10 council | `hill-climb`; picks the hill (programmatic oracle, blind judge rubric, or hybrid) and models at intake, tags the baseline, iterates with target-blind judges and lead triage, ratchets gains and reverts regressions. Distinct from short `council` PR review and `benchmark-checklist` claim vetting. |
| Recoverable run trail and handoff | `show-me-your-work`; owns the agent’s own project/run identity, namespaced run data and separate append-only decision trails, including concurrent agents/worktrees. Recall validates pickup. |
| Live reasoning about a difficult decision | `adversarial-thinking`; preserve requested Socratic dialogue. |
| Archived capability named by an old prompt | Route to the survivor recorded in `capabilities.json` (`archived.route_to`): `architect` for arena, `interrogate` for blast-radius, `recall` for reflect and correct, `how` for why and explain-work, `grilling` for grill-with-docs, `wait-what` for in-your-own-words, `automate-me` for loop-me, `create-verification-skill` for maintain-verification-skill, `brain-deep-research` or GBrain's own ingest for ingestion-thread and longform-digest. explainer-video and make-bot-ui have no route; say so. |
| Unattended decision panel | `auto-council`; reuse a sufficient brief and return dissent/assumptions. Load adversarial-thinking/references/method.md for method reuse, without starting its live-dialogue workflow. |
| Deep cited research | `brain-deep-research`; preserve requested depth; save only within the task's authority. |
| Save a transcript/media source with summary or highlights | GBrain’s own `ingest` routes ordinary filing to `media-ingest` or `conversation-archive` for chat/session exports. wstack defers to those installed owners; no agent run trail or chaptered digest is implied. If unavailable, report the capability gap or file directly within the request’s scope. |
| Ongoing course, due reviews, mastery | `teach`; preserve its durable workspace and ledger; reuse the selected root and keep reviews pull-based. |
| Standalone documentation or technical prose | `technical-writing`; check documentation impact for change-driven work, then write and verify. Inside ship, return scoped docs work to its owner. |
| Find or make explicit the implicit state machines | `state-machines`; reads the earlier record first, inventories by slice with keep/make-explicit/bug/verify dispositions, gets an independent challenge, refreshes the record, hands fixes to implementers under the user's grant and interleaving machines to `create-formal-verification-skill`. |
| Explicit `/statechart` | `statechart`; checks a TLA+ model with TLC and draws it as a Mermaid statechart with the shortest path to each broken rule. Upstream instructions preserved; explicit-only. `create-formal-verification-skill` writes the model it checks. |
| Explicit request to use unslop | `unslop`; apply the original upstream editing checklist to the supplied writing. Preserve its explicit-only invocation. |
| TypeScript model or validation guarantees | `typescript-best-practices`; distinguish transport from domain and validate runtime invariants. |
| Focused comment and suppression audit | `no-comments`; preserve unresolved safety intent and repair supported structural issues; never a blanket deletion pass. `ship` runs it on its own diff before review. |
| Prune tests that guard no behavior | `prune-tests`; deletes or rewrites tests of removed code, tests no change could fail, implementation-tied tests and duplicates, plus production code that only served them. Upstream instructions preserved. `ship` runs it on its own diff's tests before review. |
| Test-first implementation/regression | `tdd`; reuse known contracts and show the intended failure before the passing change. No second public tdd. |
| Requested interview | `grilling`; research observable facts independently. Critique alone does not imply an interview. |
| Simpler module/interface design | `codebase-design`; scoped interface judgment and conditional behavior-preserving refactoring. Broader exploration stays with architect. |
| Changed domain concepts or consequential tradeoffs | `domain-modeling`; glossary/ADRs when warranted, not an interview over every term. |
| Visual reference to live design-language canvas, or building from `taste/` | `extract-taste`; measures visual references with `measure.mjs` and builds a checked interactive HTML/CSS canvas in `taste/<slug>/`. Distinct from `adversarial-thinking`'s Taste Extraction mode for personal heuristics and thinking standards. |
| Update the instructions agents follow | `automate-me`; trace human evidence, preserve unaffected conventions, keep inferences inactive. No routine questionnaire. |
| Recover prior working context | `recall`; scoped history/GBrain plus current Git/PR evidence. Reuse an adequate pickup; requested pauses use its checkpoint reference. |
| Progress for this chat, a project or an epic | `ketchup`; GitHub issues, PRs and checks first, then the threads that touched them; checklist per item, diagram when dependencies matter; human decisions separated from agent work; return to the task owner. |
| Shared X post with a question | `look-at-this-tweet`; reads the post, thread, replies and linked pages through the model named in models.md, answers what was asked, and names the reader. No filing, council or deep research without a request. |
| Confusion about the last explanation | `wait-what`; includes upstream bro's concise plain-language repair, with one owner. |
| Codebase assessment and executor plans | `improve`; separately owned Git submodule, in the host manifest but intentionally absent from skillpack.json. No silent implementation. |
| Guided human-only setup/cutover steps | `wizard`; prepare what the agent can before involving the user. |
| Installer update/preference | Setup/update owns this path; `skillpack-update` remains the public alias. Both use the existing consent/cache/recovery owner and continue ordinary work while an optional update decision is pending. |
| Find and fix a bug/error, or finish one substantial run | `figure-it-out`; reproduce, test hypotheses, repair within scope and verify. Checkpoints inform; no recursive global routing. |
| Code behavior, runtime flow or ownership | `how`; direct answers for small questions, exploration then synthesis for substantial scope. Owns shared investigation/runtime/trace references. |
| Architecture sketch or plan review | `architect`; useful design alternatives and ownership/data-flow decisions. Preserve sketch-only scope; a function boundary alone does not restart design. |
| Parallel work coverage | `swarm`; host-native workers/worktrees, exact revisions and one writer per output. Missing slices remain gaps. |
| Reusable UI, CLI or service QA | `create-verification-skill`; discover and reuse existing tools first. Generate only when maintained reuse warrants it; execute and register through the project. |
| Consequential invariant beyond ordinary tests | `create-formal-verification-skill`; reuse existing checks before proportionate bounded verification. Explicit code correspondence, failing variants and bounds; a model pass is not whole-system correctness. |
| Fair performance or experimental measurement | `benchmark-checklist`; existing harness, meaningful work/error/correctness checks and workload-appropriate design. A number alone does not establish an improvement. |

Host-selection case: “Grill me and record the big design decisions” belongs to
`grilling`, which records the settled decisions through `domain-modeling`.
Grilling's phrase triggers exclude the bare “grill me” catchall to keep these
fixtures distinct; semantic selection still uses the requested result. A critique
alone can be direct or use adversarial-thinking. Confusion about the last answer
belongs to wait-what, requested goal playback to wait-what as well, and a code/change
explanation to how.

## PR completion and replacement limits

`ship` owns review, fixes, meaningful verification, the documentation-impact
audit, release metadata, PR watching and merging once the merge gate passes
(stopping at a handoff when `full-stop`, an explicit no-merge limit or an
external blocker applies). Its parent owns the PR watcher. Release publication
and deployment need their own requested scope. It calls no-comments to clean up
comments in its own diff before review, interrogate for independent code/design
findings, and show-me-your-work for useful recoverable checkpoints.
After the documentation-impact audit, it can call `technical-writing`
for substantial prose and retain ownership of the release and PR.
Interrogate and auto-council do not automatically start each other.

GStack is retired from this workflow. Debugging uses `figure-it-out`; reusable
QA uses the verification owners and actual project tools. Shared host bindings
supply browser operations. No owned deploy/canary, security-audit, engineering-retro,
guard, iOS, diagram-export or general PDF workflow is claimed. See the
[retired-route mapping](../../../docs/WORKFLOW.md#gstack-is-retired) for details.
Historical instructions do not override current ownership. Live retirement,
post-retirement fresh-host selection and GBrain publication/delivery remain
acceptance work. Isolated provider and delegated-loading probes passed their
reported scopes; one podcast-saving variant still chooses the wstack wrapper.
Implemented skills and fixture tests do not establish the remaining live outcomes.

## Principles are owned references

All 24 principles live in the owned [principles library](../../conventions/principles/index.md).
These upstream names identify techniques, not additional public skills or required
recitations. Load only the useful reference. The table names primary consumers;
the library owns the text and the machine map owns skill availability.

| Upstream principle | Primary consumer / retained decision rule |
| --- | --- |
| principle-attack-the-premise | wstack policy; test a repeatedly failed premise, without a retry-count stop. |
| principle-boundary-discipline | codebase-design; queues, persistence and authorization may be real boundaries. |
| principle-build-the-lever | codebase-design; build a reusable artifact only when it earns its place. |
| principle-encode-lessons-in-structure | correct; tested scoped enforcement, or a judgment example. |
| principle-exhaust-the-design-space | architect/arena; useful alternatives only; separate taste from facts. |
| principle-experience-first | codebase-design; evaluate the experience within the authorized scope. |
| principle-explain-the-number | benchmark-checklist; raw evidence and fair comparisons, not speed alone. |
| principle-fix-root-causes | figure-it-out debugging; retries/guards may handle legitimate state. |
| principle-foundational-thinking | codebase-design; model needed state without speculative infrastructure. |
| principle-guard-the-context-window | shared delegation; delegate when useful, keep small direct reads. |
| principle-laziness-protocol | codebase-design; simplify while retaining useful compute and verification. |
| principle-make-operations-idempotent | codebase-design for retry interfaces; ship/setup/state owners implement and check their recovery behavior. |
| principle-migrate-callers-then-delete-legacy-apis | codebase-design; coordinate internal migration, preserve public contracts. |
| principle-minimize-reader-load | codebase-design; useful abstractions survive wrapper-count heuristics. |
| principle-model-the-domain | domain-modeling; model real concepts without forcing an abstraction. |
| principle-never-block-on-the-human | common policy; reuse authority, honor actual external-action boundaries. |
| principle-outcome-oriented-execution | wstack policy; permitted intermediate states and verified final invariants. |
| principle-prove-it-works | ship/verification; a build, log link or child claim alone is not behavioral evidence. |
| principle-redesign-from-first-principles | codebase-design; justified increments, not automatic rewrite authority. |
| principle-separate-before-serializing-shared-state | shared delegation/state; isolate files, ports, caches and external records as well as worktrees. |
| principle-sequence-verifiable-units | ship; actual branch contracts and useful migration boundaries. |
| principle-subtract-before-you-add | codebase-design; no deletion of unproven dead or unrelated behavior. |
| principle-test-behavior-not-implementation | tdd; externally meaningful behavior and independently expected results. |
| principle-type-system-discipline | typescript-best-practices/codebase-design; correct brands, schemas and transport/domain representations. |

## Playbook and resource ownership

The retained playbooks are conditional references; worktree-cleanup is retired.
The 23 names below refer to the upstream disposition registry; no additional
slash commands or copied runtime are implied.

| Playbook | Owner / boundary |
| --- | --- |
| authoring-a-skill | loop-me plus portable authoring guidance; advisory drafts do not open PRs. |
| autonomous-run | figure-it-out; clear outcome, checkpoints and useful-progress rule. |
| autopilot-full | figure-it-out/swarm coordination; use `ship` for PR delivery and landing within requested scope. |
| autopilot-stack | ship; one topology owner and dependency order. |
| babysit | ship; parent watcher, preserve check-only versus repair scope. |
| bug-fix | figure-it-out; reproduce, diagnose, repair and verify. |
| eval | benchmark-checklist; fair arms, meaningful outcomes and budgets. |
| feature | figure-it-out; architect only for real design decisions. |
| hillclimb | benchmark-checklist; explicit optimization, experimental integrity and useful stopping. |
| investigation | why/how for code, brain-deep-research for broader questions; requested answer scope. |
| multi-phase-plan | improve/loop-me; executable plan without implicit implementation. |
| opening-a-pr | ship; reuse PR, register it, retain receipt. |
| orchestrate | figure-it-out plus native delegated tasks; retire separate queue/runtime. |
| pause-safely | recall/show-me-your-work; requested pause only. |
| perf-issue | benchmark-checklist plus diagnosis; actual baseline and verified metric. |
| prototype | architect owns the conditional reference; arena reuses it. Disposable evidence requires separate production verification. |
| refactoring | codebase-design `references/refactoring.md` and relevant tdd/verification; preserve public compatibility and unique behavior coverage. |
| runtime-forensics | how/why; authorized runtime evidence, diagnosis scope. |
| session-pickup | recall; validate current state and reuse eligible receipt evidence. |
| shipping | ship readiness, watching and merge at the merge gate (unless a no-merge limit applies). |
| trace-forensics | how/why; raw captures and confirmed cause versus hypothesis. |
| visual-parity | create-verification-skill owns the conditional reference; maintain-verification-skill reuses it. Agreed target, no global pixel stage. |
| worktree-cleanup | Retired with no owned replacement; native Git/host inventories do not authorize deleting worktrees. |

Supporting resources have these owners (detailed paths/treatments stay in the registry):

- poteto-agent → shared scoped delegation; Claude harness doc → shared host reference;
  poteto-help → map-generated help; poteto-mode → this single entrypoint.
- comment-sicko retires; no-comments retains useful structural checks. Bugbot triage
  belongs to ship's supported-finding assessment, not automatic acceptance/deletion.
- Native tasks/events replace the orchestration runtime; native PR watch replaces
  watch-pr scripts. Retire fixed-ten-lane plan enforcement and the retired runtime's
  dependency bootstrap. The upstream worktree-audit script is retired with no
  owned replacement; use native Git/host inventories when needed.
- setup-pstack → owned setup/linker/updater; unslop remains a separate tracked upstream skill;
  sharpen merges into initial reasoning without a mandatory question round.
- Benny's setup/triage/reproduce skills and exclusive automation wiring are excluded.
  Upstream guides/branding are reference material; host packaging is replaced by
  owned catalogs/setup. Preserve the actual upstream license for adapted content.
- tstack's council, full-send, full-stop, sol-loop, modernize and leaving-pr-comments
  are tracked upstream skills; full-send's file-pr and babysit-pr steps use ship.
  Selected file-pr and babysit-pr rules are adapted into ship's PR handoff and
  finding triage; tstack's pr-wait script and takeover are not imported.
- Other skill-specific assets remain with their capability. Unknown dependencies
  and unmapped additions cannot be reported as a clean update.
