---
name: why
version: 0.1.1
description: Investigate the reasons behind code or a design decision across relevant history, GBrain and available workspace sources. Return cited rationale, competing explanations and explicit coverage gaps. Use for motivation and tradeoff questions; use figure-it-out for requested repairs.
triggers:
  - "why does this code"
  - "why is this code"
  - "why do we keep this code"
  - "why did we choose this code"
  - "why we picked this implementation"
  - "rationale behind this code"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/why
  notes: Owned rationale investigation with relevant-category searches, GBrain provenance, calibrated confidence and workspace privacy. No mandatory fan-out.
---

# Why

Explain what the evidence says motivated the code. Code establishes mechanics;
it does not establish intent. Keep this investigation read-only. `how` explains
behavior; `figure-it-out` owns requested find-and-fix work; `blast-radius` owns
a focused change-safety question. Broader topic research belongs to `brain-deep-research`.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use supplied revision-bound references or a scoped policy capsule.
Report missing delivery rather than guessing an installed path.

1. **Anchor the question.** Identify target files/symbols, revision and working
   changes. Follow relevant history through renames, introducing commits, tests,
   ADRs and linked PRs/tickets. Read substantive discussion when accessible; do
   not assume the latest touch introduced the behavior or that a forge is present.
2. **Choose relevant evidence.** Read [source playbook](references/source-playbook.md).
   Discover actual source/tool access, including GBrain. Search relevant available
   categories; relevance follows the question and code anchor, not a mandatory
   roster. Keep a compact coverage record of searched, unavailable, not relevant,
   and still unsearched sources, with queries/windows and reasons. An empty search
   differs from missing access, retention or an unread result.
3. **Investigate.** Follow the relevant leads and contradictory records. Parallel
   investigation helps for independent sources; use [investigator brief](references/investigator-prompt.md),
   `skills/conventions/delegation.md` and `models.md` (`researcher` role).
   Small questions can be answered directly. Each child gets the anchor and a
   bounded source assignment, with no unrelated workspace material.
4. **Synthesize and verify.** Follow [epistemics](references/epistemics.md) and
   [synthesizer brief](references/synthesizer-prompt.md). Check material citations,
   preserve contradictions, and distinguish direct evidence, supported conclusions,
   inference, speculation and unknowns. A copied GBrain summary and its source
   are one evidence chain, not independent corroboration.

When runtime evidence bears on the question, use `how`'s owned
[runtime forensics](../how/references/runtime-forensics.md) or
[trace forensics](../how/references/trace-forensics.md). For ordinary code questions,
its [investigation](../how/references/investigation.md) reference keeps answer scope.
Remote consumers must receive these files at the same fetched skill revision;
an inaccessible sibling link is an explicit gap, not a loaded reference.

Return the supported rationale and its citations, inference and competing
explanations where useful, then what remains unknown and sources actually
consulted. Keep the confidence separation even for a short answer. If the caller
is planning a change, add concise Preserve / Change / Avoid / Risk constraints
supported by the findings. Do not implement or publish them. Keep private source
details within the authorized workspace and audience.
