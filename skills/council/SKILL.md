---
name: council
description: Trigger this if the user says 'council'.
version: 0.1.1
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
  upstream: https://github.com/t3dotgg/tstack/tree/1085050f3baed1ac724caa4a8166145fb2ac88af/skills/council
  conventions: skills/conventions/policy.md
  notes: "Upstream instructions preserved except a round limit and a read-only Gemini guest section Will approved on 2026-10-26 (Theo's guest text predates its upstream release); otherwise only skillpack packaging metadata is added. Will's council roster lives in skills/conventions/models.md."
---

# Council

Before an audit, address outstanding PR comments, fix known issues, and run
relevant checks. Give council the updated implementation; do not defer known
fixes until reviews return. If the user wants to discard the implementation
and explore new ideas, skip fixes to code being replaced.

Bring in three delegates to help with the user's request, usually for review
or feedback. Use one strong model from each of three different providers, at
high reasoning effort. If the user's instructions name council members, use
those. Otherwise pick the latest flagship model from each provider, for
example Claude Opus, GPT Sol, and Gemini Pro.

In T3 Code, use `orchestrator_capabilities` to resolve the models, then
`delegate_task` to start one delegate per model in parallel. Elsewhere, use
the harness's subagent tools. If you cannot reach three providers, or a named
member is unavailable, report it instead of substituting.

Give each delegate the request and relevant context. For review or feedback,
keep their work read-only. Collect their responses and summarize the useful
findings, disagreements, and recommended next steps.

For a code review, ask each delegate for a score out of 10.
Count each full review pass as one round.
A fresh review after fixes starts a new round.

If the work ends in a pull request, put the results in the PR description.
Put this section before the model and harness line at the end:

```markdown
## Council review

Rounds: 2

| Delegate | Round 1 | Round 2 |
| --- | --- | --- |
| Claude Opus | 7/10 | 9/10 |
| GPT Sol | 8/10 | 10/10 |
| Gemini Pro | 7/10 | 9/10 |
```

If a delegate gives no score, write `no score`. Do not invent one.
If the PR is open, edit the description. Do not post a comment for this.
If there is no PR, put the same results in the final reply only.

If you agree with their recommendations, make the changes and request a fresh
review after. Continue this process until all delegates are satisfied with the
outcome.

Run at most 3 rounds unless the user asks for more. Stop early when a round
returns only nits. Reaching the limit is not approval: report what is still
disputed.

Do not let repeated reviews result in scope creep. It is your job to fight to
keep scope limited.

If available through Antigravity, add Gemini 4 Argon as a guest with the same
brief, but ignore its score. In the final reply, log anything funny it says
or does under `GEMINI_FLUB`, with quote or action and task ID; omit if none.
The guest is not one of the three members: its findings never drive changes,
extra rounds or the satisfaction check, and it never replaces a missing member.
Keep the guest read-only in every case: its brief forbids edits, commits,
pushes and comments. In T3 Code, also run it with `isolation: "worktree"` so a
stray edit lands in a separate checkout; that is a safeguard, not a permission
limit.
