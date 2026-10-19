# Design rationale

Use only the parts the design needs; a small sketch can fit in the response.

- **Problem and constraints:** user outcome, existing contracts, exact evidence
  revision and the choice that was unsettled.
- **Caller usage:** realistic call sites or a short user flow, written before
  deriving the interface.
- **Shape:** types/signatures, module/state ownership, input-to-output flow,
  validation, errors and invariants. State which complexity the public surface
  hides and what callers still need to know.
- **Decision:** selected shape and why. Name actual alternatives, their material
  tradeoffs, and why each lost. If arena ran, identify the base, compatible grafts,
  independent judgment and disagreement dispositions.
- **Evidence and limits:** observed results, assumptions, taste judgments,
  unverified constraints and risks.
- **Next step:** the first useful implementation or validation step. Preserve a
  caller's sketch-only boundary or explicit checkpoint.
