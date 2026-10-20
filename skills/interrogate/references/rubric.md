# Review rubric

Adapted from Lauren Tan's PStack, MIT (see ../LICENSE.md). Apply relevant lenses.

- **Correctness:** does the actual path meet intent, including boundary/error cases,
  state transitions, retries, partial failure and repeated invocation? Trace callers
  before claiming an impossible input. For shared writes, check locking, atomicity
  and interruption recovery rather than trusting a “single writer” comment.
- **Root cause:** read callers/callees, types and sibling implementations. Does the
  change repair the owning contract or mask its failure with guards/retries/casts?
- **Structure:** validation belongs at real boundaries, logic in its canonical
  layer. Do contracts match consumers? Are coupling and migration paths necessary?
  Prefer a simpler design when it removes concrete failure modes or moving pieces.
- **Verification:** do checks test the final behavior and real integration? Does
  regression evidence distinguish broken from repaired? Async/delegated output
  needs artifact inspection; self-reports and cached proxy state are insufficient.
  Check whether later changes invalidate earlier results.
- **Complexity:** identify avoidable branches, wrappers, unused configuration or
  speculative abstractions. Show the concrete cost; lacking abstraction is not
  itself a defect. Required repo checks remain binding.
- **Security:** trace untrusted input to sinks and permission boundaries, including
  shell/data separation, secrets, auth order and TOCTOU. Show reachable paths and
  distinguish unavailable evidence from a demonstrated vulnerability.
- **Design:** test stated user journeys, failure/recovery states, accessibility and
  public contracts against constraints. For a plan, state which conclusions still
  need implementation/runtime evidence.
