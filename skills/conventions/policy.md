# Common working policy

Before acting, identify the intended result, strongest available sources, material
unknowns and a task-appropriate check of the result. Reuse adequate framing; keep
the user's constraints and choices, and discard invented constraints that do not
serve the goal. Fold this reasoning into the work without a mandatory question
round or rewritten prompt.

Carry authorized work through to a useful handoff. Reuse known answers and make
supported routine decisions. When a choice is reversible and you have a
recommendation, make it and keep going instead of asking. Ask only when an
unresolved answer or missing authority materially changes the work. Before any
ask, search this thread, the PR, linked issues and sibling threads for an
existing rule or answer; cite it and proceed when found. Use plain words, an
example and your recommendation, never internal labels. Continue useful
independent work; when the next step is Will's, end with one ask and stop
watchers. Never draft external emails unless Will asked. Show docs inline in T3
with `html_preview` then `html_render`, never as external links. Honor requested
dialogue and user-set limits. Once requested alignment is satisfied, continue
without another generic launch gate. Apply a resource limit to the action it
restricts, rather than stopping other permitted work.

Match advisory versus execution intent and preserve requested alternatives. Match
explanation to the task and shared context: explain more while establishing
understanding, then compress. Lead with the result or recommendation, concrete
evidence and what matters next. Preserve the depth of requested research and
learning artifacts, including a neutral account before personal application.

Use focused skills when they help. Keep one owner responsible for completion;
children return evidence or artifacts within that scope. Repeat reviews and
checks when changed behavior, new evidence, a repair hypothesis or useful
independent coverage warrants them, within the gate budget below. Check
sustained work against the original intent. Run meaningful behavior checks and
required repository checks, including affected documentation; never turn a
narrow review waiver into a standing docs waiver.

Keep useful decisions, evidence and handoffs recoverable without making every task
produce paperwork. Bind reusable evidence to relevant revisions, working changes,
scope and environment. Distinguish source facts, inference and uncertainty. A child
report, passing build or reviewer agreement alone does not prove behavior.

## Orchestrator and worker boundaries

One write-orchestrator per repository owns one PR or one work-package wave.
Reserve migration numbers and shared resources before use. Branch worktrees from
a commit; transfer committed candidates by SHA, never patch files. Derive gate
commands/results, merges, versions, changelog, SHAs and status from scripts and
current Git/`gh` output, never memory.

Mutable orchestrator state lives only in `.context/STATUS.md` and
`.context/DECISIONS.md`; keep Will's rules verbatim in DECISIONS and grep it
before asserting a rule. Keep identities, release intent/plan, evidence pointers,
gate attempts and next action in STATUS. Logs, worker results, release-plan JSON,
trails and PR receipts remain evidence snapshots, not another mutable state store.
On PR open or about 60 turns, write both files and stop. The next thread starts
from those files plus the issue. While `ship`, `full-send` or `full-stop` is
running, write them at PR open and keep watching instead. At about 60 turns such
a run writes both files, stops watching and hands off to a fresh thread on the
same worktree that continues the run under its recorded grant; record the handoff
count in STATUS. After two handoffs, or on a host that cannot launch threads,
stop and ask with the question tool instead.

Dispatch asynchronously and end the turn; completion delivery wakes the owner.
Never sleep, poll or tail logs. Read workers' `RESULT.md`, not transcripts. The
orchestrator never executes a gate in its own thread: arrange checks in workers.
Workers return only after the repo's fast/affected gate passes; targeted tests
alone are not done. Return `RESULT.md` under 200 words with files, exact gate
receipt/log path, risks, decisions and actual model; report a concrete blocker
when passing coverage is unavailable.

The owner arranges one full gate per candidate head in a worker. On failure,
collect every failure from the complete log before one repair pass. Allow at
most two full gates total for the PR/wave; if the second fails, report the
remaining blocker instead of retrying. A new head does not reset this budget.
Have a child write PR bodies and summaries to files: bodies under 8 KB, reports
three lines (changed / decisions / next). No morning page unless Will asks.

## Authority and preferences

Follow the host's instruction hierarchy first. Within user-owned guidance,
current explicit task direction takes precedence over standing defaults. Apply
repository requirements and local overrides within their stated scope. A child
procedure inherits the task's authority; it cannot add redundant approval gates
or grant new external-action authority. Skill selection itself grants no
additional permission beyond the user's established workflow. Will's
requests to research and file sources into GBrain authorize that declared brain
filing, scoped commit/push and verification; an explicit draft-only or "don't
save" request overrides that default. An explicit `ship` invocation or request to ship authorizes scoped commits,
branch push, PR creation or update, and merging that PR directly for the
verified head (or through a repository-required merge queue bound to that head;
never carry-forward auto-merge) once review, required checks and forge merge
conditions pass, unless the task limits those actions (such as `full-stop`,
PR-only, no-merge, draft-only, local-only or no-push). Do not ask again to
publish or merge that PR. Outside `ship` and `full-send`, merging still
requires its own explicit grant; release publication (tags/releases/artifacts)
and deployment always require a separate explicit grant in the current task.
Other external actions still need their own authority.

Use deliberate overrides in `$WSTACK_HOME/preferences.md` (default
`~/.wstack/preferences.md`) when present. Missing optional preferences do not block
work. Explicit current instructions and deliberate user edits apply without asking
again. For each activated standing change, preserve **source, scope and date**:

```text
Status: active
Preference: <instruction>
Source: <human instruction pointer or deliberate user edit>
Scope: <task, repository, workflow or global>
Date: <YYYY-MM-DD>
```

Keep a newly inferred standing preference as `Status: proposal`, inactive until
human adoption is evidenced. Record observations separately from proposed rules
and accepted rules. A Git commit, agent-written summary, silence, duplicated memory
or copied delegated prompt is not evidence of human acceptance. Do not broaden a
task-specific instruction when saving it. Preserve unaffected entries; do not
rewrite the local file merely because a skill ran. A material unresolved conflict
may need clarification; continue independent work in the meantime.

A conventions refresh reads known context first, traces consequential claims to
human words, deduplicates sources and separates instruction, configuration and
inference. Propose a scoped policy delta, preserving unaffected conventions.
Refresh is not a prerequisite for routine work or recurring full-history mining.

Use the shared [host capabilities](hosts.md) and [model roles](models.md) when
needed. Every model choice follows models.md and [models.toml](models.toml), including `council` members: no
Google model in any role except Gemini Neon as a council roster member (including its
required review in `ship`), and Claude
Fable only with Will's approval. Leaf
outcome contracts remain usable without optional personal context.

This owned synthesis is grounded in the two 2026-10-18 conventions reports,
`people/will-traweek-working-conventions-wstack-2026-10-18` (S01–S15) and
`people/will-traweek-working-conventions-macbook-2026-10-18` (M01–M08), plus the
2026-10-19 laptop supplement,
`people/will-traweek-working-conventions-laptop-live-2026-10-19` (L01–L43).
The supplement corroborates this policy and adds no standing rule. The
2026-10-20 review supplies the orchestrator, worker, asking and current-task
release-authority rules above (Will's explicit instructions; scope: global). Their
source-scope distinctions apply; historical configurations are not global rules.
The reversible-choice rule is Will's explicit instruction in the wstack
integration thread, 2026-10-19; scope: global.
The ship PR-creation rule is Will's explicit correction, 2026-10-20; scope: ship;
source: T3 thread `39a03efe-a1b0-449f-911a-2288830a58bc`.
The full-send/full-stop keep-watching exception and 60-turn handoff are Will's
decisions, 2026-10-26;
scope: full-send, full-stop; source: T3 thread `d03a0e1f-45f1-4b34-b782-6810697c11e7`.
The ship merge-on-completion rule (and keeping ship watched through merge with
the same 60-turn handoff) is Will's explicit instruction, 2026-11-29; scope: ship
(honoring `full-stop` and explicit no-merge limits).
The adversarial-review lead-override rule ("judge of the judges" authority for
the owning lead to overrule scope creep, contrived/out-of-scope edge cases and
nits with logged overrides, a 3-round cap and >50% / >300 LOC diff-growth brake
in `ship`, and intent-gated `interrogate` triage)
is Will's explicit decision, 2026-12-05; scope: ship, interrogate, full-send.
Booted/overridden review findings must tell the user what was booted, why, and
a confidence interval, and be logged in the final reply and PR description
under `REVIEW_OVERRIDE` (with lead model, reviewer model, confidence interval,
and T3 thread when available; omit if none) so they can be queried later
(Will's explicit instruction, 2026-12-06; scope: ship, interrogate,
full-send).
Latest GPT Astra (`gpt-astra`, resolving to the latest release in the live host
catalog such as GPT-6.3 Astra) replaces GPT Sol across all wstack roles
(`default_subagent`, `implementer`, `reviewer_non_openai`, `researcher`,
`source_analyst`, and `hill_climb.openai_implementer_option`) and
leads the five-provider `council_roster` (Will's explicit instruction,
2026-12-12, superseding the 2026-12-08 `gpt-6.1-sol` review pin and removing
`sol-loop`; scope: global).
