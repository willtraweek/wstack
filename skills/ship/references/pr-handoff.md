# PR preparation and handoff

Resolve forge, repository, correct base and task branch from Git and current task
context. Reuse its open PR. Inspect branch protection and existing feedback before
publication. Preserve unrelated work and follow repository commit conventions;
stage explicit task paths/hunks. Integrate base/conflict repairs within scope and
verify affected callers. Do not reset another actor's work or rewrite shared
history to simplify publication.

Finish writers and generation, inspect the final diff, and run affected checks
before committing and pushing. A failed push is not publication. Read back the
remote head; create/update a non-draft PR only for that head with the correct base.
Describe the problem and resulting behavior, relevant verification, docs/release
outcomes and material limitations. Preserve human-authored body text while updating
the receipt. Use structured arguments or a body file for multiline text.

Use the host operations selected by `skills/conventions/policy.md`. Register every
created or worked-on PR with the current thread as soon as its URL is known;
reconcile the thread's PR list before finishing, including all owned stack layers.
If registration fails, state the failure rather than claiming success.

The ship owner handles existing comments first with finding triage, then watches
pending checks/feedback through the native PR watcher and yields to its events.
Delegated reviewers return evidence; they do not run competing watchers. On wake,
read current head/checks/mergeability and address actionable failures or conflicts,
then recheck affected behavior. If native watching is absent, use an existing
supported forge watch mechanism; do not build a new polling runtime. If neither
works, report the exact unavailable operation and pending checks in an incomplete
handoff. A check-only status request retains its read-only scope.

Before handing control back, verify the PR is open and non-draft, required checks
and reviews cover the latest pushed head, threads have no agent-actionable blockers,
and the forge's merge conditions are satisfied. Green checks alone do not prove
mergeability. External approval or an unavailable service remains explicit; never
approve on another person's behalf. A user waiver records the source and affected
step as skipped, and cannot waive a host/forge requirement. Unwatch before returning
the PR link, change, verification, docs and version/changelog outcomes. Merge,
auto-merge, release publication and deployment require their own requested scope.
