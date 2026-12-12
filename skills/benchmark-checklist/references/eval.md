# Fair experiments

State the decision, alternatives, realistic task/workload and success criteria.
Use the existing platform and budget. Set a sample unit, run order, correctness
gates, useful effect size, repetitions/resource limit and stopping condition before
interpreting results. No paid or sustained experiment is implied by choosing this
reference; preserve the user's actual authority and budget.

Compare arms at recorded revisions with the same relevant inputs, constraints,
tools and resources. Balance or randomize order; separate shared mutable state.
Declare any intended difference and environmental mismatch. Keep objective task
completion/error checks alongside latency, cost or quality. Missing and failed
runs stay in the denominator/report; fast empty output is not success.

For agent experiments, use an organic task prompt. Withhold model/variant labels,
other outputs and a provisional winner from independent judges where practical;
do not conceal acceptance requirements needed to perform the task. Neutral labels
and sanitized paths reduce leakage, but do not claim blinding that the artifacts
cannot support. Independent arms and judgment use the host delegation capsule and
live role resolution when useful; all children default to latest `gpt-astra`
(`skills/conventions/models.toml`) unless Will names another model.

Use only host-provided run/transcript identities when checking which tools or files
were actually used. Do not search unrelated personal conversations or infer reads
from self-report. If transcript access is absent, label that coverage unavailable.
Read actual artifacts, resolve supported judge disagreements and preserve raw
results with methods, failed runs and limitations. Recommend promotion only when
the evidence supports the actual decision, within the measured scope.
