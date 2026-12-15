---
name: council
description: Trigger this if the user says 'council'.
version: 0.1.3
triggers:
  - "council review"
  - "council feedback"
  - "council this pr"
  - "council this change"
  - "use council"
  - "run council"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Theo Browne
  upstream: https://github.com/t3dotgg/tstack/tree/b4260d887cf22bd26617cdf86847138577d46414/skills/council
  conventions: skills/conventions/policy.md
  notes: "Upstream instructions preserved except the 3-round limit and no-substitution note; otherwise only skillpack packaging metadata is added. Will's five-provider council roster lives in skills/conventions/models.md and models.toml."
---

# Council

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Before auditing, address outstanding PR comments, fix known issues, and run
checks (skip fixes to code being replaced).

Run read-only delegates in parallel using the five-provider `council_roster`
in `skills/conventions/models.md` / `models.toml` at high reasoning effort (or
whichever models the user names). In T3 Code, resolve models with
`orchestrator_capabilities` and spawn via `delegate_task`; if a named member is
unavailable, report it instead of substituting.

For code reviews or `council N`, ask each delegate for a score out of 10. Tell
them to flag low-value or redundant tests and not deduct points for missing
permanent tests on narrow fixes or UI polish when proof is provided.

## Running rounds

- Verify each delegate's findings against the code as results arrive, but do
  not edit files until all delegates finish the round.
- Fix real bugs and run fresh rounds until every delegate hits `N/10` (or is
  satisfied). Run at most 3 rounds unless the user asks for more; stop early
  when a round returns only nits. Reaching the limit is not approval: report
  what is still disputed.
- Fight scope creep: never add tests or helpers just to chase nits or higher
  scores. If the PR size starts to grow meaningfully from review changes, stop
  immediately and check with the user.

## Reporting

Report all results in the thread. If a PR is open, edit the PR description (do
not post a comment) to place this table before the final attribution line:

```markdown
## Council review

Rounds: 2

| Delegate | Round 1 | Round 2 |
| --- | --- | --- |
| GPT Astra | 8/10 | 10/10 |
| Claude Opus | 7/10 | 9/10 |
| Muse Wonder Full | 7/10 | 9/10 |
| Grok | 8/10 | 9/10 |
| Gemini Neon | 7/10 | 9/10 |
```

Write `no score` if a delegate omits one; never invent a score.
