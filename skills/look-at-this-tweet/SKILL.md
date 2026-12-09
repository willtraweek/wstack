---
name: look-at-this-tweet
version: 0.1.1
description: Read an X post, its thread, replies and what it links to, then answer the question asked about it. Use when the user shares an X or Twitter link and wants it looked at; filing to GBrain, a council or deep research only when requested.
triggers:
  - "look at this tweet"
  - "look at this x post"
  - "have grok look at this"
  - "check this tweet"
  - "what does this tweet say"
  - "read this x post"
mutating: false
writes_pages: false
license: UNLICENSED
metadata:
  author: Will Traweek
  notes: Owned light X research. Added after the Nov 2026 usage audit found seven link-drop threads with no matching route.
---

# Look at this tweet

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Answer the question the user asked about an X post. The link is the source, not
the task: "look at this and help me prune my bonsai" is a pruning question with a
tweet as its evidence. Read the post before anything else; do not summarize it
from memory or from a search snippet.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and `skills/conventions/models.md`.

## Read

1. Collect every X link in the message. For each, read the post itself, the
   author's thread, quoted posts, and the first page of replies that add facts or
   corrections. Follow links the post carries (an article, repo, paper, product
   page) when the question depends on them.
2. Read X through `x_research` in `models.md` / `models.toml` (latest Grok
   unless Will names another). In T3 Code, delegate that read as one child task
   with the links and the question; elsewhere use the session's own X access.
   Keep the child's output verbatim enough to quote: author, date, text,
   numbers, links.
3. If X cannot be read in this session, say so and stop at what the linked pages
   alone support. Web search results about the post are not the post; label them.

## Answer

Lead with the answer to the user's question. Then give a neutral account of what
the post claims, who said it and when, and anything the replies corrected. Tie it
to the user's own context when it applies: the current repository, their GBrain
notes, their recent threads. Close with a recommendation or the concrete next step
and name the model that read X.

Keep it to what was asked. Do not file to GBrain, start a council, or expand into
`brain-deep-research`; offer that in one line when the post deserves it. A request
to save or research it is a separate task with its own owner.
