# Executable multi-phase plans

Adapted from Lauren Tan's [PStack planning playbook](https://github.com/cursor/plugins/blob/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/poteto-mode/playbooks/multi-phase-plan.md), MIT; see [LICENSE.md](LICENSE.md).

Use when a workflow needs several dependent implementation units. The plan is
the deliverable. Writing it never silently starts implementation or a scheduler.
Reuse decisions and evidence already in the brief. A small obvious change needs
a short handoff rather than a program scaffold.

Write to the requested destination, otherwise beside the workflow spec. Include:

1. The concrete problem, resulting behavior, scope and explicit exclusions.
2. Known decisions, material assumptions, unresolved operator-only choices and
   their effect. Use read-only inspection or an authorized isolated prototype
   for empirical uncertainty; retain revision and artifact evidence. A planning
   request alone does not authorize code changes or paid experiments.
3. Dependency order and a coherent unit per phase. Name owned files/interfaces,
   inputs, steps, resulting observable behavior and a resume point. Delegate
   exploration only when useful, through the shared host and model references.
4. Verification for each behavior: appropriate unit/integration checks and the
   user-visible or operational scenario that proves it. Add browser, CLI or
   performance evidence when that surface or risk changes. Name the pass
   predicate, test environment and evidence path. Missing tooling stays a gap;
   do not invent fixed worker counts, mandatory cloud VMs or incomparable
   trunk/head performance ratios. Reuse existing verification skills where apt.
5. Failure/retry, recovery and rollback where relevant; who owns each next step;
   the implementation and merge boundaries. Explicit user review gates stay
   explicit and are retired once satisfied. A plan alone does not grant a merge.
6. Source pointers, alternatives rejected and risks that affect execution.

Check every task has an owner, a prerequisite, a way to observe completion and
no unresolved placeholder that changes its meaning. Check off a task only when
its evidence exists. Return the plan path, dependency order, what inspection or
prototypes proved and what remains unproven. Stop at the planning boundary;
implementation continues only when the user's request already includes it or
later authorizes it. Do not manufacture another launch gate once that authority
exists. `improve` can consume the same handoff; its separately owned submodule
is not modified by this reference.
