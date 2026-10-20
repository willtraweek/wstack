## Teaching Workspace

Before creating or updating state, select one teaching workspace. Reuse an explicitly named or established root without asking again; clarify only when missing or ambiguous. Suggest `~/brain/learning/<topic-slug>/`, resolve every relative path beneath that selected root, and use the process current directory only when the user explicitly confirms it as the workspace. The state of learning is captured in these files:

- `MISSION.md`: the concrete reason the user is learning the topic. Use [MISSION-FORMAT.md](../MISSION-FORMAT.md).
- `TOPIC-GRAPH.md`: the canonical prerequisite graph and learner state. Use [TOPIC-GRAPH-FORMAT.md](../TOPIC-GRAPH-FORMAT.md).
- `assessment-ledger/`: immutable attempt reservations and hash-chained assessment history. Use [ASSESSMENT-LEDGER-FORMAT.md](../ASSESSMENT-LEDGER-FORMAT.md).
- `STATUS.md`: current progress, next action, due review summary, and accountability commitment. Use [STATUS-FORMAT.md](../STATUS-FORMAT.md).
- `RESOURCES.md`: trusted resources and wisdom communities. Use [RESOURCES-FORMAT.md](../RESOURCES-FORMAT.md).
- `GLOSSARY.md`: canonical terms once the user can use them correctly. Use [GLOSSARY-FORMAT.md](../GLOSSARY-FORMAT.md).
- `./learning-records/*.md`: decision-grade evidence of prior knowledge, genuine understanding, corrected misconceptions, or mission shifts. Use [LEARNING-RECORD-FORMAT.md](../LEARNING-RECORD-FORMAT.md).
- `./lessons/*.html`: one self-contained lesson artifact for a tightly scoped frontier node.
- `./quizzes/*.html`: broad timed review artifacts for interleaved closed-book retrieval.
- `./reference/*.html`: compact reference sheets, algorithms, glossaries, routines, or other reusable knowledge.
- `./assets/*`: reusable lesson and quiz components.
- `NOTES.md`: teaching preferences and scratchpad notes.

## The Mission

Every teaching choice must trace to `MISSION.md`. If a supplied goal establishes the mission, use it. If a material learning goal is missing or unclear, ask the focused question that resolves it before teaching.

Missions can change. Use the user’s explicit changed goal, or clarify an ambiguous change, before updating `MISSION.md`; then write a learning record explaining why the change affects future sessions.

## GBrain Workspace Convention

Before the first lesson, resolve the selected workspace path; reuse existing authority. Default suggestion: `~/brain/learning/<topic-slug>/` so Markdown state syncs and surfaces in `gbrain search`. Keep `lessons/*.html`, `quizzes/*.html`, and `assets/*` outside sync expectations unless the user wants them in the workspace for local browsing.

The immutable `assessment-ledger/` has stricter filesystem requirements than
the Markdown projection: its directories must remain mode `0700` and final
JSON files must remain read-only. Git does not preserve those exact modes, so
a fresh clone or cross-machine checkout fails closed until a dedicated
restore/import workflow exists. Treat the ledger as machine-local evidence in
this release; do not present Git sync alone as a complete Teach backup.

When writing into a brain-synced workspace, add YAML frontmatter to `MISSION.md`, `RESOURCES.md`, `GLOSSARY.md`, `TOPIC-GRAPH.md`, `STATUS.md`, and `NOTES.md`:

```md
---
title: "{Topic} Knowledge Graph"
type: concept
---
```

Swap `title:` per file, such as `{Topic} Mission`, `{Topic} Resources`, `{Topic} Status`, and `{Topic} Notes`. Keep `type: concept` unless the user's schema pack declares a learning-specific type.


Reviews are pull-based: compute due work when Will asks or starts a session. Do
not create active reminders or scheduled jobs unless explicitly requested. If
GBrain integration is needed, resolve its installed identity/root and routing
guidance through the host; no sibling repository path is assumed.
