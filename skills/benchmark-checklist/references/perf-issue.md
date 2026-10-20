# Performance diagnosis

Reproduce the actual slow path with the project's existing harness and record a
baseline before choosing a fix. Tie it to a user metric, realistic data/concurrency,
revision/dirty state and environment. If the complaint cannot be reproduced, report
that limit instead of optimizing an unrelated microbenchmark.

Profile separately when instrumentation distorts timing. Inspect the application
and load generator. Ground hypotheses in the trace/counters and source. Consider
unnecessary work first, then repeated work, quantity, timing, concurrency and unit
cost; the order is a useful heuristic, not permission to remove required behavior.

Make the smallest supported fix within implementation scope. Use architect only
for an unsettled material design choice, never just because the fix crosses a
function boundary. Verify each attempt before building on it. Delegate an isolated
piece only if that advances the task; there is no mandatory worker.

Compare the final candidate with the real baseline under the declared measurement
design. Retain work/error/correctness counts, sample spread and end-to-end relevance.
An inconclusive result stays inconclusive; a passing build does not prove speed.
Return the observed effect, method, limiter, artifacts and remaining gaps to the
owner. Sustained optimization may use hillclimb when requested; neither mode
starts a PR or widens the task on its own.
