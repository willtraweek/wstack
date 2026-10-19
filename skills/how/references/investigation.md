# Code questions

Match the requested answer. `how` traces behavior and ownership; `why` investigates
motivation; `blast-radius` checks a diff's hidden safety constraints. Broad topic
research belongs to `brain-deep-research`. A code investigation is read-only unless
the caller has requested a repair; requested find-and-fix work uses `figure-it-out`.

Establish the question, target revision and relevant dirty state. Read the actual
entrypoints, callers, tests and configuration, then follow the evidence until
the answer is supported or the remaining gap is specific. Use parallel exploration
only when distinct source/angle assignments improve coverage.

Return a cited answer or recommendation at the requested depth. Label static
observations, executed evidence, hypotheses and missing access. A recommendation
does not authorize implementation, a PR or a new design campaign. Within an
implementation task, return the findings to that task's owner rather than
stopping its authorized execution for another launch decision.
