# Measured optimization

Use for an explicitly requested optimization loop, not every performance fix.
Reuse the current harness; reproduce the complaint with realistic workload
dimensions. Establish metric, direction, useful improvement threshold, correctness
and resource constraints, and a supported stop condition before searching. Respect
user budgets; do not invent a minimum attempt count or approval gate.

Demonstrate harness sensitivity with contrasting relevant workloads. Check work,
errors and outputs, then freeze the baseline, measurement method and regression
gate. A harness flaw discovered later requires a documented correction and rerun
of affected comparisons; silently changing it invalidates the experiment.

Each attempt names one mechanism-based hypothesis, makes one owned change,
measures comparable baseline/candidate states and runs the regression gate. Keep
only supported improvements beyond noise or a justified simplification with equal
behavior/performance. Restore only the attempt's changes when rejecting it; never
reset unrelated work. Parallel hypotheses need isolated worktrees/resources and
one integration owner. Delegate only when useful through host-native operations.

Use the shared show-me-your-work six-column trail for meaningful decisions, with
raw per-attempt measurements linked as artifacts; do not introduce a competing
state store or incompatible decision log. Preserve exact input/output revisions,
before/after samples, checks and kept/rejected disposition.

Continue while a useful hypothesis remains within scope/budget. A plateau can
justify a new mechanism or workload check, not endless cosmetic attempts. Stop
on the agreed target, real resource limit, or exhaustion of useful supported
approaches; keep an unmet target explicit. Return baseline-to-final evidence,
accepted changes, rejects, remaining gaps and the next promising idea. PRs remain
the caller's workflow and authority.
