# Workflow: skillpack + gstack

skillpack is a **companion to [gstack](https://github.com/garrytan/gstack)**, not a standalone
process. gstack owns the build pipeline (plan → ship → deploy); skillpack adds the pieces
gstack doesn't have: domain language, test-first discipline, design vocabulary, human-only
wizards, and the non-code thinking/learning/research skills. Install gstack first
(`~/.claude/skills/gstack`), then `scripts/link-skills.sh`.

Checked against gstack v1.91.30 (2026-10-06).

Use `skillpack-update` to update this pack or opt into automatic updates at skill startup.
It manages this checkout independently of gstack's updater.

## The rule: ceremony scales with risk

The old full chain (`/office-hours → /plan-ceo-review → /plan-design-review →
/plan-eng-review → /plan-devex-review → implement → /review → /ship`) is retired:

- **The four plan reviews are one command now.** `/autoplan` runs CEO → design → DX → eng,
  skips the ones that don't apply, decides the mechanical questions itself, and stops only
  for taste calls. Eng always runs last, so its test plan reflects the final plan.
- **`/review` before `/ship` is double work.** `/ship` runs the pre-landing review, an
  adversarial pass, the coverage audit, plan-completion and a docs audit itself.
- **What stays manual is what models still don't do unprompted:** challenging the premise
  (`/office-hours`), pinning down vague terms (`/grill-with-docs`), and writing the test
  *before* the code (`tdd`).

Pick the lightest lane that fits. Escalate when you discover the work is bigger than it looked.

## Pick a lane

| Situation | Lane |
|---|---|
| Typo, config tweak, one obvious edit | **0. Just do it** → `/ship` |
| Something is broken | **1. Bug** |
| Clear feature, you already know the design | **2. Small build** |
| New feature, unclear scope, or product-facing | **3. Full build** |
| Domain is fuzzy (new concepts, overloaded names) | **3** with `/grill-with-docs` first |
| Someone else (an agent, later-you) should build it | **4. Delegate** |
| Codebase feels hard to change; module design questions | **5. Architecture** |
| A human has to click through dashboards / secrets / a cutover | **6. Manual ops** |
| Not code: a hard decision, research, learning | **7. Thinking** |

### 0. Just do it
Edit → `/ship`. No plan, no grilling. If the edit grows past one sitting, move to lane 2.

### 1. Bug
`/investigate` → `/ship`

`/investigate` already writes a regression test that fails before the fix and passes after.
Don't also run `tdd`; that's two red/green loops for one bug. Use tdd's anti-pattern list
only to sanity-check that regression test (not tautological, not mocking our own code).

### 2. Small build
`tdd` → `/simplify` → `/ship`

Say "build this test-first". With no gstack Test Plan for the branch, tdd asks which interfaces
(seams) to test; agree them, then one failing test → minimal code → next. `/simplify` (a Claude Code built-in,
not gstack; on Codex just ask for a cleanup pass) is the refactor step tdd keeps out of the loop.

### 3. Full build
`/office-hours` → [`/grill-with-docs`] → `/autoplan` → `tdd` → `/simplify` → [`/qa`] → `/ship` → [`/land-and-deploy`]

- `/office-hours` writes the design doc everything downstream reads.
- `/grill-with-docs` (optional) when terms are fuzzy: settles vocabulary into `GLOSSARY.md`
  and hard-to-reverse calls into `docs/adr/`. Every later skill uses those words.
- `/autoplan` writes the **Test Plan** to `~/.gstack/projects/<slug>/…-eng-review-test-plan-*.md`.
  If the plan adds new modules or interfaces, ask `codebase-design` to check them (deletion test,
  one-adapter rule) before building; cut any seam that fails.
- `tdd` finds that Test Plan itself (same repo + branch): its **Critical Paths are the slices**,
  its `Value:` cards are each test's spec, and it starts without re-asking which seams to test.
- `/qa` when there's a browser/UI surface; it reads the same test plan.
- `/ship`'s coverage audit should find almost nothing to add. If it generates a lot of
  tests, the tdd loop was skipped.
- Run `/plan-eng-review` alone (instead of `/autoplan`) only when you want just the
  architecture review and want to answer each question yourself.

### 4. Delegate
`/office-hours` → `/spec` (optionally `--execute`) → … → `/ship` closes the issue

`/spec` writes an implementation-free spec as a GitHub issue, and can spawn an agent in a
fresh worktree to build it. Use it for backlog and hand-offs, not for work you're doing in
this session (that's lane 3).

### 5. Architecture
`improve` (audit → executor plans) and `codebase-design` (vocabulary, "design it twice")
→ `tdd` at the new interface → `/test-audit` → `/ship`

- Use the deletion test on suspect modules: if deleting it makes complexity vanish, it was
  a pass-through.
- One adapter is a hypothetical seam; two is a real one. Don't add interfaces nothing varies across.
- After deepening, `/test-audit` removes the old tests on the merged shallow pieces
  ("replace, don't layer").

### 6. Manual ops
`wizard` (generates the step-by-step script) with `/careful` or `/guard` on.
For a risky live change, `/freeze` the edit scope first.

### 7. Thinking (no code)
| Need | Skill |
|---|---|
| Stress-test a plan or decision, one round of questions at a time | `grilling` |
| Hard problem: red-team, steelman, distill | `adversarial-thinking` |
| Same, but run while you're away: one intake, cast 4-8 seats, come back to the artifact and the questions only you can answer | `auto-council` |
| Is this idea worth building at all? | `/office-hours` |
| Cited research report saved to the brain | `brain-deep-research` |
| Learn a topic over many sessions | `teach` |
| Find and spec recurring loops worth delegating | `loop-me` |
| Digest a book/podcast/lecture | `longform-digest` |
| Drop links to ingest into the brain | `ingestion-thread` |
| Explain a topic as a narrated video | `explainer-video` |

## Around every lane

| When | Use |
|---|---|
| Lost the thread / "wait, what?" | `wait-what` |
| Play back my goal before you start | `in-your-own-words` |
| Stopping mid-task, resuming later | `/context-save` → `/context-restore` |
| Touching prod, deleting things, or long autonomous runs | `/careful`, `/guard`, `/freeze` |
| After merging | `/land-and-deploy` → `/canary`; `/document-release` if docs drifted |
| Before a launch / handling secrets | `/cso` |
| Weekly | `/retro` |

## What flows between skills

| Artifact | Written by | Read by |
|---|---|---|
| Design doc | `/office-hours` | `/autoplan`, `/plan-*-review` |
| Test Plan (Critical Paths) | `/autoplan`, `/plan-eng-review` | `tdd`, `/qa`, `/ship` |
| `GLOSSARY.md`, `docs/adr/` | `domain-modeling`, `/grill-with-docs` | `tdd`, `wait-what`, `codebase-design`, every reader of the repo; indexed into gbrain by `/sync-gbrain` |
| GitHub issue spec | `/spec` | spawned agent, `/ship` (closes it) |
| Executor plans | `improve` | the executing agent |
| Cross-session decisions | gstack decision log | every gstack skill |

ADRs are the repo-facing record of a decision; the gstack decision log is the
cross-session one. Record a hard-to-reverse architectural call in both.

## Don'ts

- Don't run the four `/plan-*-review` skills by hand in sequence. That's `/autoplan`.
- Don't run `/review` right before `/ship`. `/ship` runs it.
- Don't run `tdd` inside `/investigate`.
- Don't use `/spec` for work you're about to do yourself.
- Don't let two skills own the same job. If gstack has it, the skillpack version doesn't get vendored.
  That's why Matt Pocock's `retro`, `code-review`, `pr`, `to-spec`/`to-tickets`, `handoff` and `diagnosing-bugs` are not in this pack.
