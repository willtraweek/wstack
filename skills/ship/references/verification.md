# Documentation and verification

Read repository instructions, CI, manifests and the relevant tests to find the
actual checks. Use existing checks first. Proof is not automatically a permanent
CI test: a temporary repro test that fails before the fix and passes after is
valid proof and can be deleted before committing unless it clears the repo's
testing bar (or guards a realistic user-facing regression that types, lint, and
existing tests miss); record ephemeral proof in the PR Verification section
(`Tests kept: none` is fine). A prose or low-impact mechanical edit does not
need an invented test. Specialist security, browser, performance or formal
verification is conditional on the affected contract. Record unavailable checks
and distinguish environmental failures from product defects with evidence.
Do not weaken checks to make a ship green.

Workers must pass the repo's broad fast/affected gate before
returning; selected targeted tests alone do not satisfy it. Return a `RESULT.md`
under 200 words with files, exact gate receipt/log path, risks, decisions and model.
The orchestrator arranges all gates in workers, never its own thread. Commission
one full gate per head with at most two full gates total across the PR/wave. After
a failure, collect every failure from the complete log and make one repair pass
before the second gate; report remaining failures as blockers. Keep attempts in
`.context/STATUS.md`; dispatch and yield for completion, without sleeping,
polling or tailing logs. Do not restart the budget after a new commit or thread.

Audit the final candidate against the verified base, including committed, staged,
unstaged and selected new files. Inventory tracked and unignored documentation,
then follow repository instructions, doc links and build configuration to relevant
nested roots and authored templates. Read affected files before editing. Start
with README, ARCHITECTURE, CONTRIBUTING, CLAUDE.md and AGENTS.md when present;
check the commands, setup steps, examples, API/configuration contracts, workflow
instructions and diagrams touched by the change. Edit generated docs' authored
sources and run the repository's generation/freshness checks. Do not follow a
symlink outside the repository or mistake dependency/build output for authored docs.

For changed public behavior, check whether users can find what it does, how to
use it and any necessary setup or rationale. Fill useful gaps within scope;
record remaining debt and stale diagrams in the PR. This is a way to find missing
instructions, not a requirement to create four kinds of documentation per feature.
Resolve factual contradictions across affected docs and check their entrypoint
links. When no edit is needed, record the inspected surfaces and the reason.

Write the task's changelog entry for someone using the product: what they can do,
what problem is fixed, and how to use or upgrade when relevant. Follow the repo's
section/summary format. Keep historical and unrelated entries intact; polish this
task's wording without dropping facts. If the repository keeps TODOS.md or another
backlog, close only items whose acceptance is demonstrated by the final change,
using its existing completion format. Leave uncertain items open; do not create a
new backlog or invent deferred work as part of this audit.

Use `technical-writing` when affected prose needs substantial writing and that
capability is available. Supply verified behavior, audience, affected paths and
scope; it returns checked prose to ship without starting another release/PR.
This automatic edge is optional: ship retains the impact audit and can write the
needed docs itself. A repository's older documentation-sync skill reference is
satisfied by this audit; preserve any additional repository checks and name stale
tool references in the handoff. Repeat only coverage invalidated by later edits.

After all fixes, docs, generated outputs and release edits, inspect the complete
task diff, verify release consistency and rerun checks whose inputs changed.
Bind the final evidence to that candidate. Have a worker run required checks for
the latest pushed commit even when local evidence remains reusable. Report exact
commands/results, skipped sources and limitations; absent evidence is not a pass.
