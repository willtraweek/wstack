# Evidence helper and legacy artifacts

Mutable orchestrator state belongs only in `.context/STATUS.md` and
`.context/DECISIONS.md`, as defined in [common policy](../../conventions/policy.md).
Do not start/update a helper run or maintain `run.json`, `state.ship` or
`handoff.md` as another resume store. Preserve existing run folders as historical
evidence; the API details below explain their identities, not a new workflow.

Resolve the real skillpack root before calling the zero-dependency Node/Bun
helper. Its read-only snapshot needs no run or setup and creates no state root:

```bash
node "<skillpack-root>/skills/conventions/scripts/wstack-state.mjs" snapshot --workspace "/path/to/repo"
```

Use literal `head` and `working_diff.sha256` for evidence revision/diff. Keep
logs and snapshot JSON outside observed inputs. Capture before/after checks while
the workspace is stable; staging/committing may change the fingerprint. Index
artifacts in STATUS, without relabeling old evidence as the current candidate.
Existing append-only TSV trails can retain meaningful choices and corrections;
they are evidence, not live task status. Keep credentials out of artifacts.

For an identified historical run, read `run.json`, `handoff.md`, `decisions.tsv`
and `artifacts/` without treating their old status as current. Unknown or stale
handoffs and interrupted temporary files are incomplete evidence. Never select a
run by newest timestamp. Reconcile claims with current Git/forge output.

## Existing artifact identities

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

Historical runs are associated with explicit task/workspace or host/thread
identities; timestamps never establish association. Preserve their original
source revision, helper hash, workspace fingerprint and predecessor pointers.
Do not create a successor run as resume state; use the two context files.

Writes use local-filesystem locks with unique PID-tagged tickets. Live writers
serialize, including the first header write. Dead local writers' tickets are
ignored and removed safely. Locks time out after 15 seconds; an old ticket
whose PID was reused, or a ticket from another machine, requires inspection.
The state root is local; concurrent remote filesystem synchronization is outside
this slice. Never delete a live writer's ticket. Snapshot writes fsync a temp
file and rename it; TSV appends fsync under the same run lock. Cells replace
tabs/newlines/CR with spaces and prefix `=`, `+`, `-`, `@` with a single quote.
