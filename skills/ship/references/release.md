# Release preparation

Read the target repository's release policy, version sources, CI and recent
changelog. When the repository provides a release/restamp command, that command
owns release preparation; prefer it to this helper. Use the helper only for
remaining sources the repository command does not own, or when no command exists.

Do not assume a VERSION file exists. For this repository, use
`docs/RELEASING.md`: owned skill frontmatter and `skillpack.json` are authoritative;
upstream `metadata.version` is provenance. Other repositories may use other sources
or require generated lockfiles. Choose increment and target scope from behavior.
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
    "id": "task-8-wstack",
    "date": "2026-10-18",
    "summary": "Add the owned ship workflow and safe release resumption.",
    "targets": [{"path": "skillpack.json", "level": "minor"}],
    "changelog": {"path": "CHANGELOG.md", "target": "skillpack.json"}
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

Save the returned plan through the shared state helper at `run.json` → `state.ship` via `update --namespace ship` and
in the PR receipt's `release` before applying. `apply` input is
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

The changelog marker `<!-- wstack-release:task-8-wstack -->` identifies only this
task's bullet. Moving it to a new release number removes that bullet from the old
section and retains other entries, including a competing release. It never moves
unrelated Unreleased entries. Resolve Git conflicts before applying; this helper
does not merge branches or allocate numbers globally. Inspect the final diff,
reconcile required generated metadata, and run affected checks before publication.

For repositories with an owned restamp/generation command, use it at the point
their policy requires rather than duplicating migration numbering or generators.
For example, gbrain's `release:restamp` owns next-to-merge integration, migration
renumbering, numeric sources, runbook stamps and generation. Defer that whole
release to the repository command instead of making a competing helper plan.
Preserve the logical intent and record the
restamp's resulting version/plan in the receipt instead of applying an older plan
after it. Refresh lockfiles, generated templates/plugin trees, documentation
bundles and required stamps with repository commands; inspect the result and run
their drift checks. A numeric-helper dry run alone does not prove release readiness.
