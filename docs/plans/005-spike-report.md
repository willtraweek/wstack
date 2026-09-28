# Spike 005: gbrain integration for `teach` — due-review push and learning-event write-back

> Produced by the plan-005 executor (Opus, isolated worktree, read-only) on
> 2026-07-07 against commit `77ecd736`; reviewed and approved by the advisor.
> Parent plan: [005-gbrain-integration-spike.md](005-gbrain-integration-spike.md).

**Status:** COMPLETE (design only, no code changed). **Repo HEAD:** `77ecd736`.
**Verdict:** Both integrations are worth building, both are small, and both can be
built with **zero `src/` changes** so the MIT-upstream portability constraint holds.
Recommended order: **Option B (write-back) first, then Option A (due-review push)** —
B is lower-risk, unblocks "what did I learn?", and needs no scheduler or delivery-channel
decision.

---

## 0. The portability fact that constrains every design

`skills/teach/scripts/teach-graph.mjs` imports only Node builtins —
`node:fs` and `node:path` (`teach-graph.mjs:5-6`). It has **no dependency on
gbrain, no network, no daemon**. Every design below preserves this: the script
stays daemon-free, and all gbrain coupling lives in *optional, clearly-gated
SKILL.md instructions* or *new sibling scripts that also use only builtins*. An
upstream (`mattpocock/skills`) user with no gbrain sees no behavior change.

Current integration surface, for reference: SKILL.md frontmatter declares
`writes_pages: false` / `mutating: true` / `license: MIT` (`SKILL.md:21-23`), and
the entire gbrain tie-in is the "GBrain Workspace Convention" section
(`SKILL.md:205-218`) — a workspace-path suggestion (`~/brain/learning/<topic-slug>/`)
plus `type: concept` frontmatter. It is purely a file-placement convention. No
gbrain op is ever invoked. The core loop *already* runs `frontier` at session
start (`SKILL.md:60`) and writes results back to `TOPIC-GRAPH.md` (`SKILL.md:64`),
and already lists "Starting new teaching while due reviews are silently ignored"
as an anti-pattern (`SKILL.md:236`) — but that discipline only bites *inside* a
session the user chose to start.

---

## 1. Seam map

Four candidate seams, characterized by **trigger**, **what it can read**, and
**failure mode when the teach workspace is absent**. All claims verified during
the spike session.

### Seam 1 — `volunteer_context` / reflex (push-based context)
- **Trigger:** *conversation content*. Entities extracted from the last N turns
  (capitalized runs, `@handles`) are resolved against brain pages by alias (0.9),
  exact title (0.8), slug-suffix (0.6), confidence-gated at 0.7, capped at 3
  (`operations.ts:3299-3361`; `docs/guides/push-context.md:17-28`). Three channels:
  `reflex` (automatic in plugin hosts), `op` (`volunteer_context`), `watch`
  (`push-context.md:8-14`).
- **What it can read:** brain **pages** (DB), via `src/core/context/volunteer.ts`
  (`operations.ts:3340`). It does **not** touch the filesystem workspace, cannot run
  `teach-graph.mjs`, and has **no concept of time-based dueness** — it only knows
  "was this entity named in the conversation."
- **Failure mode when absent:** silent no-op. If the TOPIC-GRAPH page isn't synced,
  nothing resolves; if it is, it only surfaces when the user *mentions the topic*.
- **Fit for due-review push:** **poor.** Its model is "user mentioned X → surface
  page X," not "review is overdue → tell the user." It could give a *"you were
  studying this"* nudge when a topic comes up in chat, but it structurally cannot
  say "3 reviews are due." Reject as the primary push mechanism; keep in mind as a
  complementary resurfacing behavior.

### Seam 2 — cron / shell jobs (scheduled checks)
- **Trigger:** *time* (the only genuinely time-triggered surface in the repo).
  `gbrain jobs submit shell` exists but is gated: shell jobs need
  `GBRAIN_ALLOW_SHELL_JOBS=1` on the worker (`src/commands/jobs.ts:361-367`). The
  `cron-scheduler` skill documents the discipline: thin prompts, 5-min-slot
  staggering, quiet hours, **mandatory idempotency**, output to
  `reports/{job-name}/{YYYY-MM-DD-HHMM}.md` (`skills/cron-scheduler/SKILL.md:24-52`).
- **What it can read:** *everything a shell can* — it can `bun teach-graph.mjs
  frontier <ws>` and read `~/brain/learning/*/TOPIC-GRAPH.md` directly. Fullest
  access of any seam.
- **Failure mode when absent:** clean and bounded. `frontier` on a dir with no
  `TOPIC-GRAPH.md` prints `missing <path>` to stderr and exits 1 (`teach-graph.mjs:174,
  21-24`; verified). A glob loop simply skips that dir; if `~/brain/learning/` itself
  is absent the glob matches nothing → no digest, no error.
- **Fit for due-review push:** **best.** Time-triggered = "without asking," fullest
  read access, and it lives entirely outside `src/`.

### Seam 3 — advisor collector (ranked suggested actions)
- **Trigger:** *invocation*, not time. Collectors run when something calls
  `gbrain advisor` / the MCP `advisor` op (`operations.ts:2337-2385`, behind
  `mcp.publish_advisor`). The advisor **computes** a ranked list but **does not push
  on its own** — a harness/cron/human must run it.
- **What it can read:** `AdvisorContext` gives `engine` (DB queries), `config`,
  `workspace` (the *agent's cwd*, null over MCP), `skillsDir`, `now`, `remote`
  (`types.ts:54-66`). Crucially, **the brain-repo root is not in the context** — to
  find learning workspaces a collector must resolve it from config, then either
  shell out to `frontier` per dir *or* reimplement the strict-YAML-in-Markdown parse
  + `isDue` in TypeScript. Both couple `src/` to a skill's file format.
- **Failure mode when absent:** safe by construction — each collector runs in its own
  try/catch (`run.ts:66-77`); a throw contributes nothing and never aborts the report.
  A "due reviews" collector would be `workspace_dependent` and thus auto-dropped over
  MCP (`run.ts:71`, `types.ts:46-51`).
- **Fit for due-review push:** **secondary.** Good *ergonomics once invoked* (rides a
  surface host harnesses may already poll, with severity + a fix command), but it is
  pull-ish and the cheapest correct implementation still couples core to the teach
  file format. Defer.

### Seam 4 — `add_timeline_entry` (the write-back target, not a trigger)
- **Trigger:** the **agent**, immediately after applying a `TEACH-RESULT`. This is
  Option B's seam.
- **Contract:** `scope: 'write'`, `mutating: true`; params `slug` (req), `date` (req,
  strict `YYYY-MM-DD`, year 1900-2199), `summary` (req), `detail`, `source`
  (`operations.ts:2122-2163`). Comment calls it "the explicit canonical surface for
  manual timeline entries" (`operations.ts:2154`). Writes a `timeline_entries` row
  with `event_page_id = NULL`.
- **Reaches the Life Chronicle:** yes — `getSince` and `getTimelineForDate` select
  `WHERE te.event_page_id IS NULL OR ep.deleted_at IS NULL`
  (`postgres-engine.ts:3512-3513, 3533-3534`), so a manual entry surfaces in
  `gbrain since <date>` / `gbrain day`. That is what makes "what did I learn this
  month?" answerable.
- **Failure mode when absent / non-gbrain:** if the TOPIC-GRAPH page isn't synced the
  op throws on an unknown slug, so the instruction must be gated on "brain-synced
  workspace + gbrain available"; upstream users skip the step entirely.

**Cadence surfaces that are NOT periodic (checked, ruled out for standalone push):**
`post-install-advisory` fires only at init/upgrade (`post-install-advisory.ts:9-16`);
the bounded-nag `nag-state` is keyed to `sources add` connect-time
(`nag-state.ts:6-13`); `reflex` is conversation-window-triggered (`push-context.md:11`).
There is **no OS-level notification primitive** in `operations.ts`. "The user hears
about it" always resolves to *the host agent surfacing terminal/report output* or
*the reflex/volunteer channel injecting into the agent's context on the next turn* —
this is the one genuinely open product question (see §5).

---

## 2. Option A — due-review push

**Goal:** when ≥N reviews are due in any learning workspace, the user hears about it
without asking. `frontier` already computes exactly this: `due_reviews` is the set of
mastered nodes whose `next_due <= today` (`teach-graph.mjs:276-278, 292`). Verified on
a fixture — a node with `next_due: 2026-06-08` under `--today 2026-07-07` yields
`"due_reviews": ["base-node"]` and `recommended_next.type: "review"`.

| Candidate | Trigger | Portability | Delivery | Effort | Verdict |
|---|---|---|---|---|---|
| (a) `volunteer_context`/reflex | conversation | fine | rides agent context | — | **Reject as primary** — no time-dueness; only fires if user names the topic |
| (b) cron template + digest script | **time** | fully additive (no `src/`) | report + host briefing | **S** | **RECOMMEND (primary)** |
| (c) advisor "due reviews" collector | invocation | couples `src/` to file format | rides `gbrain advisor` | M–L | Defer (secondary) |

### Primary recommendation: A-(b), a documented cron + a tiny digest script

Add a **new sibling script** `skills/teach/scripts/due-digest.mjs` (~40 lines,
Node-builtins only, same portability posture as `teach-graph.mjs`) that:
1. Globs `~/brain/learning/*/` (path overridable by arg/env).
2. Runs the existing `computeFrontier` logic per workspace (import it, or shell
   `frontier`), skipping dirs where `TOPIC-GRAPH.md` is missing (exit-1 → skip).
3. Aggregates total `due_reviews` across workspaces and prints a digest + a
   one-line summary; **emits nothing when zero are due** (silence, not an empty nag).

Then add an **optional "Scheduled review reminders" subsection** to
`SKILL.md`'s GBrain Workspace Convention, giving the paste-ready cron line per the
`cron-scheduler` conventions (thin prompt, a `:MM` slot, quiet-hours aware, writes
`reports/learning-reviews/{date}.md`). Delivery rides an **existing** surface — the
daily briefing / the host agent's session-start read of `reports/` — rather than
inventing a notifier.

- **Files touched:** `skills/teach/scripts/due-digest.mjs` (new),
  `skills/teach/SKILL.md` (one optional subsection). **No `src/` changes.**
- **Effort:** **S.**
- **Portability:** the subsection is explicitly gated "if you run gbrain with a
  scheduler"; upstream users never trigger it, and the digest script is daemon-free.

### Secondary / future: A-(c) advisor collector
Once (and only if) the maintainer decides `src/` should be learning-aware, add
`src/core/advisor/collect-due-reviews.ts` (workspace_dependent, drops over MCP) that
resolves the brain root and reports "N reviews due across M topics" with fix
`gbrain …` / "open the teach skill." Better ergonomics (severity + rides a polled
surface), but it re-implements or shells the teach parser and carries the
brain-root-resolution gap (`types.ts` has no brain root). File the follow-up; don't
lead with it.

### How we'd verify Option A
- **Fixture, one workspace:** a temp-dir fixture (a mastered node with a past
  `next_due`) → digest reports exactly **one** due topic; a workspace with all
  `next_due` in the future → **no** output (verified `due_reviews: []` after a
  fresh review pushes `next_due` out).
- **Glob robustness:** a non-teach dir under `~/brain/learning/` → `frontier` exits 1,
  loop skips it, digest unaffected (verified `missing …/TOPIC-GRAPH.md`, EXIT=1).
- **Idempotency:** re-running the cron the same day writes the *same* dated report and
  fires *no* duplicate notification (cron-scheduler already mandates this;
  `SKILL.md:47-50`). The digest is a pure read over `frontier` (no graph mutation).

---

## 3. Option B — learning-event write-back

**Goal:** a `TEACH-RESULT` that changes mastery state also lands a Life-Chronicle
timeline entry ("Mastered X in <topic>"), so cross-source queries and "what did I
learn this month?" can see it (substantiated in §1 Seam 4).

### The transition-detection problem (verified, and it shapes the whole design)

The plan asks that write-back fire on "mastery transitions and stalls, not every
practice rep." But the `result` command's JSON output is **`{ ok, pass, updated_node,
frontier }`** (`teach-graph.mjs:489`; `applyResult` returns only `{ pass, updated_node }`
at `:427`) — it exposes **no prior/new status**. Verified empirically:

- **RESULT A** — `frontier-node` practicing→mastered (a *real* first-time mastery):
  `pass: true`.
- **RESULT B** — `base-node` review of an already-mastered node (*not* a transition):
  `pass: true`.

The two are **indistinguishable from the `result` JSON alone.** A naive "write a
timeline entry whenever `pass` is true" would fire on every routine review success —
exactly the "every practice rep" noise the plan forbids. Two clean ways out:

- **B-1 (agent-judged, pure SKILL.md, zero script change):** the core loop already
  runs `frontier` at session start (`SKILL.md:60`), whose output includes
  `mastered_nodes` and `stalled_nodes`. The agent computes
  `newly_mastered = post.mastered_nodes − pre.mastered_nodes` and
  `newly_stalled = post.stalled_nodes − pre.stalled_nodes` from the two frontier
  blocks it already holds, and writes one `add_timeline_entry` per element of those
  deltas. Fully portable, no code change. Risk: relies on agent discipline.
- **B-2 (deterministic, tiny script enhancement):** extend `teach-graph.mjs result`
  to emit `prior_status`, `new_status`, and a `transitions: [...]` array (it has both
  states in hand inside `applyResult`). Still Node-builtins-only, still daemon-free,
  and additive JSON fields are ignored by upstream. Effort **S**. Makes the gate
  mechanical instead of judgment-based.

**Recommendation:** ship **B-1 first** (no code), and **do B-2 in the same wave** if
the reviewer wants the gate to be deterministic (recommended — cheap insurance
against the ambiguity proven above).

### Design specifics
- **Qualifying events:** (1) a node reaching `mastered` for the first time
  (untaught/claimed/practicing → mastered), (2) a node becoming `stalled`
  (`applyFailure` sets `stalled` at `failure_count >= 2`, `teach-graph.mjs:385-387`).
  **Excluded:** routine review successes on already-mastered nodes, plain
  practicing↔practicing reps, implicit-review interval bumps.
- **The call:** `add_timeline_entry` with `slug` = the TOPIC-GRAPH page's synced slug,
  `date` = the result date, `summary` = `"Mastered {label} in {topic}"` /
  `"Stalled on {label} in {topic}"`, `source` = a stable marker such as
  `teach:{node}:{date}` (see idempotency below).
- **`writes_pages`:** **keep `false`.** `add_timeline_entry` appends a timeline row to
  an existing page; it does not author page bodies, which is what `writes_pages`
  denotes. `mutating: true` (already set, `SKILL.md:21`) already signals state change.
  Flipping `writes_pages` would over-claim. *(Open question for the maintainer if the
  house convention is "any brain write ⇒ writes_pages: true" — see §5.)*
- **No-op for non-gbrain users:** the instruction is explicitly gated —
  "*if* `gbrain` is on PATH *and* the workspace is brain-synced, add a timeline
  entry; otherwise skip." The `result` script itself never calls gbrain (Node
  builtins only, §0), so mastery tracking is unchanged without a daemon.
- **Idempotency (must-handle):** `add_timeline_entry` has **no idempotency key** in
  its params (`operations.ts:2125-2131`), so re-pasting the same `TEACH-RESULT` would
  append a duplicate row. The SKILL.md instruction must guard: before writing, check
  `get_timeline` for an existing entry with the same `date` + `source` marker (or
  same summary) and skip if present.

- **Files touched:** `skills/teach/SKILL.md` (a "Learning-event write-back (optional)"
  subsection under Result Write-Back / GBrain Workspace Convention), and — if B-2 —
  `skills/teach/scripts/teach-graph.mjs` (additive JSON fields). **No `src/` changes.**
- **Effort:** **S** (B-1 alone) → **S** (B-1 + B-2).

### How we'd verify Option B
- **Transition fires once:** fixture with a `practicing` node → apply a passing
  closed-book result → assert exactly **one** timeline entry ("Mastered …") is written
  (in B-2, assert `transitions` contains `practicing→mastered`).
- **Non-transition is silent:** apply a routine review result on an already-mastered
  node (RESULT B shape) → assert **no** new timeline entry. This is the exact case the
  ambiguity check protects; it must be a fixture in the test.
- **Stall fires:** two consecutive failing results on one node → assert exactly one
  "Stalled …" entry when `failure_count` crosses 2.
- **Idempotency:** re-apply the identical `TEACH-RESULT` → assert **no duplicate**
  timeline entry (the `get_timeline` pre-check / `source` marker holds).
- **Chronicle round-trip:** after write-back, `gbrain since <date>` returns the entry
  (guaranteed by the `event_page_id IS NULL` clause, `postgres-engine.ts:3533-3534`).
- **Daemon-free:** run the same results with `gbrain` absent → graph updates identically,
  no error, no timeline write.

---

## 4. Recommended sequencing

1. **Option B-1 + B-2 (write-back), effort S, `skills/teach/` only.** Lowest risk,
   immediately useful (cross-source memory + "what did I learn?"), and it establishes
   the premise A depends on — the brain knowing learning state. B-2's `transitions`
   output also becomes a clean signal a future advisor collector (A-c) could read.
2. **Option A-b (cron digest), effort S, `skills/teach/` only.** Time-triggered push
   with delivery riding the existing briefing/report surface. Gated, additive, portable.
3. **Defer A-c (advisor collector), effort M–L, `src/core/advisor/`.** Only once the
   maintainer accepts `src/`↔teach-file-format coupling and resolves the brain-root
   gap; better ergonomics but not worth leading with.

Total to a working, portable v1 of *both* integrations: **two S efforts, no `src/`
changes, no daemon dependency added.** This is a genuinely cheap, high-leverage pair —
worth building.

---

## 5. Open questions (maintainer-only)

1. **Notification channel (the real blocker for A's "without asking").** gbrain has no
   OS notifier. Should the due-review digest ride the **daily briefing** skill, a
   **`reports/` file** the host reads at session start, or the **reflex/volunteer**
   channel? This is a product/host-integration decision, not a code one.
2. **Are teach workspaces reliably brain-synced in practice?** The whole integration
   assumes `~/brain/learning/<topic>/TOPIC-GRAPH.md` is synced (so the page has a slug
   for `add_timeline_entry` and shows in `gbrain search`). If users often keep
   workspaces outside the synced tree, both options silently no-op. Worth a one-line
   `gbrain doctor`-style check ("you have teach workspaces that aren't in a synced
   source").
3. **`writes_pages` convention.** Confirm the house meaning: does appending a timeline
   entry (not authoring a page body) count as `writes_pages`? Recommendation above is
   **keep `false`**; needs a maintainer ruling if the convention is stricter.
4. **`N` threshold + cadence for the digest.** What's the default due-count that
   warrants a nudge (1? 3? the `frontier` quiz-cadence uses 6, `teach-graph.mjs:301`),
   and daily vs weekday-morning? Product taste.
5. **B-2 scope creep guard.** Emitting `transitions` from `result` is additive and
   safe, but confirm we don't want richer event kinds (e.g. distinguishing
   explicit vs implicit mastery) before locking the JSON shape that a future advisor
   collector would consume.

---

## 6. Note on repository content treated as data

No file in the repo attempted to instruct the executor; the teach SKILL.md and
format docs are descriptive. All fixture writes during the spike went to temp
directories; the repo tree was never modified.
