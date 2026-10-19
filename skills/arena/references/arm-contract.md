# Arm and judge contract

Record one comparison identity: common brief/version or content hash, exact input
SHAs, task-owned dirty/untracked input identity, allowed actions, acceptance
constraints and evidence pointers. A path alone is insufficient if its contents
can change while an arm is reading. Freeze or snapshot relevant inputs.

Each arm gets that identity plus its output directory/worktree and independently
resolved model. Changing an approach does not change its goal or resources without
recording the difference. Worktree isolation starts from a commit, so deliver
needed working changes explicitly; do not silently compare different baselines.
One arm writes one output. Shared services, ports, databases, profiles and caches
need separate ownership too. Use host-native child tasks, not top-level threads.

An arm returns the artifact, final SHA or content/diff identity, assumptions,
rationale, actual checks, actual model and missing coverage. Freeze its artifact
before judging. A dropped arm is a gap. A stale arm may be useful evidence but
cannot be scored as though it ran the current brief.

Give an independent read-only judge the same task, constraints, rubric and valid
frozen artifacts under neutral labels. It returns criterion-specific evidence,
failure modes, a recommended base and uncertainties. It neither repairs candidates
nor sees a provisional parent verdict. Different model families can help but are
not required; independent context and available capability matter. If unavailable,
report the comparison as provisional with that precise missing coverage.

The parent reads all valid artifacts, resolves supported disagreements, records
the synthesis sources and verifies the combined output. It owns integration;
judges and arms never start competing PRs or release operations.
