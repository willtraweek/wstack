# Feature or migration

Ground the existing behavior and accepted plan before designing. Use `how` when
the subsystem needs tracing. Establish a behavior contract and baseline; build
only verification needed to evaluate the authorized change. Reuse project checks.

Use `architect` when a real unresolved interface, data model or design tradeoff
would change the result. Compare materially different alternatives against the
same brief only when that could change the choice. Mechanical work, a function boundary,
or multiple possible spellings do not require another design exercise.

For a migration, load
[outcome-oriented execution](../../conventions/principles/outcome-oriented-execution.md)
and use its permitted-state contract to sequence the implementation units.

Delegate independent seams only when useful; follow [orchestrate](orchestrate.md).
Coupled changes stay with one owner. Include known concepts, contracts and test
expectations rather than having workers rediscover settled decisions.

Verify each unit's behavior, then integration on the final relevant revision and
environment, including failure paths and affected docs. For a defect discovered
during implementation, use [bug fix](bug-fix.md). Preserve public contracts or
apply the requested migration across its actual consumers. Return what changed,
why the design fits, verification and remaining decisions. PR preparation goes
to `ship` only within requested delivery scope.
