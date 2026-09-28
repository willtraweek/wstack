# STATUS.md Format

`STATUS.md` is the lightweight accountability and navigation surface for a
teaching workspace. It should be updated at the end of each session.

## Template

```md
---
title: "{Topic} Status"
type: concept
---

# {Topic} Status

Updated: YYYY-MM-DD

## Current State

- Mastered nodes: N
- Practicing nodes: N
- Claimed nodes: N
- Stalled nodes: N
- Due review: N
- Cooling down: N
- Next retry: node-id on YYYY-MM-DD | none

## Last Session Delta

- Taught:
- Reviewed:
- Mastered:
- Stalled:
- Learning record:

## Next Action

- Type: lesson | review | quiz | remediation | wait | complete
- Target:
- Why this is next:

## Commitment

- Next session:
- Daily/weekly commitment:
- Accountability note:
```

## Rules

- Keep this file short. It is a dashboard, not a journal.
- Put durable understanding in `learning-records/`, not here.
- Use `bun scripts/teach-graph.mjs status <workspace>` to generate the full
  skeleton, frontmatter included. Pass `--topic "Name"` to set the topic
  (defaults to the workspace directory name in Title Case), then fill in the
  Last Session Delta and Commitment lines before saving.
- If the user stops making progress, record the smallest next action and the
  accountability adjustment.
