# Authorized filing and retrieval

Read when saving to GBrain was requested or is already within the task's explicit
authority. Resolve the installed GBrain identity/root or delivered resources,
then read its current brain-routing, quality and `_brain-filing-rules.md`
guidance. Pin the target brain and scalar source for the run. Do not silently
switch brains; missing or ambiguous write routing leaves a draft and a precise
blocker, while independent research can continue.

Search for the URL/title/topic and relevant existing pages before selecting a
slug. File by primary subject; `research/<topic-slug>` is a fallback when no
more specific home fits. Use properly frontmattered Markdown with title, type
and date. Preserve useful existing content when enriching a page.

Force a backlink/link pass: find high-confidence existing entities/concepts and
add useful `[[wikilinks]]` rather than inventing stubs. Use narrow link extraction
when available. Preview `gbrain check-backlinks fix --dir <brain-repo> --dry-run`
and apply only scoped, authorized safe fixes; a report save does not authorize
repo-wide unrelated repairs. Verify lint, structure and citations, then sync and
usually embed stale changed content using the configured GBrain workflow.
Retrieve the exact saved slug and check relevant semantic retrieval and backlinks.
Report indexing lag or unavailable verification as a gap, not success.

Brain repo invariant: outside explicitly sanctioned raw-storage areas, the brain
contains Markdown knowledge pages. Do not leave generated HTML/PDF, scripts,
screenshots or other render artifacts inside it. Reading copies go to the agent
workspace or managed artifact area. Commit/push only when the current task or
established target workflow authorizes those actions; saving a page is not a
blanket instruction to publish. Return the saved path/slug and actual check
results and confirmation that no render artifacts remain in the brain repo,
or distinguish the draft from a saved but incompletely indexed page.
