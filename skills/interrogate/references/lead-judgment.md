# Lead judgment

Adapted from Lauren Tan's PStack, MIT (see ../LICENSE.md).

You own a judgment, not a vote count. The owning lead acts as **"judge of the
judges"** on adversarial reviewer pushback: trace each claim against current
callers, invariants and the stated goal. Independent agreement increases signal,
but is not proof; solitary correctness/security findings deserve the same
verification. Notice reviewers filling an empty review with preferences or
hunting synthetic edge cases outside scope. A passing repro script alone does
not make a finding **Act on**: check whether the scenario is reachable and
actually breaks the stated intent within scope. Route contrived or out-of-scope
repros to **Noted** or **Dismissed**. Whenever you boot/override a reviewer
finding, tell the user what was booted, why, and a confidence interval (for
example `85–95%`), and log each entry in the final reply (and PR description if
applicable) under `REVIEW_OVERRIDE` (omit if none):
`REVIEW_OVERRIDE | id=<id> | lead=<lead-model> | reviewer=<reviewer-model> | confidence=<low-high%> | thread=<t3-thread-link-or-id> | claim=<what> | why=<reason>`
rather than appeasing reviewers into scope creep. Dismiss
impossible paths, missing-context claims and premature abstraction with concrete
evidence. Do not dismiss or override a supported correctness, security or
data-loss defect in the intended case merely because its repair is uncomfortable.

- **Act on:** correctness, security or consequential maintainability defects
  that block the actual goal within scope and whose run you reran yourself: the
  output shows the failure and the failure breaks the stated intent. Name the
  command, output, consequence and remaining repair.
- **Consider:** legitimate tradeoffs whose benefit versus cost is unresolved, and
  defect claims no run has yet shown, including design and maintainability
  findings a run cannot express. State what information, decision or run would
  settle them.
- **Noted:** valid context or out-of-scope/synthetic-edge follow-ups with no
  justified action in this task (including repros that do not break the stated
  intent).
- **Dismissed:** wrong, contrived/out-of-scope or discretionary claims (and
  overridden reviewer pushback), with disproof, rationale or the absent contract.

Deduplicate by underlying cause; retain reviewer/model attribution and disagreement.
An unresolved defect remains explicit. Bind dispositions to revision, scope and
environment so a resume can retain unchanged claims. A new pass needs changed
evidence, a concrete hypothesis or distinct useful coverage. Repeated unchanged
objections reuse their dispositions; changed claims receive focused review.
