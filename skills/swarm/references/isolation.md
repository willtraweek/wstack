# Isolation and coordinated work

Partition by owned outputs and dependencies, not an arbitrary worker count. Each
slice names files/artifacts it may write, read-only interfaces, input revisions,
verification and a return boundary. Dependent work waits for a stable contract or
integrates in stages; do not race workers on a moving shared interface.

Use host-native worktree delegation for code-writing tasks when exposed. Record
the actual base commit. Worktrees omit the parent's uncommitted changes: commit
the needed candidate first, branch from that commit and confirm its SHA. Transfer
committed candidates, never patch files. If isolation is unavailable, choose genuinely disjoint
outputs or serial work and report the limitation. Do not create a new runtime or
pretend a shell directory change moved the host's task binding.

Load [separate before serializing shared state](../../conventions/principles/separate-before-serializing-shared-state.md)
when assigning shared resources. Put the resulting resource ownership and actual
isolation checks in each worker brief; preserve human-owned sessions.

For multi-phase work, the parent owns the dependency order and integration state.
Workers return bounded artifacts; they do not push, open PRs, merge or deploy
unless their specific brief already authorizes that action. A task ID is not a
top-level conversation ID. Use the host's child lifecycle and completion events.

Validate revision and method before reusing results. Missing measurement
samples, stale commits and absent slices remain coverage gaps. After
integrating, commission a worker to check the combined revision within the
shared full-gate budget. Cleanup only ended tasks' owned scratch; inspect
worktree status and host ownership before removing anything. Never blanket
force-remove worktrees or kill processes by name.