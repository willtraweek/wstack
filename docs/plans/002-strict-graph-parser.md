# Plan 002: Make the TOPIC-GRAPH parser strict, indent-flexible, and round-trip safe

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/teach/scripts/teach-graph.mjs skills/teach/TOPIC-GRAPH-FORMAT.md test/teach-graph.test.ts`
> Changes from plan 001 (exports + `import.meta.main` guard + new test file)
> are EXPECTED. Any other change to `parseGraphYaml`/`scalar`: compare the
> "Current state" excerpts against the live code; on a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/001-teach-graph-test-harness.md
- **Category**: bug
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

`TOPIC-GRAPH.md` is the canonical record of what the learner knows. Two
confirmed parser bugs can silently destroy or corrupt it:

1. **Silent empty parse.** The parser only recognizes a node when its `- `
   dash sits at exactly 2 spaces of indent. A graph written in any other
   valid-YAML indent style (0-indent dashes are the most common LLM/hand
   style) parses as **zero nodes** — and `validate` then reports
   `ok: true, node_count: 0`, while `frontier` reports
   `"all graph nodes are mastered or graph is empty"`. Demonstrated at plan
   time: a 1-node zero-indent graph → "complete". The tool that exists to
   prevent vibes-based teaching instead tells the agent the curriculum is
   finished.
2. **Round-trip corruption.** Flow arrays are split on raw commas, ignoring
   quotes. Demonstrated: `evidence: ["saw it once, liked it", "second note"]`
   becomes `evidence: ["\"saw it once", "liked it\"", "second note"]` after
   one `result` write — permanently, in the user's state file.

Different sessions (and different models) will author and hand-edit these
graphs for months; indent drift and commas are when-not-if events.

## Current state

- `skills/teach/scripts/teach-graph.mjs` — all logic lives here. After plan
  001 the functions are exported and tested; their bodies are unchanged from
  the excerpts below.

- The comma bug — `scalar()` (lines 57–71 at `77ecd736`):

  ```js
  if (raw.startsWith('[') && raw.endsWith(']')) {
    const body = raw.slice(1, -1).trim();
    if (!body) return [];
    return body.split(',').map((part) => scalar(part.trim())).filter((part) => part !== null && part !== '');
  }
  ```

  `body.split(',')` splits inside quoted items.

- The indent bug — `parseGraphYaml()` (lines 85–136 at `77ecd736`), abridged:

  ```js
  for (const rawLine of lines) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    if (!inNodes) {
      if (/^nodes:\s*$/.test(rawLine.trim())) inNodes = true;
      continue;
    }
    const indent = rawLine.match(/^\s*/)[0].length;
    const trimmed = rawLine.trim();
    if (indent === 2 && trimmed.startsWith('- ')) {   // <-- node ONLY at indent 2
      ...
    }
    if (!current) continue;                            // <-- silently drops lines
    if (indent >= 4 && trimmed.startsWith('- ')) { ... }
    if (indent >= 4) { ... }
    // lines at indent 0,1,3 that aren't a node dash fall through — silently ignored
  }
  ```

- Callers that must keep working unchanged: `loadGraph` (line 172) is the only
  caller of `extractYaml` + `parseGraphYaml`; `serializeGraph` (lines 191–211)
  always emits the canonical 2-space format — do not change the serializer.

- The documented canonical format (`skills/teach/TOPIC-GRAPH-FORMAT.md`,
  template at lines 17–44): 2-space `- id:` dashes, 4-space keys, flow arrays
  for `requires`/`evidence`/`exercises`.

- `validate` command behavior (lines 471–475): prints
  `{ ok, errors, node_count }` and exits 0 when `errors` is empty — including
  when `node_count` is 0.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Teach-graph tests | `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_tc.txt 2>&1; echo "EXIT=$?"` | `EXIT=0` |
| Manual smoke | `bun skills/teach/scripts/teach-graph.mjs validate <workspace>` | see steps |

## Scope

**In scope** (the only files you should modify):
- `skills/teach/scripts/teach-graph.mjs` — `scalar()` array branch,
  `parseGraphYaml()`, and the `validate` command output only.
- `test/teach-graph.test.ts` — add regression tests.
- `skills/teach/TOPIC-GRAPH-FORMAT.md` — one small doc addition (step 4).

**Out of scope** (do NOT touch, even though they look related):
- `serializeGraph` — output stays byte-identical to today's canonical format.
- Scheduling/result logic (`applyResult`, `computeFrontier`, `applySuccess`,
  `applyFailure`) — plan 003's territory.
- `skills/teach/SKILL.md`.

## Git workflow

- Branch per operator instruction; default `advisor/002-strict-graph-parser`.
- Conventional commit, e.g. `fix(teach): strict indent-flexible graph parse + quote-aware flow arrays`.
- Do NOT push or open a PR — hand the branch back to the operator.

## Steps

### Step 1: Quote-aware flow-array splitting in `scalar()`

Replace the `body.split(',')` logic with a character-walk tokenizer, e.g.:

```js
function splitFlowItems(body) {
  const items = [];
  let cur = '';
  let quote = null; // '"' | "'" | null
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      cur += ch;
      if (ch === quote) {
        if (quote === "'" && body[i + 1] === "'") { cur += body[i + 1]; i += 1; } // '' escape
        else quote = null;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch; cur += ch;
    } else if (ch === ',') {
      items.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  if (quote) throw new Error(`unterminated quote in flow array: [${body}]`);
  items.push(cur);
  return items;
}
```

Then in `scalar()`'s array branch:
`return splitFlowItems(body).map((part) => scalar(part.trim())).filter((part) => part !== null && part !== '');`

Note `scalar()` already handles fully-quoted items (`"..."` via `JSON.parse`,
`'...'` via slice + `''` unescape) — the tokenizer's only job is to split on
the right commas.

**Verify**: `bun test test/teach-graph.test.ts` (with step 3's tests in place
this fails until done — it's fine to write step 3's tests first) and the
manual smoke in step 5.

### Step 2: Strict, indent-flexible `parseGraphYaml()`

Rewrite the loop with these exact semantics:

1. Lines before `nodes:` — accept only blank lines and `#` comments; any
   other content before `nodes:` → throw
   `` `unexpected content before 'nodes:': ${line}` ``. A yaml block missing
   `nodes:` entirely → throw (`'TOPIC-GRAPH.md yaml block must start with nodes:'`).
2. `nodes: []` (inline empty) is a valid empty graph; `nodes:` followed by
   nothing is also valid-empty.
3. The **first** line after `nodes:` matching `/^(\s*)- /` fixes
   `dashIndent` (its indent width; 0 and 2 are both fine). Every subsequent
   node starts with `- ` at exactly `dashIndent`.
4. Node keys and block-list items must be indented **more than** `dashIndent`
   (use `> dashIndent` instead of today's hardcoded `>= 4`). Keep the existing
   key/list-item handling logic otherwise (including `parseKeyValue` and the
   `listKey` mechanism).
5. **No silent drops.** Any non-blank, non-comment line inside the block that
   is not (a) the `nodes:` header, (b) a node dash at `dashIndent`, (c) a
   key/list-item line indented deeper than `dashIndent` → throw
   `` `unparseable line in TOPIC-GRAPH.md yaml block: ${rawLine}` ``.
   This replaces both silent `continue` paths (`if (!current) continue` and
   the fall-through for shallow-indent lines).

Keep the function signature and return shape (`{ nodes }`) identical.

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0` once step 3's tests exist.

### Step 3: Regression tests

Add to `test/teach-graph.test.ts` (new `describe('parser strictness')`):

- Zero-indent graph (dash at 0, keys at 2) parses to the same node list as
  the canonical 2-space fixture.
- 4-space-dash graph (dash at 4, keys at 6) also parses identically.
- Mixed dash indent (first node at 2, second at 0) → throws.
- A stray line `banana` between two nodes → throws with the line in the message.
- A key line at indent ≤ dashIndent (e.g. dash at 2, `label:` at 1) → throws.
- `nodes: []` and bare `nodes:` → `{ nodes: [] }`, no throw.
- Comma round-trip: node with
  `evidence: ["saw it once, liked it", "second note"]` — after
  `parseGraphYaml` → `serializeGraph` → `parseGraphYaml`, evidence deep-equals
  `["saw it once, liked it", "second note"]`.
- Unterminated quote in a flow array → throws.
- Escaped quote content survives: `["it's fine", "she said \"hi\""]`
  round-trips intact.

**Verify**: `bun test test/teach-graph.test.ts > /tmp/teach_tests.txt 2>&1; echo "EXIT=$?"` → `EXIT=0`, all new tests pass.

### Step 4: Make `validate` loud about empty graphs, and document strictness

1. In the `validate` command handler (lines 471–475 at `77ecd736`), add a
   `warnings` array to the JSON output: `["graph has zero nodes"]` when
   `node_count === 0`, else `[]`. Keep `ok`/exit-code semantics unchanged
   (an intentionally-empty graph is legal; it just can no longer happen by
   accident thanks to step 2).
2. In `skills/teach/TOPIC-GRAPH-FORMAT.md`, add two sentences under "## Rules":
   node dashes may sit at any consistent indent (the helper accepts 0 or 2),
   and the helper rejects lines it cannot parse instead of skipping them —
   run `validate` after any hand edit.

**Verify**: `bun skills/teach/scripts/teach-graph.mjs validate <empty-graph workspace>` → output includes `"warnings": ["graph has zero nodes"]`, exit 0.

### Step 5: Manual end-to-end smoke

In a scratch dir (NOT inside the repo), create `TOPIC-GRAPH.md` with a
zero-indent single mastered node (copy the template from
`TOPIC-GRAPH-FORMAT.md`, re-indent dashes to column 0):

- `bun skills/teach/scripts/teach-graph.mjs validate <dir>` →
  `"node_count": 1` (was 0 before this plan).
- `bun skills/teach/scripts/teach-graph.mjs result <dir> --stdin --today 2026-07-07` with the exact one-line result sent through the process stdin channel, never shell interpolation.
  → `"ok": true`; the rewritten file contains the updated node (the file is
  re-serialized into the canonical 2-space format — expected).

**Verify**: outputs as described; then delete the scratch dir.

## Test plan

Covered by step 3 (≥9 new tests in `test/teach-graph.test.ts`, extending plan
001's suite). Plus: every pre-existing plan-001 test still passes — the
canonical format's parse results must be byte-for-byte unaffected.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0; includes zero-indent,
      stray-line-throws, and comma round-trip tests
- [ ] `bun run typecheck` exits 0
- [ ] Step 5 smoke: zero-indent graph reports `node_count: 1` and accepts a result
- [ ] `grep -n "body.split(',')" skills/teach/scripts/teach-graph.mjs` returns no matches
- [ ] `git status` shows changes only in the three in-scope files
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 001's suite does not exist or does not pass before you start
  (dependency not met).
- `parseGraphYaml`/`scalar` bodies differ from the excerpts beyond plan 001's
  mechanical export changes.
- Strictness breaks a fixture you believe is canonical-format-valid — do not
  loosen the rules to make it pass; report the fixture.
- You find yourself modifying `serializeGraph` or any scheduling function.

## Maintenance notes

- Considered and rejected: replacing the hand parser with `Bun.YAML.parse`
  (available in the repo's Bun 1.3.11). Rejected because (a) precise
  per-line error messages are the point of this plan, (b) the custom
  serializer must stay anyway for stable diffs, and (c) the script currently
  also runs under plain `node`. If the parser grows again, revisit.
- Strictness means previously-"working" malformed graphs now error loudly.
  That is the intent; the error message includes the offending line so the
  agent can fix the file. Reviewer should confirm error messages read well.
- If a future format revision adds node fields, the parser needs no change
  (keys are generic) — but `normalizeNode`/`serializeGraph` allowlist fields,
  so new fields must be added there.
