# Plan 013: Serialize and atomically confine every teach workspace mutation

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. Do not update `plans/README.md`; the reviewer
> maintains the plan index.
>
> **Drift check (run first)**:
> `git diff --stat bb1c802f..HEAD -- skills/teach/scripts/teach-graph.mjs skills/teach/TOPIC-GRAPH-FORMAT.md test/teach-graph.test.ts`
> Drift from corrected plan 011 and plan 012 is required: `transitions`,
> `scan`, exact-one-fence/raw-schema checks, topology validation, and
> `mutation_scope` should be present. If another change introduced a write
> path or changed `loadGraph`, `saveGraph`, or the result command's
> read-modify-write sequence, STOP and report before proceeding.

## Status

- **Status**: DONE — original commit `b137d375`; effective replay `1d8e1aaa` on `codex/teach-improvements-ship` after rollback `a4d83a00`
- **Priority**: P0
- **Effort**: XL
- **Risk**: HIGH
- **Depends on**: `plans/012-fail-closed-teach-state-boundary.md`
- **Category**: security
- **Planned at**: commit `bb1c802f`, 2026-07-09

## Why this matters

The teach helper rewrites the learner's canonical graph with one unguarded
`writeFileSync`. A crash or disk error can truncate the graph, and two result
processes can both read the same old state and overwrite one another's updates.
The helper also follows a symlinked `TOPIC-GRAPH.md`, so a workspace path can
redirect a graph mutation outside the selected workspace.

Confinement, locking, and atomic replacement are one transaction boundary and
must land together. A confined but racy writer still loses learning evidence;
an atomic but unconfined writer still follows an attacker- or accident-planted
redirect. This plan gives future graph migrations and the assessment ledger one
reusable, teach-local mutation primitive without changing anything under
`src/`.

## Current state

All line references are from `bb1c802f`; plans 011-012 are expected to add
validation/read-only behavior around these excerpts, not write safety.

- The script imports direct path-based filesystem operations
  (`skills/teach/scripts/teach-graph.mjs:5-6`):

  ```js
  import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
  import { basename, join, resolve } from 'node:path';
  ```

- `graphPath` and `loadGraph` join and read the caller-supplied workspace
  without canonicalization or `lstat` (`skills/teach/scripts/teach-graph.mjs:
  229-239`). `existsSync` and `readFileSync(path)` follow symlinks:

  ```js
  function graphPath(workspace) {
    return join(workspace, 'TOPIC-GRAPH.md');
  }

  export function loadGraph(workspace) {
    const path = graphPath(workspace);
    if (!existsSync(path)) throw new Error(`missing ${path}`);
    const markdown = readFileSync(path, 'utf8');
    // ...
  }
  ```

- `saveGraph` writes the final path in place
  (`skills/teach/scripts/teach-graph.mjs:274-279`):

  ```js
  export function saveGraph(loaded) {
    const yaml = serializeGraph(loaded.graph);
    const fenced = `\`\`\`yaml\n${yaml}\`\`\``;
    const next = loaded.markdown.slice(0, loaded.block.start) + fenced + loaded.markdown.slice(loaded.block.end);
    writeFileSync(loaded.path, next);
  }
  ```

  A partial write can destroy the old bytes. There is no candidate reparse,
  flush, temporary file, atomic rename, original-content check, or directory
  durability step.

- The result handler performs an unlocked read-modify-write
  (`skills/teach/scripts/teach-graph.mjs:631-636`):

  ```js
  const parsed = parseResult(line);
  const applied = applyResult(loaded.graph, parsed);
  saveGraph(loaded);
  console.log(JSON.stringify({ ok: true, ...applied, frontier: computeFrontier(...) }, null, 2));
  ```

  Two processes can load the same counters, each increment once, and the last
  writer wins with only one increment.

- `test/teach-graph.test.ts` has one save/reload integration test and CLI
  result tests. It does not cover partial-write failure, lock contention,
  concurrent processes, target replacement, or any symlink.

- Repository patterns to copy conceptually, not import or edit:
  - `src/core/schema-pack/mutate.ts:261-283` writes a same-directory temporary
    file, flushes it, and renames it atomically.
  - `src/core/schema-pack/pack-lock.ts:1-29,136-238` uses atomic
    `openSync(path, 'wx')`, explicit stale-lock handling, and never uses an
    `existsSync`/write check-then-create sequence.
  - `src/core/path-confine.ts:21-47,96-120` canonicalizes both sides of a path
    boundary and fails closed on realpath/stat errors.

  The teach script intentionally remains a standalone Node-builtins-only
  `.mjs` helper. Reproduce the small applicable pattern inside the teach script;
  do not import TypeScript internals or change the exemplars.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Teach tests | `bun test test/teach-graph.test.ts > /tmp/teach_013_tests.txt 2>&1; echo "EXIT=$?"; tail -30 /tmp/teach_013_tests.txt` | `EXIT=0`, 0 fail |
| Typecheck | `bun run typecheck > /tmp/teach_013_tc.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_013_tc.txt` | `EXIT=0` |
| Conformance | `bun test test/skills-conformance.test.ts test/skill-manifest.test.ts > /tmp/teach_013_conf.txt 2>&1; echo "EXIT=$?"; tail -20 /tmp/teach_013_conf.txt` | `EXIT=0` |
| Unsafe writer search | `rg -n "writeFileSync\(loaded\.path|saveGraph\(" skills/teach test/teach-graph.test.ts` | no path-based in-place graph write; only the new guarded transaction seam and intentional test references |

## Scope

**In scope** (the only files you should modify):

- `skills/teach/scripts/teach-graph.mjs` — canonical path resolution,
  non-following file opens, per-workspace lock, transaction wrapper, candidate
  validation, and same-directory atomic replacement.
- `test/teach-graph.test.ts` — filesystem, fault-injection, symlink, stale-lock,
  and multi-process concurrency regressions.
- `skills/teach/TOPIC-GRAPH-FORMAT.md` — concise workspace safety and lock-error
  behavior documentation.

**Out of scope** (do NOT touch):

- Any file under `src/`; those files are exemplars only.
- Schema versions or `migrate` command behavior — plan 014 consumes the
  transaction primitive.
- Assessment-ledger files, replay, chronology, or provenance — plan 015.
- GBrain page/source routing, plan 011's optional timeline write, and
  `writes_pages` metadata.
- Changing graph/result validation, scheduling, mastery math, result output, or
  scan semantics established by plans 001-012.
- Supporting a symlinked `TOPIC-GRAPH.md`. The workspace argument itself may be
  a symlink and is canonicalized, but the graph file, lock, and temporary files
  must be regular non-symlinks inside that canonical workspace.
- Portable cloning of file owner, ACLs, or extended attributes. Same-directory
  atomic replacement creates a new inode; this plan preserves exact valid
  UTF-8 Markdown outside the YAML block plus POSIX permission bits only.
- A cross-platform lock service or database. This remains a local filesystem
  transaction using Node builtins.

## Git workflow

- Branch: `codex/teach-plan-013` after plan 012 lands.
- One conventional commit, e.g.
  `fix(teach): make workspace graph writes atomic and confined`.
- Do not push or open a PR unless the operator explicitly requests it.
- Do not edit `plans/README.md`.

## Required transaction contract

The executor must preserve this ordering for every graph mutation:

```text
canonicalize workspace and prove target confinement
  -> acquire exclusive workspace lock
  -> open/read current graph without following a symlink
  -> parse + validate current graph
  -> compute mutation in memory
  -> serialize, reparse, and validate candidate
  -> flush same-directory exclusive temporary file
  -> recheck target identity/content + confinement
  -> atomic rename
  -> flush workspace directory
  -> release only the lock this process owns
```

The lock must cover the initial read through the rename. Acquiring it only
around `saveGraph` does not prevent lost updates.

## Steps

### Step 1: Add a fail-closed workspace path resolver

Add exported teach-local primitives such as `canonicalWorkspaceRoot`,
`assertConfinedExistingRegularFile`, and `assertConfinedWriteTarget`, then use
them from a `resolveWorkspacePaths(workspace)` helper. Implement them with
Node's `realpathSync`, `lstatSync`, `relative`, and `isAbsolute` primitives.
The existing-file helper must support a nested workspace-relative descendant
without following its final symlink; the write-target helper must realpath the
deepest existing ancestor before reattaching a not-yet-created tail. This is
the teach-local seam plan 015 will reuse for nested artifact/ledger paths.

Policy:

1. Resolve the workspace argument to a canonical real path and require that it
   is an existing directory. This deliberately allows `~/brain` or the topic
   workspace argument itself to be a symlink/mount alias.
2. Derive `TOPIC-GRAPH.md`, `.teach-graph.lock`, and temporary paths only as
   direct children of that canonical root.
3. For an existing graph, use `lstatSync`; reject a symbolic link and anything
   that is not a regular file.
4. Realpath the graph's parent and require exact equality with the canonical
   workspace. Use separator-aware `relative` containment, never plain string
   `startsWith`.
5. Fail closed on every stat/realpath/permission error with a message naming the
   rejected path and reason.

Reject absolute candidate paths and lexical `..` before filesystem access.
Containment still must be proven after realpath; lexical filtering alone is
not a symlink defense.

Change `loadGraph` to read the graph through a file descriptor opened with
`O_RDONLY | O_NOFOLLOW` where the platform exposes `O_NOFOLLOW`. Immediately
`fstat` the descriptor with bigint stat fields, require a regular file, and
read a `Buffer` from that descriptor. Hash the exact bytes, then decode as
UTF-8 and require `Buffer.from(decoded, 'utf8')` to equal the original buffer;
invalid/non-round-tripping UTF-8 fails closed instead of silently replacing
bytes in preserved prose. Retain bigint `{ dev, ino, mode, size }` plus the
raw-byte SHA-256 in the loaded snapshot for the pre-rename comparison.

Open the canonical workspace directory once for every mutation with
`O_RDONLY | O_DIRECTORY`, retain its descriptor through commit, and snapshot
its `fstat` device/inode. Immediately before publication, `lstat` the canonical
workspace path and require it to still name that same directory inode. The
held directory descriptor is also the directory-fsync target; do not reopen a
potentially replaced path for the durability step.

If `O_NOFOLLOW` is unavailable on a supported runtime, use `lstat -> open ->
fstat` and require matching device/inode, but do not silently fall back to a
path-only read.

**Verify**: direct and CLI tests reject a symlinked graph without reading or
changing its outside target; a symlinked workspace root containing a regular
graph succeeds and reports/updates the canonical target.

### Step 2: Implement an ownership-safe per-workspace lock

Add module-local lock helpers modeled on `pack-lock.ts`, retaining the
Node-builtins-only constraint.

- Lock path: `<canonical-workspace>/.teach-graph.lock`.
- Acquire with one atomic exclusive no-follow create
  (`O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW`, equivalent to `'wx'` plus the
  platform no-follow flag) and mode `0o600`. There must be no
  `existsSync -> writeFileSync` acquire sequence.
- Keep the returned file descriptor open for the lifetime of the transaction.
- Write and flush a JSON record containing at least:
  `pid`, `hostname`, random `owner_token`, `acquired_at_ms`, `refreshed_at_ms`,
  `ttl_ms`, and canonical workspace path.
- Allocate one fixed byte length for the record at acquisition. Refresh by
  writing a padded complete record at offset zero through the held descriptor,
  using a write-all loop and `fsync`, without truncate/variable-length tail
  hazards. Readers trim the padding before JSON parse. A refresh write is not
  assumed atomic, so contenders still use the stable-reread rule below.
- The exclusive create necessarily makes the inode visible before its initial
  record can be completely written. A contender that observes an empty,
  truncated, or temporarily malformed **regular** lock during acquisition or
  refresh may retry reading that same bigint device/inode. Classify it as a
  corrupt lock only after stable invalid rereads through the bounded deadline;
  if its identity changes, restart observation of the new object without ever
  treating the change as unlink authority. Never classify a transient as
  permission to unlink it.
- Default wait behavior: retry fresh/live contention with a small bounded
  backoff for at most two seconds, then throw a stable `TEACH_LOCK_BUSY` error
  naming holder PID/host, age, and lock path. Use a monotonic deadline plus an
  injected synchronous sleep/monotonic-clock seam for tests; wall clock is
  only for record timestamps and diagnostic age. Do not let a fake wall clock
  make acquisition wait forever. A valid same-host record whose PID is
  demonstrably dead returns `TEACH_LOCK_STALE` immediately, without spending
  the busy wait or changing the inode.
- Refresh `refreshed_at_ms` through the held descriptor at explicit transaction
  checkpoints (after load, after the mutator, and before rename). A best-effort
  timer may supplement those checkpoints, but synchronous filesystem work can
  block the event loop, so correctness must not depend on the timer firing. Any
  timer must be `unref()`'d and cleared in `finally`.
- Never automatically steal or unlink an existing lock, including a same-host
  lock whose PID appears dead. Node exposes no inode-conditional unlink: two
  recoverers can both verify an old inode, then one can unlink the replacement
  created by the other. Avoid that uncloseable race by making recovery an
  explicit operator action outside the helper. A demonstrably dead same-host
  PID may change the error to `TEACH_LOCK_STALE`, but the helper must leave the
  lock bytes/inode untouched and print the exact path plus inspection/removal
  guidance. Live same-host and all different-host locks remain
  `TEACH_LOCK_BUSY`, regardless of TTL. `ttl_ms` is diagnostic only, never
  steal authority.
- A malformed, unreadable, symlinked, or non-regular lock is not automatically
  deleted. Fail closed with an operator-action message instead of unlinking an
  object whose ownership cannot be proved.
- Release in `finally` only if the path still has the same device/inode and
  `owner_token` as the held lock. Never unlink a replacement lock created by a
  different process or controlled fault injection.

Add `assertWorkspaceLockOwned(lockHandle)` and call it after the mutator,
immediately before and after the test-only `beforeRename` callback, and
immediately before graph rename. It must compare the held descriptor plus the
current path's device/inode/token. Losing ownership aborts, removes only the
owned graph temp, and never renames the graph. Node path APIs cannot make
check-then-unlink safe against a hostile
workspace owner, so do not claim the lock is an authorization boundary: the
no-steal policy makes release safe among cooperating teach processes, while
the final graph identity/hash check remains defense against outside editors.

Export the high-level transaction helper for plans 014-015, not the unsafe
unlink primitive. Lock timing/clock/PID-liveness hooks may be dependency-
injected for tests; production defaults must use the real clock and liveness
probe.

**Verify**: unit tests cover clean acquire/release, fresh contention, same-host
dead-PID stale refusal without unlink, different-host refusal even past TTL,
same-host live-PID refusal even past TTL, corrupt lock refusal, lock symlink
refusal, ownership loss before callback/rename, and owner-token/device-inode-safe
release. Two simultaneous stale-lock observers must both leave the original
inode untouched.

### Step 3: Replace direct save with one transaction wrapper

Add an exported synchronous helper with a shape equivalent to:

```js
withWorkspaceMutation(workspace, mutator, options = {})
```

It must:

1. resolve/canonicalize the workspace;
2. acquire the lock before reading the graph;
3. load the graph and retain its exact byte/stat snapshot;
4. call `mutator(loaded)` once;
5. validate the resulting graph using plan 012's raw and semantic gates;
6. commit through step 4's atomic writer only when the mutator requests a
   write; and
7. release in `finally`, returning the mutator's response only after commit.

The mutator must return `{ value, write: false }` or
`{ value, write: true, graph }`. A write candidate is explicit and may be a
clone; do not require the mutator to alter `loaded.graph` in place, and do not
infer "changed" by object identity. This is the seam plan 015 uses to compute
a candidate without mutating the loaded snapshot. Plan 014's idempotent
migration returns `write: false` to avoid a needless rename.

The wrapper returns the reserved outer shape
`{ value, commit_state, durability_warning?, warnings? }`, where `commit_state` is
`'not_written' | 'durable' | 'visible_durability_uncertain'`. It never flattens
the mutator value itself. A CLI may flatten an object `value`, but must write
the reserved commit fields last so caller data cannot obscure them. A
post-rename failure can no longer be reported as an ordinary failed mutation:
the visible graph has already changed and retrying a non-idempotent result may
double-apply it. The result CLI includes this metadata in its JSON envelope.

Refactor the result CLI so result-line syntax may be parsed before the lock,
but graph-dependent topology validation, `applyResult`, frontier calculation,
and the write all occur inside `withWorkspaceMutation`. Preserve the exact
result JSON fields from plans 011-012.

Remove the exported, directly callable `saveGraph` write seam, or make it
module-private and callable only from the transaction wrapper. Before doing
so, run `rg -n "\bsaveGraph\b" . --glob '!plans/**'`; at the planned base its
only callers are the teach script/tests. If another production caller exists,
that is a STOP condition rather than permission to leave an unlocked writer.

Plan 011's `scan`, plus `validate`, `frontier`, and `status`, remain read-only
and need no lock. They must use the new confined `loadGraph`; an atomic rename
means a reader sees either the old complete file or the new complete file.

**Verify**: all existing result/save-reload/transition tests pass through the
new wrapper, and the unsafe writer search no longer finds a path-based in-place
graph write.

### Step 4: Build and validate a same-directory atomic replacement

Inside the transaction wrapper, construct the complete next Markdown exactly
as `saveGraph` does today, preserving frontmatter/prose and replacing only the
single fenced block. Before opening a temporary file:

- run `extractYaml`, `parseGraphYaml`, and `validateGraph` against the complete
  candidate;
- reject if the candidate cannot round-trip to the same normalized graph;
- retain the original file mode.

Write protocol:

1. Generate a high-entropy name such as
   `.TOPIC-GRAPH.md.tmp.<pid>.<random-token>` in the canonical workspace.
   Route token generation through plan 013's injected transaction options so
   tests can force a deterministic collision; production must always use a
   cryptographically strong random token.
2. Before creating the temp, preflight directory durability on the already-held
   canonical workspace descriptor and require one directory fsync to succeed.
   Route it through a narrow injectable
   `fsyncDirectory(dirFd, 'preflight' | 'post_rename')` option whose production
   default calls `fsyncSync`. An unsupported filesystem or preflight failure is
   a pre-commit error, not something discovered only after rename.
3. Create the temp with `O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW` and the
   original graph's permission bits. Never open a predictable pre-existing
   temp file. Retain the returned descriptor through publication and record
   its `fstat` device/inode; the random name alone is not proof of ownership.
4. Write the complete candidate through the descriptor, `fchmod` to the
   preserved mode when needed, and require `fsyncSync(fd)` to succeed. Do not
   close the descriptor before rename. On failure, close it and unlink the temp
   only after `lstat(temp)` still matches the held descriptor's device/inode.
5. Immediately before rename, recheck the canonical workspace path against the
   held directory descriptor's device/inode. Recheck graph `lstat`; reopen
   without following links and compare device, inode, permission bits, and
   SHA-256 against the snapshot loaded under the lock. If any differ, throw
   `TEACH_GRAPH_CHANGED` and remove the temp rather than overwriting an
   out-of-band edit or concurrent chmod.
6. Re-run `assertWorkspaceLockOwned`, then invoke the test-only `beforeRename`
   hook, if supplied. Recheck workspace identity, original graph
   identity/hash/mode, and lock ownership again after the hook. Ownership loss
   is `TEACH_LOCK_LOST`, not permission to
   reacquire inside the same mutation. Immediately before `renameSync`, require
   `lstat(temp)` to match the still-open
   temp descriptor's device/inode. Then rename the temp path over
   `TOPIC-GRAPH.md` in the same directory. This is the sole point at which the
   visible graph changes. Keep the descriptor open until rename returns, then
   close it. Node has no fd-relative conditional rename, so document the
   residual same-user hostile-directory race between final inode check and
   path-based rename; high-entropy names + same-user workspace ownership are
   the boundary, not a claim of protection from a malicious workspace owner.
8. Reuse the already-open directory descriptor and invoke
   `fsyncDirectory(dirFd, 'post_rename')` after rename. Attempt this directory
   flush even if closing the renamed temp descriptor reports an error. Success
   yields `commit_state: 'durable'`. If this **post-rename** fsync fails, do not
   throw an ordinary mutation error: return
   `commit_state: 'visible_durability_uncertain'` with a loud
   `durability_warning`, because the new graph is visible and must not be
   blindly retried. Close failures after rename follow the same committed
   warning path. A test-injected post-rename fsync failure must update the graph
   exactly once and return warning metadata.
   A failure to release the still-owned lock after rename is a cleanup warning:
   retain the lock for operator inspection, append its diagnostic to
   `warnings`, and never turn the visible graph into an ordinary retryable
   failure. If file and post-rename directory flushes succeeded, the graph
   remains `commit_state: 'durable'`; lock cleanup does not downgrade graph
   durability. If an earlier post-rename problem already made durability
   uncertain, preserve that state and append the cleanup warning. Before
   rename, a lock-release failure may remain a normal error because no graph
   bytes changed.
9. In every pre-rename error path, close descriptors and unlink only a temp
   whose current `lstat` still matches the descriptor/inode created by this
   process. Never unlink a replaced path.

Allow narrow dependency-injected `beforeRename`, phase-aware
`fsyncDirectory(fd, phase)`, `closeFile(fd, phase)`, and
`unlinkOwnedLock(path)` test seams on the high-level transaction options. The
unlink seam is invoked only after normal device/inode/token ownership proof;
it is not an alternate release policy. These seams exist only to prove fault
behavior; do not add CLI flags or environment-variable fault switches. Plan
015 may extend the mutator envelope with one production effect hook; that
later plan must preserve the same before/after ownership checkpoints and
define its own pending-side-effect outcome. Plan 013 does not expose that hook
or auxiliary-publication state yet.

**Verify**: a forced `beforeRename` exception leaves original bytes/mode
unchanged, creates no temp residue, releases the lock, and allows the next
normal mutation to succeed.

### Step 5: Add symlink and replacement-race tests

In `test/teach-graph.test.ts`, add a `describe('teach workspace write safety')`
using scratch directories outside the repo.

Required cases:

- regular workspace mutation succeeds, preserves Markdown outside the YAML
  block, preserves file mode, and leaves no lock/temp file;
- invalid/non-round-tripping UTF-8 graph bytes fail closed without rewriting
  preserved prose;
- a symlinked workspace argument pointing to a real workspace succeeds;
- a `TOPIC-GRAPH.md` symlink to an outside sentinel file is rejected for both
  read and result commands; sentinel bytes are unchanged;
- a `.teach-graph.lock` symlink to an outside sentinel is rejected and neither
  object is removed or modified;
- an injected deterministic temp-name collision/symlink causes exclusive
  create to fail; outside target and graph are unchanged;
- the `beforeRename` fault leaves exact original bytes, cleans temp/lock, and a
  subsequent result succeeds;
- the hook replaces or edits the current graph immediately before the final
  comparison; the transaction returns `TEACH_GRAPH_CHANGED` and preserves the
  out-of-band bytes rather than overwriting them;
- a concurrent graph chmod or canonical-workspace path replacement is caught
  by the mode/directory-inode checks and not overwritten;
- candidate validation failure occurs before temp creation.

Use `lstatSync` assertions; a normal `existsSync` assertion cannot tell a
regular file from a symlink.

**Verify**: teach tests exit 0 and no scratch sentinel outside a workspace is
changed.

### Step 6: Add deterministic multi-process lock tests

Do not rely on a probabilistic "spawn two fast result commands" race. Spawn a
child process that imports `withWorkspaceMutation`, acquires the lock, and
holds it for a controlled short interval inside the callback (a synchronous
`Atomics.wait` is acceptable in the test child). The child must emit a `READY`
handshake only after the lock record is fully written/fsynced and the mutator
callback has been entered. Start a contender or send the crash signal only
after that handshake; mere `lstat` existence is racy because `O_EXCL` exposes
the inode before its initial JSON bytes are complete.

Cover:

1. **Bounded serialization**: holder releases within the two-second wait;
   second result then loads the post-first state and succeeds. With two valid
   distinct results, final counters/evidence contain both updates — no lost
   update.
2. **Busy result**: holder exceeds an injected short wait timeout; contender
   exits nonzero with `TEACH_LOCK_BUSY`, does not change the graph, and holder
   eventually commits.
3. **Crash/stale refusal**: kill a holder after its lock record is flushed but
   before graph write; the next process reports `TEACH_LOCK_STALE`, leaves the
   lock inode/bytes and graph untouched, and provides operator-removal guidance.
   The test may then explicitly remove that known scratch lock and prove a new
   mutation succeeds. Production code performs no automatic recovery unlink.
4. **Replacement-safe cleanup**: replace the held lock path in a controlled
   test; the old holder's `finally` must not unlink the replacement and must
   not rename the graph after ownership loss.
5. **Live past TTL**: hold a same-host transaction longer than TTL while its
   synchronous callback blocks timers; a contender must remain busy and the
   original holder alone may rename. A foreign-host record is likewise never
   auto-stolen solely because it is old.

After ordinary success/busy cases, assert no lock/temp remains once the live
holder exits. In the stale-holder and replacement-safe-cleanup cases, assert
the expected stale/replacement lock remains byte- and inode-identical until
the test explicitly removes its own scratch artifact; graph temps must never
remain. Use bounded test timeouts and capture child stdout/stderr so a failure
identifies the holder/contender.

Add a deterministic post-rename directory-fsync failure test. It is the one
exception to the "error means no write" rule: assert the graph changed once,
the response is `visible_durability_uncertain`, and replay is not suggested.
Inject a post-rename temp-close failure and an owned-lock release failure as
separate cases: each must still attempt the directory flush, return committed
warning metadata, and never report the visible graph as an ordinary failure.
The lock-release-only case remains `commit_state: durable` with `warnings`;
the temp-close case may be `visible_durability_uncertain`.

**Verify**: repeat only the new concurrency describe block at least five times
using Bun's test-name filter; every repetition is green with exact final
counters. Then run the full teach test file once.

### Step 7: Document the filesystem contract

Add a short "Workspace write safety" subsection to
`skills/teach/TOPIC-GRAPH-FORMAT.md`:

- the workspace argument may resolve through a symlink, but
  `TOPIC-GRAPH.md` itself must be a regular non-symlink inside the canonical
  workspace;
- mutations are serialized by `.teach-graph.lock` and committed by atomic
  replacement;
- a lock-busy or changed-since-read error means no result was applied and the
  operator should retry after inspecting the named workspace/holder;
- a stale-lock error requires explicit operator inspection/removal; the helper
  never steals even a dead-PID lock automatically;
- a `visible_durability_uncertain` result means the replacement is already
  visible and must not be replayed automatically;
- users must not delete a fresh lock owned by a live process.
- atomic replacement preserves Markdown bytes outside the YAML block and mode
  bits, but not inode identity, ownership, ACLs, or extended attributes; a
  workspace that relies on those metadata must not use this writer without a
  separate design.

Do not document internal temp naming or suggest bypassing confinement.

**Verify**: conformance tests pass and the documented error behavior matches
the CLI tests.

## Test plan

- Keep all tests in `test/teach-graph.test.ts`, reusing its scratch-workspace
  and CLI helpers.
- Unit-test lock staleness/ownership with injected clock, PID-liveness, random
  token, and wait policy; integration-test actual `O_EXCL` and rename behavior.
- Use real child processes for the lost-update invariant. In-process async
  promises are insufficient because the implementation is synchronous and one
  event loop cannot expose the inter-process race.
- The load-bearing assertions are exact old-file survival before rename,
  outside-sentinel survival for every symlink case, and final state containing
  both concurrent updates.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `bun test test/teach-graph.test.ts` exits 0 with 0 failures
- [ ] The new concurrency block passes five consecutive filtered runs
- [ ] `bun run typecheck` exits 0
- [ ] Conformance tests exit 0
- [ ] Result mutation acquires the workspace lock before `loadGraph`
- [ ] No existing lock is automatically stolen or unlinked; dead-PID stale locks fail with operator guidance
- [ ] A live same-host or foreign-host holder cannot be stolen on TTL; ownership is rechecked before callback and rename
- [ ] No exported or production-callable unlocked `saveGraph` path remains
- [ ] Temp creation uses same-directory `O_EXCL`; the open temp inode is reverified before rename/cleanup; file flush precedes rename
- [ ] Raw graph hashing uses fd-read bytes, invalid UTF-8 is refused, and inode comparisons use bigint stat fields
- [ ] Directory fsync is preflighted before commit; post-rename fsync failure returns committed durability-uncertain metadata, never a retryable failure
- [ ] Post-rename temp-close or lock-release failure still attempts directory fsync and returns committed warning metadata; lock cleanup alone does not downgrade a durable graph
- [ ] A forced pre-rename failure preserves exact graph bytes/mode and leaves no temp/lock
- [ ] Two serialized processes preserve both updates; a timed-out contender performs no write
- [ ] Graph, lock, and temp symlink tests preserve their outside sentinels
- [ ] Out-of-band graph replacement is detected before rename and not overwritten
- [ ] `git diff --name-only` lists only the three in-scope files
- [ ] `plans/README.md` remains untouched

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 012 is not present and green, or corrected plan 011's transition/scan
  behavior regresses under the transaction wrapper.
- `rg` finds a production caller of exported `saveGraph` outside the teach
  helper. Report the caller and required API instead of leaving it unsafe.
- The supported Bun/Node/filesystem target cannot provide same-directory atomic
  rename, exclusive create, non-following open (or an inode-checked equivalent),
  file flush, and directory flush.
- A real supported workspace intentionally uses a symlink for
  `TOPIC-GRAPH.md` itself. That conflicts with this plan's security boundary and
  requires an operator decision.
- A real teach graph relies on non-default owner, ACL, or extended-attribute
  metadata. Node builtins do not portably clone those onto the replacement;
  stop instead of silently stripping a security or backup policy.
- Concurrency tests are nondeterministic. Add synchronization; do not weaken
  final counter/evidence assertions or replace them with "one process failed."
- Any implementation automatically unlinks an existing stale/dead lock. Node
  has no safe inode-conditional unlink for the recovery race; stop rather than
  reintroduce verify-then-unlink.
- Correctness appears to require a lock outside the workspace, a daemon, a
  database, a `src/` edit, or a new dependency.
- Any validation or mastery-math behavior must change to make the transaction
  work.
- A verification command fails twice after one focused correction.

## Maintenance notes

- Plans 014 and 015 must call `withWorkspaceMutation`; they must never recreate
  lock or atomic-write logic beside it.
- The lock serializes cooperating teach processes. The final inode/digest check
  is the defense against editors and older helpers that do not honor it.
- Keep temp files in the destination directory. Cross-directory rename can
  degrade to copy semantics and destroys the atomicity guarantee.
- Preserve the original graph mode; never inherit a permissive process umask
  into the replacement.
- A lock record is coordination metadata, not authorization. Confinement must
  be rechecked independently before every rename.
- Stale-lock availability is deliberately traded for correctness. A future
  automatic recovery design requires an OS-backed conditional delete/advisory
  lock or another serialized coordinator; do not revive path-based
  verify-then-unlink.
- If future operations become genuinely long-lived, keep checkpoint refresh
  for diagnostics but preserve no-steal and owner-token-safe publication tests.
