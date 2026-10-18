---
name: tdd
version: 1.0.0
description: Test-driven development. Use when the user wants to build features or fix bugs test-first, mentions "red-green-refactor", or wants integration tests.
triggers:
  - "test-first"
  - "red-green-refactor"
  - "write the failing test first"
  - "TDD this"
  - "build this test-driven"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd
  notes: "Matt's code-review skill is not vendored; the local section maps the refactor stage onto gstack /simplify and /review. Uses codebase-design for seam vocabulary."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Test-Driven Development

> Upstream skill content from `mattpocock/skills`, licensed MIT.

TDD is the red → green loop. This skill is the reference that makes that loop produce tests worth keeping: what a good test is, where tests go, the anti-patterns, and the rules of the loop. Every section applies on every cycle: consult them before and during the loop, not after.

When exploring the codebase, read `GLOSSARY.md` (if it exists) so test names and interface vocabulary match the project's domain language, and respect ADRs in the area you're touching.

## What a good test is

Tests verify behavior through public interfaces, not implementation details. Code can change entirely; tests shouldn't. A good test reads like a specification: "user can checkout with valid cart" tells you exactly what capability exists, and it survives refactors because it doesn't care about internal structure.

See [tests.md](tests.md) for examples and [mocking.md](mocking.md) for mocking guidelines.

## Seams: where tests go

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Tests live at seams, never against internals.

**Test only at pre-agreed seams.** Before writing any test, write down the seams under test and confirm them with the user. No test is written at an unconfirmed seam. You can't test everything, so agreeing the seams up front is how testing effort lands on the critical paths and complex logic instead of every edge case.

Ask: "What's the public interface, and which seams should we test?"

When the shape of that interface is itself in question (how deep the module is, where the seam belongs, what the interface should expose), call the Skill tool with "codebase-design" for the vocabulary. It is the shared source of the module, interface, depth, seam, adapter, leverage and locality terms, and it is a reference to consult, not a session to run.

## Anti-patterns

- **Implementation-coupled**: mocks internal collaborators, tests private methods, or verifies through a side channel (querying the database instead of using the interface). The tell: the test breaks when you refactor but behavior hasn't changed.
- **Tautological**: the assertion recomputes the expected value the way the code does (`expect(add(a, b)).toBe(a + b)`, a snapshot derived by hand the same way, a constant asserted equal to itself), so it passes by construction and can never disagree with the code. Expected values must come from an independent source of truth: a known-good literal, a worked example, the spec.
- **Horizontal slicing**: writing all tests first, then all implementation. Bulk tests verify _imagined_ behavior: you test the _shape_ of things rather than user-facing behavior, the tests go insensitive to real changes, and you commit to test structure before understanding the implementation. Work in **vertical slices** instead: one test → one implementation → repeat, each test a **tracer bullet** that responds to what the last cycle taught you.

## Rules of the loop

- **Red before green.** Write the failing test first, then only enough code to pass it. Don't anticipate future tests or add speculative features.
- **One slice at a time.** One seam, one test, one minimal implementation per cycle.
- **Refactoring is not part of the loop.** It belongs to the review stage (see the `code-review` skill), not the red → green implementation cycle.

<!-- gbrain conventions (local addition; upstream content ends above) -->

## Local wiring

- **Agreed seams from the gstack plan.** Before asking which seams to test, look for the newest test plan `/autoplan` or `/plan-eng-review` wrote for this repo:

  ```bash
  ROOT=$(~/.claude/skills/gstack/bin/gstack-paths --get GSTACK_STATE_ROOT 2>/dev/null || echo ~/.gstack)
  SLUG=$(~/.claude/skills/gstack/bin/gstack-slug --get SLUG 2>/dev/null)
  ls -t "$ROOT/projects/$SLUG/"*-eng-review-test-plan-*.md 2>/dev/null | head -1
  ```

  If one exists and its `Branch:` line matches the current branch, its **Critical Paths** are the pre-agreed seams: each is one vertical slice, worked in order, and its `Value:` card (`protects` / `fails_when`) is the test's spec. Its **Tests to Retire** are deleted once the replacing test is green. Show the slice list and start; don't re-ask. Gstack's `seam=none` means "test through the real interface" (gstack's "seam" is a test-only hook, the opposite of this skill's meaning). No plan, or a different branch: ask as above.
- **Refactor stage.** Upstream's `code-review` skill is not vendored here. After green, refactor via gstack `/simplify` (quality cleanups) and `/review` (pre-landing); Claude Code's built-in `/code-review` is a correctness bug hunt, not the refactor stage.
- **Pruning tests.** gstack `/test-audit` finds low-value and duplicate tests: use it for codebase-design's "replace, don't layer" step after deepening a module.
- **Real-home safety.** Filesystem and `HOME` are system boundaries: inject the root path rather than reading `os.homedir()` / `process.env.HOME` inside the module, so tests can never touch live config (Bun ignores `HOME` mutation for env-less child processes).
