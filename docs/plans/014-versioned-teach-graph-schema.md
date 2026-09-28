# Plan 014: Version TOPIC-GRAPH and migrate legacy workspaces explicitly

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. Do not update `plans/README.md`; the reviewer
> maintains the plan index.
>
> **Drift check (run first)**:
> `git diff --stat bb1c802f..HEAD -- skills/teach/scripts/teach-graph.mjs skills/teach/TOPIC-GRAPH-FORMAT.md skills/teach/SKILL.md test/teach-graph.test.ts`
> Plans 011-013 are expected to have changed the script/tests and plan 012 is
> expected to have tightened the graph-format document. Confirm the live code
> has plan 012's raw validator and plan 013's confined
> `withWorkspaceMutation` transaction. Any other schema/migration work is a
> STOP condition until reconciled.

## Status

- **Status**: DONE — original commit `1e9864ae`; effective replay `31fedf22` on `codex/teach-improvements-ship` after rollback `a4d83a00`
- **Priority**: P1
- **Effort**: M
- **Risk**: MED
- **Depends on**: `plans/013-transactional-confined-teach-writes.md`
- **Category**: migration
- **Planned at**: commit `bb1c802f`, 2026-07-09

## Why this matters

The graph file has no durable format version. Any future field or ledger
projection must either guess which shape it loaded or silently reinterpret old
state. That is especially dangerous because `result` immediately rewrites the
whole YAML block: a helper with new assumptions can make an irreversible
format change during an otherwise ordinary assessment.

This plan makes unversioned files explicit legacy version 0, introduces a
small sequential migration registry, and requires a deliberate, atomic
`migrate` command before a legacy graph can be mutated. Version 1 changes only
the envelope, not mastery data. That narrow first migration proves the
mechanism before plan 015 uses it for a stateful version 1-to-2 ledger baseline.

## Current state

All excerpts are from `bb1c802f`. Plans 012-013 will have tightened parsing and
writes, but neither is expected to add a schema version.

- `parseGraphYaml` recognizes only the `nodes:` top-level key
  (`skills/teach/scripts/teach-graph.mjs:128-151`):

  ```js
  if (!inNodes) {
    if (/^nodes:\s*$/.test(trimmed)) {
      inNodes = true;
      continue;
    }
    if (/^nodes:\s*\[\s*\]$/.test(trimmed)) {
      inNodes = true;
      inlineEmpty = true;
      continue;
    }
    throw new Error(`unexpected content before 'nodes:': ${trimmed}`);
  }
  ```

  Plan 012's raw validator is expected to allow exactly `{ nodes }`; this plan
  must deliberately extend that allowlist rather than bypass it.

- The returned graph and serializer have no version
  (`skills/teach/scripts/teach-graph.mjs:194-196,252-271`):

  ```js
  return { nodes };

  export function serializeGraph(graph) {
    const lines = ['nodes:'];
    // ... node serialization ...
  }
  ```

- The `validate` CLI returns only structural state
  (`skills/teach/scripts/teach-graph.mjs:617-621`):

  ```js
  const result = { ok: errors.length === 0, errors, warnings, node_count: loaded.graph.nodes.length };
  ```

  It cannot tell an operator that a valid legacy graph requires migration.

- The `result` command applies any graph it can parse. After plan 013 it will
  be transaction-safe, but without a version check it can still rewrite a
  legacy shape implicitly.
- Corrected plan 011 adds `scanWorkspaces`; each workspace entry currently
  reports topic/frontier state but no schema version or migration requirement.
- `skills/teach/TOPIC-GRAPH-FORMAT.md:17-44` begins the canonical block with
  `nodes:`. New workspaces created from the documented template are therefore
  indistinguishable from every older workspace.
- `skills/teach/SKILL.md:69-76` lists `validate`, `frontier`, `result`, and
  `status` (plus plan 011's expected `scan`), but no migration command.
- There is no migration registry, current-version constant, future-version
  refusal, dry run, or migration test in `test/teach-graph.test.ts`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Teach tests | `bun test test/teach-graph.test.ts > /tmp/teach_014_tests.txt 2>&1; echo "EXIT=$?"; tail -30 /tmp/teach_014_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_014_tc.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_014_tc.txt` | `EXIT=0` |
| Skill conformance | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts test/routing-eval-cli.test.ts > /tmp/teach_014_conf.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_014_conf.txt` | `EXIT=0` |
| Dry-run smoke | `bun skills/teach/scripts/teach-graph.mjs migrate <legacy-workspace> --dry-run` | exit 0; JSON says `from_version: 0`, `to_version: 1`, `changed: true`, `wrote: false`, `commit_state: not_written` |
| Migration smoke | `bun skills/teach/scripts/teach-graph.mjs migrate <legacy-workspace>` | exit 0; JSON says migration wrote version 1 and reports plan 013 commit metadata |

## Scope

**In scope** (the only files you should modify):

- `skills/teach/scripts/teach-graph.mjs` — version-aware parsing/serialization,
  constants, migration registry/runner, mutating-command gate, `migrate` CLI,
  and additive version diagnostics in read-only JSON/scan output.
- `test/teach-graph.test.ts` — parser, pure migration, CLI, transaction-failure,
  and mixed-version scan regressions.
- `skills/teach/TOPIC-GRAPH-FORMAT.md` — version 1 template and version/migration
  contract.
- `skills/teach/SKILL.md` — add the migrate command and explicit-before-write
  guidance only; do not change triggers or routing.

**Out of scope** (do NOT touch):

- Any file under `src/`, any general gbrain/database migration, or a shared
  schema framework. This version belongs only to the teach workspace format.
- Automatic/implicit migration during `result`, `frontier`, `status`, or
  `scan`. Mutation of a legacy graph must require the explicit command.
- Any mastery-node data transformation in version 0-to-1. Version 1 adds only
  the envelope field.
- Ledger directories, attempt IDs, replay, chronology, provenance, cursor/head
  fields, or a version 2 shape — plan 015.
- STATUS projection, artifact validation, routing parity, brain page metadata,
  and spacing behavior.
- Changes to plan 012's topology rules, plan 013's lock/write safety, or plan
  011's timeline behavior.
- Editing `plans/README.md`.

## Git workflow

- Branch: `codex/teach-plan-014` after plan 013 lands.
- One conventional commit, e.g.
  `feat(teach): version and migrate topic graphs`.
- Do not push or open a PR unless the operator explicitly requests it.
- Do not edit `plans/README.md`.

## Version contract

- `schema_version` is an integer top-level key inside the one fenced YAML block.
- Unversioned files, and files explicitly declaring `schema_version: 0`, are
  legacy version 0.
- Version 1 is:

  ```yaml
  schema_version: 1
  nodes:
    # unchanged node schema
  ```

- `CURRENT_GRAPH_SCHEMA_VERSION` is 1 after this plan.
- Read-only commands may inspect version 0. Graph-mutating commands refuse it
  with an exact `migrate` instruction.
- A version greater than current is never parsed as current, downgraded, or
  written. It produces a future-version error telling the operator to upgrade
  the teach helper.
- Migrations are sequential, pure, deterministic, and never skipped. There is
  one registry entry for every `n -> n + 1` transition.

## Steps

### Step 1: Parse and serialize an explicit graph version

Add and export:

```js
export const LEGACY_GRAPH_SCHEMA_VERSION = 0;
export const CURRENT_GRAPH_SCHEMA_VERSION = 1;
```

Extend the strict parser with these exact rules:

1. An optional `schema_version: <integer>` may appear once before `nodes:`.
   Parse its raw unquoted token with canonical
   `^(0|[1-9][0-9]*)$`, then require `Number.isSafeInteger`; do not pass it
   through the general scalar coercer before lexical validation.
2. Absence means version 0; explicit `schema_version: 0` is also accepted.
3. Reject duplicates, booleans, null, quoted numeric strings, fractions,
   negatives (including `-0`), a leading `+`, non-canonical leading zeros,
   unsafe integers, and any placement inside/after the node list.
4. Reject an integer greater than current immediately with a stable message:
   `unsupported TOPIC-GRAPH schema_version N; this helper supports through 1; upgrade before writing`.
5. Continue to reject every unknown top-level key.

Update plan 012's raw graph validator so `{ schema_version, nodes }` is the
only version-aware top-level shape, both keys are required on runtime graph
objects, and the version is a safe integer in the supported range. Return a
runtime graph with `schema_version` always present, including `0` for an
unversioned file.

Change `serializeGraph` to run the raw version gate and emit
`schema_version: ${graph.schema_version}` as the first line, then the existing
`nodes:` serialization. It rejects a missing, unsafe, negative, or future
runtime version and must not silently substitute the current version when the
graph object says zero; only a migration may change the value. This prevents a
direct exported serializer call from creating unsupported future state.

Update existing fixture builders/tests so the canonical template represents
version 1 while dedicated legacy fixtures omit the key. Do not mass-edit
unrelated test expectations: tests about node math should consume the canonical
version-1 fixture, and parser/migration tests own version 0.

**Verify**: tests prove unversioned and explicit-zero files parse as version 0,
the new template parses as version 1, and malformed/future versions fail with
the exact diagnostic.

### Step 2: Add a pure sequential migration registry

Define a module-local registry keyed by source version. Each entry accepts a
graph and returns a new graph for exactly the next version. Add exported
`migrateGraph(graph, targetVersion = CURRENT_GRAPH_SCHEMA_VERSION)` for direct
tests and future plan 015 use.

Permit one narrow third-argument test-options seam (or an explicitly named
exported internal helper) to inject a registry/current-version for the
synthetic missing-step regression. Production defaults and every CLI call use
only the module-local registry/constants; no CLI option or environment variable
may inject migration code.

Required behavior:

- validate source/target versions before doing work;
- clone rather than mutate the caller's graph;
- for each version, look up exactly one `n -> n + 1` function and STOP with a
  missing-migration error if absent;
- after every step, serialize, reparse, and run raw plus semantic graph
  validation before continuing;
- return `{ graph, from_version, to_version, steps, changed }`;
- current-to-current returns an independent validated graph, `steps: []`, and
  `changed: false`;
- rerunning migration on already-current state is deterministic/idempotent;
- target older than source is a downgrade error, never an implicit no-op.

The sole registry entry in this plan is version 0-to-1. It changes only
`schema_version: 0` to `schema_version: 1`; node order, values, evidence,
counters, dates, and surrounding Markdown are not migration inputs and must not
be semantically changed.

**Verify**: pure tests deep-freeze or snapshot the input, assert it remains
unchanged, assert exact `steps: ['0->1']`, and compare every migrated node to the
legacy node before testing serialized version output.

### Step 3: Gate every graph mutation on current schema

Add a helper such as `assertCurrentGraphVersion(graph, workspace)` with two
distinct errors:

- version below current: name the version and print the exact command
  `bun skills/teach/scripts/teach-graph.mjs migrate <workspace>` when invoked
  from the repository root;
- version above current: tell the operator to upgrade; never suggest migrate or
  downgrade.

Call it inside plan 013's `withWorkspaceMutation` callback for the `result`
command, after the locked read and before `applyResult`. Do not put a universal
version assertion inside the transaction primitive itself, because `migrate`
must intentionally load an older version and plan 015 will add the next
migration.

Read-only policy:

- `validate` accepts a structurally valid v0 graph and adds
  `schema_version`, `current_schema_version`, and `migration_required` to JSON;
- `frontier` adds the same three fields to its JSON envelope without changing
  `computeFrontier`'s scheduling semantics;
- corrected plan 011's `scanWorkspaces` adds `schema_version` and
  `migration_required` to each valid workspace entry and counts migration-
  required workspaces in an additive total;
- `status` may render legacy graph state unchanged. Do not add a STATUS field
  or projection in this plan.

**Verify**: a v0 result command exits nonzero and leaves exact bytes/inode
unchanged; validate/frontier/scan still inspect it and report migration needed;
a v1 result succeeds normally.

### Step 4: Add `migrate [--dry-run]` through the transaction seam

Extend `usage()` and `parseOptions` with:

```text
migrate <workspace> [--dry-run]
```

Use command-specific migration option parsing so existing result/scan token
handling is not globally weakened or broken. Accept at most one bare
`--dry-run`; reject a duplicate, `--dry-run=value`, a following/extra
positional value, `--today`, `--topic`, and every unknown flag rather than
treating them as migration content.

Add and export an orchestration seam equivalent to:

```js
migrateWorkspace(workspace, { dryRun = false, transactionOptions = {} } = {})
```

The CLI delegates to it. `transactionOptions` is an internal/direct-test seam
for plan 013's `beforeRename`, directory-fsync, and cleanup fault injection;
never expose those as CLI flags or environment variables. The function returns
the final flattened migration JSON, including optional `durability_warning`
and cleanup `warnings`, and lets `TEACH_LOCK_STALE`/other transaction errors
propagate unchanged.

Both real and dry-run migration must execute through plan 013's
`withWorkspaceMutation`, so the version read is serialized against concurrent
results/migrations. Inside the callback:

1. call `migrateGraph`;
2. for dry run, return `write: false` even when `changed` is true, but include
   `graph: migrated.graph` so plan 013 still validates/round-trips the proposed
   candidate without creating a temp or changing bytes;
3. for a real changed migration, return `write: true` with the migrated graph;
4. for an already-current graph, return `write: false` so bytes, inode, and
   mtime are not churned;
5. return only migration facts as the mutator `value`; do not precompute
   `wrote` or commit metadata inside the callback.

After `withWorkspaceMutation` completes, build stable CLI JSON from its outer
envelope:

   ```json
   {
     "ok": true,
     "dry_run": false,
     "from_version": 0,
     "to_version": 1,
     "steps": ["0->1"],
     "changed": true,
     "wrote": true,
     "commit_state": "durable"
   }
   ```

   Preserve plan 013's reserved outer commit metadata when flattening the CLI
   result. Dry-run and already-current outcomes use
   `commit_state: "not_written"` with `wrote: false`. A successful changed
   replacement normally uses `wrote: true`, `commit_state: "durable"`. If the
   post-rename directory flush/close fails, the command still exits success
   with `wrote: true`,
   `commit_state: "visible_durability_uncertain"`, and
   `durability_warning`; the v1 bytes are already visible and must be inspected
   or durability-reverified, not blindly migrated again. Here `wrote` means a
   visible replacement occurred, not that durability is certain. Derive it as
   `commit_state !== "not_written"`; requested write intent is not proof of a
   completed replacement.

Do not auto-run migration from `result`. Do not add a `--yes` prompt: this is a
single-workspace, deterministic envelope-only migration, and `--dry-run` is the
preview path.

**Verify**: dry run preserves exact bytes/inode/mtime, real migration preserves
frontmatter/prose and node values while adding version 1, and a second real run
is a no-write idempotent success.

### Step 5: Update the canonical format and skill instructions

In `skills/teach/TOPIC-GRAPH-FORMAT.md`:

- add `schema_version: 1` before `nodes:` in the canonical template;
- document unversioned/explicit-zero as legacy v0;
- state that the helper never implicitly migrates during result write-back;
- document dry-run, real migration, current-version no-op, and future-version
  refusal;
- document `commit_state`/`wrote`, including that a visible-durability-
  uncertain migration already changed the visible version and requires
  inspection rather than blind replay;
- retain all plan 012 raw field/type rules and plan 013 write-safety language.

In `skills/teach/SKILL.md`:

- add the `migrate` command beside the helper commands;
- instruct the agent to run `validate`, and when
  `migration_required: true`, show/optionally run `migrate --dry-run` before
  asking to apply results;
- never tell the agent to hand-edit `schema_version` or silently recreate an
  old graph from the new template.

Do not add routing triggers or mention ledger/version 2.

**Verify**: conformance tests pass; `rg -n "schema_version: 1|migrate.*dry-run|migration_required" skills/teach/{TOPIC-GRAPH-FORMAT.md,SKILL.md}` finds all three contracts.

### Step 6: Add migration and mixed-version regressions

Extend `test/teach-graph.test.ts` with:

- parser cases for absent v0, explicit v0, v1, duplicate key, wrong types,
  `1.0`, `-0`, `+0`, leading-zero, unsafe integers, placement after `nodes`,
  and future v2 refusal;
- direct raw-validator/serializer refusal of missing, unsafe, negative, and
  future runtime versions;
- serialization of v1 with the version line first;
- pure 0-to-1 migration, input non-mutation, exact node preservation,
  deterministic output, current no-op, downgrade refusal, and synthetic
  missing-step failure using an injected test registry if needed;
- v0 `validate`/`frontier` diagnostics and v0 `result` refusal with exact
  no-write assertion;
- dry run with bytes/inode/mtime unchanged;
- real migration preserving surrounding Markdown and graph nodes, then
  second-run no-op with no inode/mtime churn;
- exact commit metadata for dry-run/no-op/durable replacement, plus an injected
  post-rename fsync failure that leaves visible v1 bytes, returns exit success
  with `visible_durability_uncertain`, and never recommends blind retry;
- the exported `migrateWorkspace` fault seam propagates optional cleanup
  `warnings`, and its CLI caller exposes no fault-injection flag;
- a plan-013 `TEACH_LOCK_STALE` error is surfaced unchanged; migrate neither
  catches it as a no-op nor removes the stale lock;
- plan 013's injected pre-rename failure during migration: legacy file remains
  byte-identical and a retry succeeds;
- result succeeds after migration and retains plan 011 `transitions` plus plan
  012 `mutation_scope`;
- corrected plan 011 scan over one v0 and one v1 workspace: both are reported,
  only v0 is migration-required, total is one; a future-version workspace is
  isolated in `errors[]` without hiding the other two.

Do not use production timestamps as assertions. Capture stat values before the
no-op and compare them after, or inject a clock where the implementation already
provides one.

**Verify**: full teach tests exit 0; rerun the migration describe block alone
to prove it is hermetic.

## Test plan

- All new tests live in `test/teach-graph.test.ts` and reuse plan 013's
  transaction/scratch helpers.
- Pure tests establish registry semantics; CLI tests establish no implicit
  write, atomic migration, and operator diagnostics.
- The load-bearing sequence is: legacy result refused with no write -> dry run
  no write -> migrate atomically -> result succeeds -> repeated migrate no
  write.
- Keep corrected plan 011 scan/transition tests and all plan 012-013 safety
  tests green.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0 with 0 failures
- [ ] `bun run typecheck` exits 0
- [ ] Skill conformance command exits 0
- [ ] Canonical template starts its YAML with `schema_version: 1`
- [ ] Version parsing is raw-token canonical/safe-integer exact; direct raw validation/serialization cannot emit missing or future versions
- [ ] Unversioned graphs parse as v0 and are readable but not mutable
- [ ] v0 result refusal leaves exact bytes/inode unchanged and names the migrate command
- [ ] `migrate --dry-run` writes nothing; real migrate uses plan 013's lock/atomic path
- [ ] Migration JSON preserves plan 013 commit metadata; `wrote` denotes visibility, and post-rename uncertainty is a successful non-retryable visible write
- [ ] Exported `migrateWorkspace` owns CLI orchestration and exposes only internal direct-test transaction fault options
- [ ] Migrate surfaces `TEACH_LOCK_STALE` unchanged and never removes an existing lock
- [ ] 0-to-1 preserves every node value and surrounding Markdown
- [ ] Repeated migration is a no-write idempotent success
- [ ] Future versions fail closed without a write or downgrade suggestion
- [ ] Mixed-version scan reports valid v0/v1 workspaces independently
- [ ] `git diff --name-only` lists only the four in-scope files
- [ ] `plans/README.md` remains untouched

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 013's confined transaction wrapper is absent or any migration would
  need a second lock/write implementation.
- Plan 012's raw validator cannot be extended without weakening exact node
  field/type checks.
- A real legacy fixture contains an undocumented top-level key or requires a
  mastery-data transformation for version 0-to-1. Report the fixture; do not
  discard or guess at its meaning.
- Corrected plan 011's scan cannot isolate a future/malformed workspace without
  suppressing valid workspaces.
- Any mutating command other than `migrate` must accept version 0 to keep tests
  passing. Fix fixtures/migrate them; do not add implicit migration.
- A future version can reach serialization or plan 013's rename path.
- The change appears to require `src/`, database migrations, routing edits, or
  a general schema package.
- A verification command fails twice after one focused correction.

## Maintenance notes

- Never reuse or renumber a released graph version. Add one pure adjacent
  migration per version and keep old steps so a long-dormant workspace can walk
  the full chain.
- Sequential does not mean every future step may be collapsed into one
  in-memory write. If a later migration needs exact bytes from a persisted
  intermediate version or has a write-ahead side effect, mark a durable
  migration barrier and commit that intermediate version first. Plan 015's
  v1-to-v2 legacy baseline is the first such barrier.
- Every future graph mutation must assert current schema after the locked read.
  Read-only diagnostics may remain backward-compatible when their interpretation
  is unambiguous.
- Plan 015 intentionally owns version 1-to-2. That migration must create a
  legacy-baseline ledger genesis record rather than pretending historical
  assessment attempts can be reconstructed.
- Keep migration writes inside plan 013's transaction and revalidate the
  serialized candidate after every step.
- Explicit migration is a safety/product choice, not temporary friction. Do
  not add auto-upgrade later without a separate operator decision and recovery
  design.
- STATUS remains a human-facing document in this plan; deriving it from graph
  version/ledger state is explicitly deferred.
