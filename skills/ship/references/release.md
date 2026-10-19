# Release preparation

Read the target repository's release policy, version sources, CI and recent
changelog. Do not assume a VERSION file exists. For this repository, use
`docs/RELEASING.md`: owned skill frontmatter and `skillpack.json` are authoritative;
upstream `metadata.version` is provenance. Other repositories may use other sources
or require generated lockfiles. Choose increment and target scope from behavior.

`scripts/release.mjs` is a zero-dependency Node/Bun helper for deterministic simple
`major.minor.patch` versions. It performs no Git commits, pushes or forge actions.
All commands take an input JSON file and print JSON:

```sh
node "<real-skill-dir>/scripts/release.mjs" detect /tmp/detect.json
node "<real-skill-dir>/scripts/release.mjs" plan /tmp/plan-input.json
node "<real-skill-dir>/scripts/release.mjs" apply /tmp/apply-input.json
```

`detect` input is `{"repo":"/absolute/target/repo"}`. It inventories tracked and
unignored files: package/skillpack JSON `version`, top-level SKILL.md frontmatter,
VERSION and a Keep a Changelog CHANGELOG.md. Known unsupported formats are listed;
the inventory is not a claim to detect every custom release convention. Prereleases,
new version files absent from the base, non-semantic versions, generated sources
and unsupported policies need explicit repository-specific handling by the owner.

`plan` input (increment levels: major, minor, patch):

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

Without `changelog.target`, the identified entry stays under Unreleased; with it,
use the chosen target's dated release section. The helper inserts an Added entry;
the owner can move it to the appropriate Keep a Changelog category, preserving
its marker. A resume preserves its category within the intended release section.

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
