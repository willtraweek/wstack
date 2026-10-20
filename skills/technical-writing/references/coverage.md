# Check documentation impact

Use this for documentation updates tied to a code, configuration or workflow
change. For a new guide, apply the relevant reader goals without inventing a
release diff. For editing prose, check its claims within the requested scope.

## Establish the candidate

Reuse a caller's base/head, selected working changes, new files and audit. Otherwise
resolve the intended comparison from the task and repository; do not assume a
default branch name. Record the actual base/head or working-diff identity and
scope. Inspect staged, unstaged and task-owned new files when they are part of
the candidate. Preserve unrelated work. If no trustworthy comparison is available,
report that limit and check supported current behavior rather than inventing a
release history.

## Follow each changed contract to its readers

Look beyond changed Markdown. Find the actual sources and relevant authored docs,
nested instructions, templates and generated output for:

| Changed behavior | Likely reader impact |
| --- | --- |
| Commands, flags, APIs, defaults, errors | Reference, examples, API docs, CLI help |
| Configuration, environment, installation, migrations | Setup, upgrade, operational instructions |
| Architecture, module boundaries, data flow | Explanations, diagrams, design records |
| Contributor tools, checks, skills, workflows | Contribution docs, agent instructions, workflow guides |
| Added, renamed or removed capabilities | Entry points, links, discoverability, obsolete instructions |

For each relevant item, note the affected audience, source of truth, existing
coverage and required update or evidenced no-change result. A small change can
use a few notes; a broad change benefits from a compact coverage table. Check
tutorial, how-to, reference and explanation needs without requiring four documents
for every item. Missing material is a gap only when a reader actually needs it.

Inspect diagrams for changed entities or connections. Update supported diagram
facts within scope, and flag uncertain architectural claims. Follow links from
the repository's entrypoints so new guidance is reachable.

## Update and verify

Read each affected page fully before editing. Fix supported factual drift and
write missing material needed for the authorized goal. Preserve repository voice,
historical release entries and unrelated work; avoid catalog-wide rewrites.
Change an authored template or generator when it owns the output, then regenerate.
Respect the caller's write fence; report required changes outside it.

Check command syntax, paths, option names, examples, links and cross-doc claims
against current sources. Execute safe examples or repository docs checks when
available. Do not run destructive examples or actions on real accounts merely to
validate a guide; use an isolated fixture or report the untested step. Counts and
generated trees need reproducible provenance if they are retained.

Return inspected scope, changed docs, checks actually run and remaining debt.
Keep findings distinct from verified behavior. When ship supplied the impact
audit, return any newly discovered gaps to that owner; do not replace its release
decision or start a competing workflow.
