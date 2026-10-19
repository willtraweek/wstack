# Local state helper

Use Node or Bun; no packages to install. After resolving the invoking skill's
real source root, substitute the absolute path below. All commands print JSON
on success, an error on stderr with a nonzero exit on failure. Importing the
`.mjs` module performs no state writes. `WSTACK_HOME` overrides `~/.wstack`;
experiments must set it to a temporary directory. Setup need not have run.

```bash
node "<skillpack-root>/skills/conventions/scripts/wstack-state.mjs" start \
  --workspace "/path/to/repo" --skill show-me-your-work \
  --task "Repair the failing import" --task-id "issue-42" \
  --host "t3-code" --thread-id "<host-thread-id>"
```

Save `run.id` (the full date-UUID) and `directory` from the response. Use them
explicitly for later writes. The directory contains `run.json`, `handoff.md`,
`decisions.tsv`, and `artifacts/`. It is local evidence, not a Git repository.
No top-level setup files or updater state are created by this helper.

For the following examples, `<helper>` means that resolved `.mjs` file and
`<run>` is the saved full run ID. Supply `--workspace` on each invocation when
the working directory differs from the project. Quote literal arguments safely;
`--json @/absolute/path.json` avoids shell escaping for structured input.

```bash
node "<helper>" snapshot --workspace "/path/to/repo"
node "<helper>" project --workspace "/path/to/repo"
node "<helper>" resolve --workspace "/path/to/repo" --run "<run>"
node "<helper>" log --run "<run>" --phase repair \
  --decision "Preserved the existing import signature" --why "Callers depend on it" \
  --evidence "commit abc123; test/import.test.ts:28" --result "Regression passes"
node "<helper>" log --run "<run>" --supersedes 1 --phase correction \
  --decision "The earlier check covered one caller" --why "Integration check was still missing" \
  --evidence "artifacts/import-check.txt" --result "Integration check pending"
node "<helper>" update --run "<run>" --namespace ship \
  --json '{"phase":"verification","pr":"https://example.com/repo/pull/42"}'
node "<helper>" update --run "<run>" --status completed
node "<helper>" handoff --run "<run>" --json @/absolute/path/to/snapshot.json
node "<helper>" read --run "<run>" --tail 12
```

`snapshot.json` contains:

```json
{
  "decisions": ["Preserved the import signature"],
  "state": "Repair committed; required checks pass at abc123.",
  "next_action": "Review the prepared change.",
  "evidence": ["commit abc123", "artifacts/import-check.txt"],
  "blockers": []
}
```

`state` and `next_action` are required strings; `task` can override the displayed
task, and the lists are optional. Write the handoff **after** updating state.
`read` returns the snapshot, recent rows with stable 1-based data-row numbers,
`handoff_current`, `trail_complete`, and any interrupted snapshot temp files.
An old handoff is explicitly stale after `run.json` changes or new trail rows. A temp file is
incomplete evidence, never authority. Inspect it if useful; the previous or new
published snapshot remains valid. Preserve a partial trail as evidence before
manual recovery; the helper refuses to append behind an unterminated row.

`snapshot --workspace <repo>` returns the same workspace observation used in
`run.json` without creating a project/run/state root. Use its literal `head` and
`working_diff.sha256` for receipt `revision`/`diff` and cold-host comparison.
Take snapshots while the workspace is stable. This is a working-state identity,
not a base-to-head patch ID; staging or committing may change it.

`update` serializes read/modify/write, refreshes the Git snapshot and atomically
renames `run.json`. Status is one of `active`, `paused`, `blocked`, `completed`,
`failed`. `--namespace ship --json '{...}'` shallow-merges fields into
`run.state.ship`; nested values are replaced. Other namespaces and unknown
top-level fields survive. This is resume data, not authority to skip checks.
The starting skill's source path, pack HEAD, skill-content hash, helper hash and
dirty flag are captured. Workspace evidence records branch, HEAD and a SHA-256
of status, staged/working binary diffs and untracked paths/content/modes; ignored
files in the parent repository are excluded. An embedded untracked repository
contributes its working files, excluding `.git`. A snapshot is an observation, not an atomic Git transaction:
checkpoint while the workspace is stable and revalidate before evidence reuse.

## Identity and recovery

Project IDs hash a normalized origin URL, falling back to sorted HEAD root
commits when origin is absent, then the real Git common directory for an unborn
repository. SSH/HTTPS forms share an ID; userinfo/query/fragment are discarded.
GitHub path case is normalized. Local origins use their real absolute path;
relative origins are anchored to the primary worktree, so linked worktrees agree.
Each project's `project.json` records the strategy and workspaces seen. Lookup
by the stable ID suffix preserves its folder when a clone/worktree has another
name. Changing origin, relocating a local remote, or changing shallow history
without an origin can change identity; no silent migration guesses are made.
Non-Git workspaces are rejected. Fallback root identity can group repositories
sharing a history when no remote distinguishes them.

An explicit `--run` always wins within the identified project. Otherwise
`resolve` requires exactly one matching task/workspace or host/thread/workspace
association. `start` reuses only a unique conversation association for that
task and workspace. Pass a stable task ID for independent tasks; with no ID,
the supplied task text distinguishes tasks. A workspace alone never selects a
run. Multiple matches fail with an explicit-ID instruction; no timestamp sort
or mutable current-run pointer exists.

Explicit `--host` and `--thread-id` take precedence. If absent, the helper reads
only present `T3_THREAD_ID`/`T3_SESSION_ID`, `CODEX_THREAD_ID`/`CODEX_SESSION_ID`,
or `CLAUDE_CODE_SESSION_ID`, in that order. These are optional host adapters, not a
claim that every host exposes them. In a T3 session that exposes only Codex IDs,
the recorded host is `codex`; supply actual T3 IDs explicitly when available.
No environment dump or transcript discovery occurs. Without a verified thread,
`start` creates a new run rather than inferring a conversation from the workspace.

A new thread with the same task ID and workspace starts a successor linked to
the sole related run. Use `start --predecessor "<run>" --task "..."` for an
explicit pickup, including a different workspace or a replacement agent. An
optional `--agent-id` distinguishes replacements inside one host thread. After
an explicit replacement, save and use its returned ID; indistinguishable
conversation associations remain ambiguous. A missing local predecessor is an
error: record an external receipt reference in the new trail instead. Completed
runs are kept; this helper has no prune command.

Writes use local-filesystem locks with unique PID-tagged tickets. Live writers
serialize, including the first header write. Dead local writers' tickets are
ignored and removed safely. Locks time out after 15 seconds; an old ticket
whose PID was reused, or a ticket from another machine, requires inspection.
The state root is local; concurrent remote filesystem synchronization is outside
this slice. Never delete a live writer's ticket. Snapshot writes fsync a temp
file and rename it; TSV appends fsync under the same run lock. Cells replace
tabs/newlines/CR with spaces and prefix `=`, `+`, `-`, `@` with a single quote.
