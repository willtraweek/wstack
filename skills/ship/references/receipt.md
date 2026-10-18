# PR receipt

The block between `<!-- wstack-ship:start -->` and `<!-- wstack-ship:end -->` holds
a JSON evidence index in the PR body. It is not fresh authority, an approval or
proof. Read it with current Git/forge state and accessible artifacts on every cold
resume. Never require the previous machine's run directory.

```json
{
  "schema": 1,
  "base": "base-sha",
  "head": "pushed-sha",
  "diff": "candidate-content-fingerprint",
  "release": {
    "id": "task-8-wstack",
    "targets": [{"path": "skillpack.json", "level": "minor", "from": "0.5.0", "to": "0.6.0"}],
    "plan": "retain the complete release plan here when the helper is used"
  },
  "checks": [{
    "id": "bun test test",
    "base": "base-sha", "revision": "pushed-sha", "diff": "candidate-content-fingerprint",
    "scope": ["skills/", "test/", "package.json"],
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
identity fields as checks; include model, coverage and dispositions in their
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
environment drift and unknown changes are stale. Changed files intersecting scope
are stale; disjoint complete comparisons are reusable. Results remain pass, fail
or unavailable: reuse does not promote them to success or satisfy forge rules.
