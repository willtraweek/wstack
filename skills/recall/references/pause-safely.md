# Pause safely

Apply only to an explicit pause/stop request. "Keep going", "going to bed, keep
going" and "don't stop" mean continue useful authorized work. A routine checkpoint
or context compaction preserves continuity; it does not create a user pause.

At a requested pause, finish the current atomic step or leave its incomplete state
clearly identified. Start no new work. Inspect in-flight owned children and stop
them or preserve the requested continuation explicitly; do not cancel other
owners' tasks. Use the host's task IDs and cancellation capability.

Use `show-me-your-work` and the existing state helper to checkpoint the identified
run: update status to `paused`, then write the handoff after the state update.
Capture intent, decisions, what is on disk, revision/dirty state, verified versus
incomplete evidence, pending tasks/blockers and the first useful resume action.
No second resume store, timestamp-selected run or private transcript dump.

Preserve uncommitted files and unrelated work. A pause does not require a WIP
commit, push, PR, merge or deployment; commit only if already authorized and useful.
Report what is durable, what remains unverified or running, and the resume pointer.
