# Runtime forensics

Use when a live process can supply evidence for the code question. Discover the
available host/project driver and its actual access. Remain within the caller's
authorized environment; do not assume production, debugger or browser access.

Capture a signal that can discriminate causes: CPU profile for a busy process,
heap snapshot for retention, trace for scheduling/visual behavior, bounded logs
for state transitions. Record process/build identity, environment, inputs, capture
interval and tool. Keep the raw capture immutable in authorized scratch/run
artifacts; sanitize any derived material shared beyond its private audience.

Reduce to the relevant hot path, retainer chain, repeating event, blocking thread
or incorrect state transition. Use focused parser queries for large captures;
delegating reduction is optional. Cite event/frame IDs, counts or intervals and
map the finding back to source with symbols/source maps from that build.

Test the proposed mechanism with the smallest permitted observation. Temporary
instrumentation in an authorized disposable development process may help; record
and remove this run's instrumentation. A read-only investigation does not authorize
a hotfix, persistent instrumentation, production mutation or user-visible side
effect. If confirmation needs such an action or missing access, return a hypothesis
and the exact missing check while continuing permitted analysis.

Return signal and artifact paths, reduced evidence, source location, proposed
mechanism and confirmation status. A sampled hot frame or temporal correlation
alone is not a confirmed cause. Report missing symbols/sampling limits. Apply
repairs only within the caller's requested fix scope, using `figure-it-out` and
its original-surface and regression checks.
