# Optional coordinated outputs

Use when several independent outputs benefit from coordination; the parent still
owns one run. Assign one owner per output through [native delegation](orchestrate.md).
Use `swarm` only when its independent verification coverage is useful. This
reference grants no publication, recurring scheduling or landing authority.

Keep a compact shared-run index of owners/native task IDs, scopes, exact starting
and resulting revisions, artifacts, findings and verification. Relay upstream
results to dependent workers; they cannot see sibling conversations by default.
Independent outputs can proceed concurrently. A coupled migration needs one
integration owner, who serializes shared mutations.

Validate material returned claims and test the integrated result. Bind review and
checks to the consumed code, scope and environment; a changed head needs assessment
of which evidence it invalidates, not automatic full re-review or blind carryover.
Send supported defects to the output's owner. Before replacement, reconcile the
previous worker's status and changes so two agents do not write the same output.

For requested PR delivery, use `ship` for documentation/release preparation,
review, checks, PR registration and landing within the requested scope. Stop at
the requested boundary; honor explicit no-merge limits. On a user hold, stop new mutations, use supported
child cancellation/hold operations and record each output's exact state. At close,
account for every child and report verified outputs, missing coverage and remaining
human-only decisions. Do not add a persistent watcher or scheduler without scope.
