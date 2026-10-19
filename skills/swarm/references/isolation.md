# Isolation and coordinated work

Partition by owned outputs and dependencies, not an arbitrary worker count. Each
slice names files/artifacts it may write, read-only interfaces, input revisions,
verification and a return boundary. Dependent work waits for a stable contract or
integrates in stages; do not race workers on a moving shared interface.

Use host-native worktree delegation for code-writing tasks when exposed. Record
the actual base commit. Worktrees omit parent's uncommitted changes: freeze and
deliver a patch plus task-owned untracked inputs when needed, then have the child
confirm their identity. If isolation is unavailable, choose genuinely disjoint
outputs or serial work and report the limitation. Do not create a new runtime or
pretend a shell directory change moved the host's task binding.

Audit mutable resources beyond Git: ports, build directories, test databases,
browser profiles, caches, credentials and external records. Separate independent
state. Where one shared writer is a real invariant, use structural exclusion or
one coordinator; a prose ownership note alone does not make conflicting writes
safe. Preserve human-owned sessions and unrelated work.

For multi-phase work, the parent owns the dependency order and integration state.
Workers return bounded artifacts; they do not push, open PRs, merge or deploy
unless their specific brief already authorizes that action. A task ID is not a
top-level conversation ID. Use the host's child lifecycle and completion events.

Validate revision and method before reusing results. Missing measurement samples,
stale commits and absent slices remain coverage gaps. After integrating, run
checks for the final combined revision. Cleanup only ended tasks' owned scratch;
inspect worktree status and host ownership before removing anything. Never blanket
force-remove worktrees or kill processes by name.
