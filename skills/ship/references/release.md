# Release preparation

Read the target repository's release policy, version sources, CI and recent
changelog. When the repository provides a release/restamp command, that command
owns release preparation; prefer it to this helper. Use the helper only for
remaining sources the repository command does not own, or when no command exists.

Do not assume a VERSION file exists. Use the target repo's authoritative numeric
sources and release policy; provenance pins are not owned release counters.
Some repositories require generated lockfiles. Choose increment and target
scope from behavior.
Follow repo-specific overrides such as an automatic patch increment, synchronized
plugin manifests, release-summary prose or a version-prefixed PR title. Read
recent release diffs to distinguish companion stamps from independent packages,
templates and historical examples. A reference to an older ship implementation
does not transfer ownership away from this skill or waive these requirements.

`scripts/release.mjs` is a zero-dependency Node/Bun helper for deterministic simple
three-part versions and existing `major.minor.patch.micro` policies. `micro` is
available only for four-part versions; other increments reset every lower slot.
It preserves the source's shape and performs no format migration, Git commits,
pushes or forge actions.
All commands take an input JSON file and print JSON:

```sh
node "<real-skill-dir>/scripts/release.mjs" detect /tmp/detect.json
node "<real-skill-dir>/scripts/release.mjs" plan /tmp/plan-input.json
node "<real-skill-dir>/scripts/release.mjs" apply /tmp/apply-input.json
```

`detect` input is `{"repo":"/absolute/target/repo"}`. It inventories tracked and
unignored files: package/skillpack JSON `version`, top-level SKILL.md frontmatter,
VERSION, explicit JSON plugin manifests, and CHANGELOG.md with `[Unreleased]` or dated
`## [version] - YYYY-MM-DD` headings. Templates, fixtures, examples, test trees,
dependencies and generated plugin trees are excluded by default; `includeCopies:
true` inventories them when needed without choosing release targets. An owned
`skills/<name>/SKILL.md` remains a source even if its name is `example`.
The output's `suggested.primary` and equal-version `suggested.companions` are
proposals only: confirm release history/policy before declaring them. Known unsupported formats are listed;
the inventory is not a claim to detect every custom release convention. Prereleases,
new version files absent from the base, non-semantic versions, generated sources
and unsupported policies need explicit repository-specific handling by the owner.

`plan` input (increment levels: major, minor, patch, or an existing policy's micro):

```json
{
  "repo": "/absolute/target/repo",
  "base": "origin/main",
  "intent": {
    "id": "task-42",
    "date": "2026-10-20",
    "summary": "Repair interrupted task recovery.",
    "targets": [{"path": "package.json", "level": "patch"}],
    "changelog": {"path": "CHANGELOG.md", "target": "package.json"}
  }
}
```

Use the candidate's verified target ref and SHA. The helper is offline: ancestry
and unchanged-ref checks cannot establish that a local or remote-tracking ref is
current with the forge.

Declare a companion with `{"path":"web/package.json","syncWith":"VERSION"}`
and a primary `{"path":"VERSION","level":"patch"}` in the same target list.
Companions take the primary's chosen number, including after contention; they do
not allocate their own bump. Their base versions must agree. The helper refuses
base drift, missing/chained primaries and a companion with its own increment.
Other files are unchanged even if their versions happen to match. Declare every
required numeric source not owned by a repository command; detection never
silently adds targets.
Custom/generated stamps are unsupported and stay with the repository command.

Without `changelog.target`, the identified entry stays under Unreleased; with it,
use the chosen target's dated release section. The helper inserts an Added entry;
the owner can move it to the appropriate Keep a Changelog category, preserving
its marker. A resume preserves its category within the intended release section.
Without `[Unreleased]`, an explicit changelog target is required; the helper puts
the new dated section before the first dated release and preserves the preamble
and existing releases. It does not add an Unreleased heading. Other heading
formats need repository-specific handling. The inserted bullet is a scaffold;
finish any required release summary, upgrade steps and categories before handoff.

Record the stable intent and plan identity in `.context/STATUS.md` before applying;
retain the complete plan as an evidence artifact and snapshot it in the PR receipt's
`release`. Neither is a second mutable state store. `apply` input is
`{"repo":"/absolute/target/repo","plan":{...the saved output...}}`.
The helper locks its writer, preflights every target, and atomically replaces
individual files. It never changes upstream metadata. An interruption can leave
some targets applied: recover the saved plan and apply it again; each target
accepts its recorded before or planned version. A leftover lock requires inspection
of the prior writer before removal. Do not run a fresh bump to recover a partial one.

On resume, use the **same intent ID** and pass the saved plan as `previous` to
`plan`. Reuse a chosen number greater than the current base. If a competing
release consumed it, first integrate that base without losing other work or
entries; replan adjusts this release against that base. Apply and persist the
replacement plan. A second unchanged resume is a no-op. A target/level change
needs an explicit logical-intent revision, not a silent increment. The helper
refuses unrelated version edits and a base that moved since planning.
For a deliberate target-list revision, retain the old plan and reason, plan the
amended intent without `previous`, and confirm existing targets keep their valid
numbers before saving and applying the replacement. This is not interruption recovery.

The changelog marker `<!-- wstack-release:task-42 -->` identifies only this
task's bullet. Moving it to a new release number removes that bullet from the old
section and retains other entries, including a competing release. It never moves
unrelated Unreleased entries. Resolve Git conflicts before applying; this helper
does not merge branches or allocate numbers globally. Inspect the final diff,
reconcile required generated metadata, and run affected checks before publication.

In a PR stack, only the PR next to merge bumps VERSION or the repo's equivalent
numeric sources; other layers write under `## Unreleased`. Do not re-bump after
a base merge. Resolve VERSION/CHANGELOG conflicts mechanically from scripts and
current Git output, without another review round for those conflicts alone.

Use the repository's restamp/generation command where its policy requires it;
do not duplicate its numbering or generated sources. Preserve the logical intent
and record its resulting version/plan in STATUS and the receipt snapshot rather
than applying an older plan. Refresh required generated outputs with repository
commands and have a worker run drift checks. A helper dry run alone does not
prove release readiness. Preparing metadata does not authorize tags or releases;
publishing release artifacts requires an explicit grant in the current task.
