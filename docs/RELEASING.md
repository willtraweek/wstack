# wstack release policy

This is the owned policy for wstack releases from this repository. It does not
claim that historical PRs followed a uniform version-bump practice.

`skillpack.json`'s top-level `version` is the pack version. A skill's top-level
frontmatter `version` in its owned `SKILL.md` is that skill's version. Upstream
pins and `metadata.version` are provenance, never owned release counters. Do not
bump the separately owned `improve` submodule's version here.

Bump affected owned skill versions when skill behavior changes. Bump the pack
version for pack-level changes and releases, including the wstack migration. Use
a pack patch for a shipped change with no narrower owned version. New skills
start at `0.1.0`; subsequent work may advance that counter before the first pack
release. Repairs within a ship run still retain its prepared number. Moving the
update check from leaf startup lines into the shared
bootstrap is pack-level wiring and does not bump individual skill versions.
Follow semantic version intent: patch for compatible fixes,
minor for compatible capability additions, major for breaking public contracts;
state the impact rather than inferring it from the number of edited files.

Keep `CHANGELOG.md` in Keep a Changelog form: `[Unreleased]`, dated version
headings and relevant Added/Changed/Fixed/Removed categories. Entries describe
observable final behavior. Preserve unrelated Unreleased entries. A pack release
has a dated pack-version section and takes every Unreleased entry in the released
tree. The helper only moves its own marked entry; move the rest deliberately.
Skill-only changes may retain their identified entries under Unreleased until the
next pack release. Keep associated owned
manifests/generated metadata consistent; run their declared generation checks.

One task has one stable logical release intent, authoritative target list and
identified changelog entry. Keep mutable intent/plan identity in
`.context/STATUS.md`; complete plan artifacts and PR receipts are evidence
snapshots, not additional mutable state stores. A rerun, check repair or
interruption retains a number that is still valid against the current base; it
does not create another release. If another release consumed the number,
integrate the base, reconcile this intent once against it, and preserve the
other release's entry. Resume again without another bump unless genuinely new
base contention requires it.

In a PR stack, only the PR next to merge bumps numeric versions; other layers
write under `## Unreleased`. Do not re-bump after a base merge. Resolve numeric
and changelog conflicts mechanically from scripts/current Git without re-review.

The optional ship release helper handles simple semantic versions in JSON,
SKILL.md frontmatter and VERSION, plus identified changelog entries. It does
not choose release scope, alter provenance, regenerate lockfiles or invent
unsupported project conventions. Inspect its plan and final diff. Publishing
tags/releases and deployment require an explicit grant in the current task; an
explicit `ship` or `full-send` request authorizes merging its PR once the merge
gate passes (unless limited by `full-stop` or an explicit no-merge instruction).
