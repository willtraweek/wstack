# Design lenses

Load [experience first](../../conventions/principles/experience-first.md) when
judging the interface from its caller's perspective.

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

For materially unsettled choices, load
[exhaust the design space](../../conventions/principles/exhaust-the-design-space.md).
When a new requirement strains the current shape, load
[redesign from first principles](../../conventions/principles/redesign-from-first-principles.md).
The checklist above is the architecture-specific screen; these shared principles
supply the decision rules without starting another workflow.
