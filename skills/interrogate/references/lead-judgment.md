# Lead judgment

Adapted from Lauren Tan's PStack, MIT (see ../LICENSE.md).

You own a judgment, not a vote count. Trace each claim against current callers,
invariants and the stated goal. Independent agreement increases signal, but is
not proof; solitary correctness/security findings deserve the same verification.
Notice reviewers filling an empty review with preferences. Dismiss impossible
paths, missing-context claims and premature abstraction with concrete evidence.
Do not dismiss a supported defect merely because its repair is uncomfortable.

- **Act on:** correctness, security or consequential maintainability defects
  that block the actual goal and whose run you reran yourself: the output shows
  the failure and the failure breaks the intent. Name the command, output,
  consequence and remaining repair.
- **Consider:** legitimate tradeoffs whose benefit versus cost is unresolved, and
  defect claims no run has yet shown, including design and maintainability
  findings a run cannot express. State what information, decision or run would
  settle them.
- **Noted:** valid context with no justified action in this task.
- **Dismissed:** wrong or discretionary claims, with disproof or the absent contract.

Deduplicate by underlying cause; retain reviewer/model attribution and disagreement.
An unresolved defect remains explicit. Bind dispositions to revision, scope and
environment so a resume can retain unchanged claims. A new pass needs changed
evidence, a concrete hypothesis or distinct useful coverage. Repeated unchanged
objections reuse their dispositions; changed claims receive focused review.
