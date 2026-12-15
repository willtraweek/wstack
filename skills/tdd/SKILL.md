---
name: tdd
version: 1.1.3
description: "Implement a feature or fix through a failing behavior test followed by the smallest passing change. Use for test-first work or a valuable regression test; focus on public behavior and independent expected results."
triggers:
  - "test-first"
  - "red-green-refactor"
  - "write the failing test first"
  - "TDD this"
  - "test-driven"
  - "regression test before fixing"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: "Will Traweek; adapted from Matt Pocock and Lauren Tan"
  version: "1.0.0"
  upstream: "https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/tdd"
  notes: "Owned TDD adaptation; Matt Pocock source stays independently pinned in skills/_vendored.json. Adds failing-before evidence without redundant seam approval or mandatory test harness work."
---

# Test-Driven Development

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Adapted from Matt Pocock's TDD guidance and Lauren Tan's PStack regression workflow.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Reuse the accepted task, interfaces, reproduction, existing tests and relevant
ADRs. Read the applicable glossary for domain names. State the behavior under
test and begin; ask only about a material contract choice the evidence cannot
resolve. This skill returns implementation and evidence to its caller. General
find-and-fix work stays with `figure-it-out`; interface uncertainty may need
`codebase-design`, without restarting intake.

## Red, green, then cleanup

1. Choose one valuable observable behavior and the closest practical test surface.
   A caller-visible result, error, persisted state or external effect is a contract.
   Public here means the interface its actual caller uses, including an internal
   module interface; it does not mean exporting private helpers for tests. Give
   each candidate seam a one-line note on what it catches and what it misses.
2. Write the smallest test that distinguishes the intended behavior from the bug
   or missing feature. Derive its expected result independently from a requirement,
   worked example or known fixture, never by repeating the implementation.
3. **Run it before changing production code.** Confirm it fails because the target
   behavior is missing or wrong. An import error, broken fixture or already-green
   assertion is not failing-before evidence; repair the test or reproduction first.
4. Make the smallest passing change, preserving nearby contracts. Run the focused
   test, then appropriate affected checks. Keep one behavior slice per cycle;
   learn from it before writing the next test.
5. After green, simplify the touched code while keeping coverage green. Refactoring
   belongs in this workflow when useful; load
   `skills/codebase-design/references/refactoring.md` for structural changes.

Prefer no new test to a hollow one. If a test would need costly unrelated harness
work, timing guesses or mocks that supply the answer, use the closest useful
executable reproduction or verification instead. Report the limitation, especially
when the user requested test-first work; do not label it TDD without a red run.
An existing failing test can supply red evidence after you reproduce its intended
failure. Reuse evidence that still matches the code, contract and environment.

## What to keep

Load [test behavior, not implementation](../conventions/principles/test-behavior-not-implementation.md)
when choosing assertions or evaluating whether an existing test is valuable.
Guard against **mock drift**: a boundary mock must not return, raise or write
something the real dependency never would, or the test passes against behavior
that does not exist; take the mock's behavior from an independent source of
truth (a recorded response, the dependency's docs or types, or a contract test).
Do not weaken assertions to fit wrong code or replace unique coverage with a
broad smoke test. See [tests.md](tests.md) for examples and
[mocking.md](mocking.md) when choosing doubles.

For config/filesystem tests, pass isolated roots explicitly and propagate the
child environment; do not rely on mutating HOME in-process to redirect every API.

Return the failing-before command and relevant failure, passing-after command,
affected checks, and any missing evidence. The caller retains review, release
and PR ownership.
