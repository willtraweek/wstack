---
name: grilling
version: 1.0.0
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
triggers:
  - "grill me"
  - "grill me on this"
  - "stress-test my plan"
  - "interview me about this design"
  - "sharpen this plan"
  - "reach a shared understanding on"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/productivity/grilling
  notes: "Hard dependency of grill-me-style commands, grill-with-docs and loop-me. Dispatches subagents for facts; asks the user only for decisions."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Grilling

> Upstream skill content from `mattpocock/skills`, licensed MIT.

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent to find it; don't ask the user for anything you could look up yourself. Don't block on it: a running exploration is an unsettled prerequisite, so only the questions downstream of it wait for the sub-agent to report; ask the rest of the frontier now. The _decisions_ are the user's: put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.
