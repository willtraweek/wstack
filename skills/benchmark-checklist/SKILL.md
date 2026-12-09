---
name: benchmark-checklist
version: 0.1.2
description: Design and vet measurements using the project's existing harness, with correct-work and error checks alongside speed or quality. Use for performance regressions, page speed, benchmark claims or measured optimization and experiment comparisons.
triggers:
  - "/benchmark-checklist"
  - "vet this benchmark"
  - "check this performance claim"
  - "measure the speedup"
  - "design a fair experiment"
  - "check page speed"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/benchmark-checklist
  notes: Owned evidence checklist with conditional experiment, optimization and performance diagnosis references.
---

# Benchmark checklist

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Return a defensible measurement and its practical limits. Use the existing
project harness/platform and relevant workload before building anything new.
Read the measurement code: know what is timed, counted, excluded and awaited.
State the claim, unit, relevant baseline/candidate revisions and working changes.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery. Any useful delegated measurements use `skills/conventions/delegation.md`
and roles from `skills/conventions/models.md`, with exact revisions and method.

Load [explain the number](../conventions/principles/explain-the-number.md) when
evaluating a measurement claim. Apply it with these benchmark-specific checks:

- **Work and correctness.** Inputs reach the intended path inside the measured
  region; async/lazy work is consumed. Count completed work, failures, rejected
  requests, retries and timeouts. Check outputs or durable effects against an
  independent expectation. Fast errors and missing work cannot win.
- **Comparable conditions.** Record runtime/tool versions, build flags, data,
  concurrency, resource limits and warm/cold cache policy. Match relevant production
  tuning fairly; unequal untuned settings make an adoption claim inconclusive.
- **Appropriate design.** Define sample unit, repetitions, order and useful effect
  size before comparing. Interleave paired runs or randomize/balance order to limit
  drift; isolate state while matching realistic contention. Use the harness's
  statistics and enough independent samples to distinguish noise. No universal
  five-run count or significance test fits every workload.
- **Mechanism and relevance.** Profile separately from reported timing when the
  profiler distorts it. Check the load generator and host contention with available
  platform tools. Name an evidenced limiter, sanity-check physical/work bounds and
  compare the end-to-end user path when presenting a microbenchmark.

For a requested rough ballpark, label the sample count and uncertainty; still
check work and errors. A decision between alternatives needs a fair comparison.
Keep raw samples and provenance with the claim. Report faster, slower, no measured
difference or inconclusive, with effect, spread, method, correctness/error counts,
limiter evidence and limitations. An unexplained result stays provisional.

Load only the applicable detailed reference:

- [Experiment design](references/eval.md) for fair arms and independent judgment.
- [Measured optimization](references/hillclimb.md) for an explicitly requested loop.
- [Performance issue](references/perf-issue.md) for baseline, diagnosis and one fix.

Report-only callers receive measurements. Changes to the harness or product need
the caller's existing scope; this skill adds no benchmark platform, mandatory
optimization loop, PR operation or fixed worker count.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
