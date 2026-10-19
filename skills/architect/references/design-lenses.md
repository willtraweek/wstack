# Design lenses

Use the caller's experience to judge the shape: realistic usage, errors, recovery
and the next maintainer's ability to make a correct local change. This lens does
not authorize new product scope or removing requested features for neatness.

Screen for these consequential risks, with code or a concrete usage example:

- A large public interface hides little policy; callers coordinate internal stages.
- Representation, transport or persistence details leak across owners, forcing
  coordinated changes. Real queues and authorization boundaries may justify layers.
- Multiple writers or copied lists keep the same invariant without enforced
  agreement. Give state one owner or derive repeated data when possible.
- Pass-through wrappers add no adaptation, policy or useful seam. Remove only
  those whose purpose and callers have been checked.
- Importable internals let the nearest convenient example bypass the public
  contract. Use enforceable boundaries suited to the project, not naming alone.
- Workarounds repeat across otherwise separate call sites, suggesting the same
  missing concept. A long call chain or changed signature alone is not a defect.

Compare alternatives when a novel constraint, interaction or ownership choice
could materially change the result. Separate taste from empirical facts. One
viable shape with a clear reason is enough when constraints settle the answer.

When a requirement undermines the design, consider the shape that would have
treated it as an original constraint. That thought experiment grants no rewrite
authority: retain valuable behavior and deliver justified increments. Revisit
the load-bearing assumption instead of adding a universal layer or a speculative
cache merely to absorb repeated friction.
