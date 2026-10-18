# Documentation and verification

Read repository instructions, CI, manifests and the relevant tests to find the
actual checks. Use existing checks first. Add a regression or integration test
when it meaningfully demonstrates the repair; a prose or low-impact mechanical
edit does not need an invented test. Specialist security, browser, performance or
formal verification is conditional on the affected contract. Record unavailable
checks and distinguish environmental failures from product defects with evidence.
Do not weaken checks to make a ship green.

Audit the final behavior's documentation impact, including user and developer
instructions, examples, API contracts, configuration, architecture, installation,
and skill/workflow docs. Search for affected names/callers, inspect their promises,
update the relevant docs, and run applicable example/link/generated-doc checks.
Record inspected surfaces and why no change is needed when that is the result.
A writing helper can improve prose; it cannot substitute for this audit.

After all fixes, docs, generated outputs and release edits, inspect the complete
task diff, verify release consistency and rerun checks whose inputs changed.
Bind the final evidence to that candidate. Run final required forge checks for
the latest pushed commit even when local evidence remains reusable. Report exact
commands/results, skipped sources and limitations; absent evidence is not a pass.
