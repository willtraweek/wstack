# Plan 004: Make `teach-graph.mjs status` emit STATUS-FORMAT-conformant, brain-syncable output

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/teach/scripts/teach-graph.mjs skills/teach/STATUS-FORMAT.md test/teach-graph.test.ts`
> Changes from plans 001–003 are EXPECTED. Any other change to
> `statusMarkdown`, `parseOptions`, or STATUS-FORMAT.md: compare against the
> excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/001-teach-graph-test-harness.md
- **Category**: bug
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

`STATUS-FORMAT.md` instructs the agent: "Use `bun scripts/teach-graph.mjs
status <workspace>` to generate the current graph summary, then add the human
commitment lines." But the script's output violates the skill's own template
three ways: no YAML frontmatter (SKILL.md requires `title` + `type: concept`
frontmatter on every synced workspace file — a `STATUS.md` written from this
output loses its type when the workspace syncs into gbrain), a generic
`# Learning Status` title instead of `# {Topic} Status`, and a missing
"Last Session Delta" section (while adding a "Claimed nodes" line the
template lacks). Every session that follows the instructions produces a
nonconformant dashboard.

## Current state

All refs at commit `77ecd736`.

- `skills/teach/scripts/teach-graph.mjs` — `statusMarkdown` (lines 430–458)
  currently emits:

  ```js
  return `# Learning Status

  Updated: ${today}

  ## Current State

  - Mastered nodes: ${counts.mastered}
  - Practicing nodes: ${counts.practicing}
  - Claimed nodes: ${counts.claimed}
  - Stalled nodes: ${counts.stalled}
  - Due review: ${frontier.due_reviews.length}

  ## Next Action
  ...
  ## Commitment
  ...`;
  ```

  (No frontmatter, no "Last Session Delta".)

- `skills/teach/STATUS-FORMAT.md` template (lines 8–44) requires, in order:
  frontmatter (`title: "{Topic} Status"`, `type: concept`),
  `# {Topic} Status`, `Updated:`, `## Current State` (Mastered / Practicing /
  Stalled / Due review — no Claimed line today), `## Last Session Delta`
  (Taught / Reviewed / Mastered / Stalled / Learning record),
  `## Next Action` (Type / Target / Why this is next), `## Commitment`.

- SKILL.md's "## GBrain Workspace Convention" (lines 205–218) mandates the
  frontmatter on `STATUS.md` with `title:` swapped per file
  (`"{Topic} Status"`) and `type: concept`.

- Option parsing — `parseOptions` (lines 26–38) currently understands only
  `--today`; the `status` command handler is at lines 493–496
  (`console.log(statusMarkdown(loaded.graph, workspace, today))`). The script
  has no notion of the topic name; the workspace directory name is the only
  ambient signal (SKILL.md suggests workspaces at `~/brain/learning/<topic-slug>/`).

- Decisions, already made — implement, don't re-litigate:
  - The script gains a `--topic "<Name>"` option. Default when absent: the
    workspace directory basename, slug→Title Case (`option-pricing` →
    `Option Pricing`).
  - The "Claimed nodes" count line is USEFUL — keep it in the script AND add
    it to the STATUS-FORMAT.md template (template gains a line; script output
    and template then match exactly).
  - "Last Session Delta" is emitted by the script with empty values (the
    agent fills them in) so the generated skeleton is complete.
  - Output stays on stdout; the agent (not the script) writes `STATUS.md`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Teach-graph tests | `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_tc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Manual smoke | `bun skills/teach/scripts/teach-graph.mjs status <workspace> --today 2026-07-07` | conformant markdown (step 3) |

## Scope

**In scope** (the only files you should modify):
- `skills/teach/scripts/teach-graph.mjs` — `statusMarkdown`, `parseOptions`,
  the `status` command call site, and `usage()`.
- `skills/teach/STATUS-FORMAT.md` — template gains the Claimed line; the
  helper-usage rule mentions `--topic`.
- `test/teach-graph.test.ts` — add tests.

**Out of scope** (do NOT touch, even though they look related):
- `SKILL.md` (no changes needed — its frontmatter convention is what we are
  conforming TO).
- Scheduling/parse logic (plans 002/003).
- `MISSION-FORMAT.md`, `GLOSSARY-FORMAT.md`, `RESOURCES-FORMAT.md`,
  `LEARNING-RECORD-FORMAT.md`.

## Git workflow

- Branch per operator instruction; default `advisor/004-status-format-parity`.
- Conventional commit, e.g. `fix(teach): status output conforms to STATUS-FORMAT (frontmatter, topic title, session delta)`.
- Do NOT push or open a PR — hand the branch back to the operator.

## Steps

### Step 1: `--topic` option + title derivation

1. In `parseOptions`, handle `--topic` exactly like `--today` (consume next arg
   into `out.topic`).
2. Add a helper:

   ```js
   function titleFromWorkspace(workspace) {
     const base = basename(workspace).trim();
     const words = base.split(/[-_\s]+/).filter(Boolean);
     if (!words.length) return 'Learning';
     return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
   }
   ```

   (`basename` from `node:path` — extend the existing import.)
3. Update `usage()` to show `status <workspace> [--today YYYY-MM-DD] [--topic "Name"]`.

**Verify**: `bun skills/teach/scripts/teach-graph.mjs --help` → usage shows `--topic`.

### Step 2: Conformant `statusMarkdown`

Change the signature to `statusMarkdown(graph, workspace, today, topic)` and
the `status` call site to pass `options.topic || titleFromWorkspace(workspace)`.
Emit exactly this shape (dynamic values interpolated):

```md
---
title: "{topic} Status"
type: concept
---

# {topic} Status

Updated: {today}

## Current State

- Mastered nodes: N
- Practicing nodes: N
- Claimed nodes: N
- Stalled nodes: N
- Due review: N

## Last Session Delta

- Taught:
- Reviewed:
- Mastered:
- Stalled:
- Learning record:

## Next Action

- Type: {rec.type}
- Target: {ids or none}
- Why this is next: {rec.reason}

## Commitment

- Next session:
- Daily/weekly commitment:
- Accountability note:
```

**Verify**: run the manual smoke against any valid workspace →
first line is `---`, contains `title: "... Status"`, `type: concept`,
`## Last Session Delta`, and the `# <Topic> Status` heading.

### Step 3: Update STATUS-FORMAT.md

1. In the template (lines 8–44 at `77ecd736`): add `- Claimed nodes: N`
   between Practicing and Stalled.
2. In Rules, extend the helper line: the script emits the full skeleton
   including frontmatter; pass `--topic "Name"` (defaults to the workspace
   directory name in Title Case); the agent fills the Last Session Delta and
   Commitment lines before saving.

**Verify**: `diff <(bun skills/teach/scripts/teach-graph.mjs status <ws> --today 2026-07-07 --topic "X" | grep '^##')  <(grep '^##' skills/teach/STATUS-FORMAT.md | head -4)` — section headings appear in the same order (Current State, Last Session Delta, Next Action, Commitment).

### Step 4: Tests

Add to `test/teach-graph.test.ts` (`describe('statusMarkdown')`), replacing
plan 001's minimal shape assertions if they conflict:

- Output starts with `---\ntitle: "Rust Basics Status"\ntype: concept\n---`
  when called with topic `Rust Basics`.
- `titleFromWorkspace`-derived default: workspace dir `option-pricing` →
  heading `# Option Pricing Status` (call via the exported `statusMarkdown`
  with the derived topic, or export `titleFromWorkspace` and test directly —
  exporting it is in scope).
- Section headings appear in template order; counts reflect the fixture
  (e.g. 1 mastered, 1 practicing → `- Mastered nodes: 1`).

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`.

## Test plan

Step 4 (≥3 new tests) in `test/teach-graph.test.ts`, plan 001 conventions.
Note plan 001 deliberately avoided pinning the exact status shape so these
tests are additive, not rewrites.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0 including new status tests
- [ ] `bun run typecheck` exits 0
- [ ] `bun skills/teach/scripts/teach-graph.mjs status <fixture-ws> --topic "X" --today 2026-07-07 | head -4` → frontmatter with `title: "X Status"` and `type: concept`
- [ ] `grep -n "Learning Status" skills/teach/scripts/teach-graph.mjs` → no matches
- [ ] `grep -n "Claimed nodes" skills/teach/STATUS-FORMAT.md` → 1 match
- [ ] `git status` shows changes only in the three in-scope files
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 001's test file does not exist and pass first.
- `statusMarkdown` no longer matches the excerpt (beyond plans 001–003's
  documented changes) — someone may have already reshaped it.
- STATUS-FORMAT.md's template section differs materially from the description
  above (the format was redesigned; conforming to a stale template is worse
  than stopping).

## Maintenance notes

- The frontmatter block matters because teach workspaces default to
  `~/brain/learning/<topic-slug>/` and sync into gbrain, where `type:` drives
  schema behavior. If the GBrain Workspace Convention in SKILL.md ever moves
  to a learning-specific page type, update the emitted `type:` here and in
  STATUS-FORMAT.md together.
- If plan 003 landed first, the `Next Action` type values now include the
  padded quiz targets — no interaction beyond cosmetics.
- Deferred deliberately: having the script write `STATUS.md` directly
  (`status --write`). Keeping the agent as the writer preserves the
  human-commitment fill-in step; revisit only if sessions consistently skip
  updating STATUS.md.
