# Deepening a cluster

Use with the vocabulary in [SKILL.md](SKILL.md) when related behavior is scattered
across modules. Start from callers, invariants and existing behavior evidence.

- **In-process computation:** consolidate repeated domain knowledge when that
  makes callers simpler; test the resulting interface directly.
- **Locally substitutable dependencies:** a test database or isolated filesystem
  can exercise real behavior. Check that the substitute preserves the properties
  being claimed; an in-memory fake cannot establish transaction semantics.
- **Owned remote dependencies:** keep transport explicit and inject a useful
  adapter when tests or deployments need substitution. Verify protocol contracts
  as well as local logic; a fake alone cannot establish integration correctness.
- **External services:** isolate calls and assert the externally meaningful
  request, response or failure behavior. Avoid a broad mock graph that supplies
  the answer. Respect live-service authorization.

A seam earns its place by isolating a real source of variation, trust or operational
risk. Two adapters can demonstrate utility, but are not a numerical prerequisite.
Internal seams can remain private; avoid expanding the public API just for tests.

Before replacing tests, map their meaningful cases to the proposed coverage.
Preserve unique failure and boundary behavior. Remove redundant implementation
checks only after the replacement demonstrates the same contracts. A broad
success test does not subsume a narrow negative case.

Follow [refactoring](references/refactoring.md) for structural moves, pins and
compatibility. This reference recommends a scoped shape; the caller owns execution.
