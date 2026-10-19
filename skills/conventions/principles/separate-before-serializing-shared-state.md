# Separate before serializing shared state

Inventory everything concurrent actors may mutate: branches, files, ports,
caches, temporary paths, database rows and external records. Separate independent
facts into owned outputs when they do not need a single mutable object, then
combine them at a defined reporting boundary.

When one shared state is a real invariant, enforce access structurally with an
appropriate lock, single writer, sequential phase or compare-and-swap. Documented
ownership alone cannot prevent a race. Separate worktrees isolate tracked working
files, not global ports, shared Git refs, live services or common caches. Give
each actor explicit resource ownership and verify the isolation actually used;
do not assume a branch name makes all side effects independent.

Adapted from Lauren Tan's PStack `principle-separate-before-serializing-shared-state`; see [provenance](index.md#provenance).
