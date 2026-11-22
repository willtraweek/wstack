# PR receipt

The block between `<!-- wstack-ship:start -->` and `<!-- wstack-ship:end -->` holds
a JSON evidence index in the PR body. It is not fresh authority, an approval or
proof. Read it with current Git/forge state and accessible artifacts on every cold
resume alongside the two `.context` files and issue. Never require the previous
machine's run directory or use the receipt as mutable orchestrator state.

```json
{
  "schema": 1,
  "base": "base-sha",
  "head": "pushed-sha",
  "diff": "candidate-content-fingerprint",
  "release": {
    "id": "task-42",
    "targets": [{"path": "package.json", "level": "patch", "from": "0.5.0", "to": "0.5.1"}],
    "plan": "retain the complete release plan here when the helper is used"
  },
  "checks": [{
    "id": "repo fast/affected gate",
    "base": "base-sha", "revision": "pushed-sha", "diff": "candidate-content-fingerprint",
    "scope": ["affected-source/", "tests/", "repo-manifest"],
    "environment": "node/bun versions and relevant execution inputs",
    "result": "pass", "evidence": "accessible artifact location and exact counts"
  }],
  "reviews": [],
  "unresolved": [],
  "skipped": [{"step": "optional-browser-check", "scope": "this documentation change", "source": "explicit task instruction and pointer", "reason": "user waived this scoped step"}]
}
```

The release object carries the stable logical intent, target list and full saved
helper plan (an object, not the illustrative string). Reviews use the same evidence
identity fields as checks; include reviewer identity, model, coverage and dispositions in their
additional fields. Unresolved items include claim, disposition, attempts and missing
evidence/capability. Keep large logs in linked artifacts. Explicit skipped steps
carry source, scope and reason, and are never listed as passing checks.

Run with Node or Bun; helper output goes to stdout, no files or forge data are
mutated. Preserve the existing body with structured forge arguments or a body file:

```sh
node "<real-skill-dir>/scripts/receipt.mjs" parse body.md
node "<real-skill-dir>/scripts/receipt.mjs" render receipt.json
node "<real-skill-dir>/scripts/receipt.mjs" update body.md receipt.json
node "<real-skill-dir>/scripts/receipt.mjs" reuse receipt.json current.json
```

`update` replaces only the marked block, or appends one when absent. Ambiguous,
duplicate or incomplete markers fail without modifying the body. `parse` returns
null when no receipt exists. `reuse` takes current `base`, `head`, `diff`, and
`environment`. For different revisions/diffs it additionally needs `changedFiles`
and `changesComplete: true`, plus `changesFrom: {"revision":"recorded-head",
"diff":"recorded-diff"}`: a complete comparison **from that evidence revision**
to the current candidate. Different evidence baselines stay stale until compared
separately; a single changed-file list cannot validate unrelated old revisions.
Scope is an exact repository-relative file, a directory ending in `/`, or `*`
for all inputs; empty scope is unknown. Include transitive dependencies. Base or
environment drift and unknown changes are stale. For `reviews` only, two
caller-verified comparisons preserve eligibility: `nonBehavioralOnly: true` (with
complete `changedFiles` and matching `changesFrom`) when covered-file edits are
pure comment removals or formatting-only cleanup, and `rebaseVerified:
{"fromBase": "...", "toBase": "...", "fromRevision": "...", "fromDiff": "...",
"toRevision": "...", "toDiff": "...", "diffUnchanged": true,
"dependenciesUnchanged": true}` when the rebase comparison binds both base and
head/diff endpoints (including staged, unstaged and untracked changes via
`toRevision`/`toDiff`), `git range-diff` shows the diff unchanged, and base
commits did not touch callers or interfaces the PR depends on. Checks still
treat base drift and covered-file changes as stale. Changed
files intersecting scope are otherwise stale; disjoint complete comparisons are
reusable. Results remain pass, fail
or unavailable: reuse does not promote them to success or satisfy forge rules.

## Capture identities that a cold host can reproduce

Before each check or review, while the candidate is stable, run the shared state
helper's read-only `snapshot --workspace <repo>` command. This works without a
local run and creates no state folder. Keep generated logs and identity JSON outside
the observed workspace or in ignored artifact paths to avoid changing the inputs
by recording evidence. Use its literal `head` as `revision` and
`working_diff.sha256` as `diff`; use the verified target SHA as `base`. Do not
append prose such as "(working diff)" to a revision. Capture again after the
check/review; candidate drift makes the result historical until reconciled.

Record exact repository-relative input scope, including callers, tests, scripts,
lockfiles and generated inputs as applicable. Record the execution environment in
one reproducible string shared by matching checks/reviews and cold-host input:
for example `node=v22.23.1;platform=darwin;deps=none`. Include relevant tool
versions and configuration/flags; unknown execution inputs remain unknown.
Keep provider/model/session identity in review fields `reviewer` and `model`,
with `coverage`, `dispositions` and an accessible `evidence` pointer. Do not append
"read-only reviewer" or host/session labels to the execution environment.

Retain those complete evidence objects as artifacts indexed in
`.context/STATUS.md`, and copy them unchanged into receipt `checks`/`reviews`.
Do not write `run.json` or `state.ship` for orchestrator state. The receipt's
top-level `head` and `diff` describe the final candidate; each evidence item's
identities describe what it actually covered. A commit, staging change or later
edit may change the snapshot fingerprint: never relabel old evidence with final
candidate identities. Retain the old result and establish the documented
complete comparison or refresh only the affected evidence.

On cold resume, parse the receipt and obtain a new read-only snapshot. Build
`current.json` with the verified `base`, snapshot `head`, literal
`working_diff.sha256` as `diff`, and the independently verified matching
`environment`. Run `reuse` before starting another review/check. Reuse unchanged
eligible results with their original reviewer and evidence pointers. An edit to
covered code, base/environment drift or an unestablished comparison invalidates
them; record that reason and perform the affected work. This never skips required
checks on the latest pushed forge head.
