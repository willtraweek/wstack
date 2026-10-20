---
name: ingestion-thread
version: 1.1.2
description: Research supplied links and save useful, cited knowledge to GBrain with provenance and retrieval checks. Use when the user asks to research and file supplied URLs, including an ongoing link-drop thread. Plain transcript saving with highlights belongs to GBrain ingest.
triggers:
  - "ingestion thread"
  - "ingest this link"
  - "add this link to gbrain"
  - "save this link to brain"
  - "research and file this"
mutating: true
writes_pages: true
writes_to:
  - people/
  - companies/
  - concepts/
  - originals/
  - media/articles/
  - sources/
---

# Ingestion Thread

Research supplied links into useful knowledge that can actually be retrieved.
A standing link-drop thread supplies ingestion intent for later links; a URL in
an ordinary conversation alone does not. Plain media/transcript saving with a few
highlights belongs to GBrain's `ingest` router (`media-ingest`, or
`conversation-archive` for chat/session exports), not this research workflow.
Topic research without filing belongs
to `brain-deep-research`. Invoking this workflow authorizes filing to Will's
configured brain repo, including scoped commit, push and retrieval/remote checks,
unless he says "don't save" or requests a draft only. Other external side effects
need their own authority.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path.

1. **Resolve and deduplicate.** Extract canonical URLs and user context. Pin one
   configured brain/source; never silently switch. Resolve GBrain's installed
   identity/root or delivered assets, then read its brain-routing, brain-first,
   quality and `_brain-filing-rules.md` guidance plus the relevant installed
   ingestion skill. Those are GBrain resources, not assumed sibling skillpack
   paths. Search both indexed pages and the configured watched filesystem for
   existing URL/title/slug matches before writing. Missing access or ambiguous
   routing leaves a draft and a precise blocker, not a guessed destination.
2. **Research.** Read [research and worker contract](references/research.md).
   Use `source_analyst` through shared `models.md`; use `x_research` when actual X
   access matters. An explicit task model choice wins. Non-trivial independent
   sources benefit from isolated workers; trivial work can stay inline with
   that choice recorded. Each unrelated source gets a separate bounded packet;
   the parent owns the batch, synthesis, writes and final response. A source
   needing deep chapter notes uses `longform-digest`, with a read-only draft
   return boundary when called as an ingestion helper.
3. **Inspect, file and verify.** Read [persistence and recovery](references/persistence.md)
   before mutation. Validate complete drafts and raw provenance, file by primary
   subject, and add only substantive links. Verify raw storage, citations, lint,
   sync/embed, exact and semantic retrieval, and backlinks. Workers cannot write
   to GBrain, upload, commit or push. Completion prose is never artifact proof.
4. **Report once.** The parent emits the final summary exactly once. Group by
   input URL; distinguish completed, saved-but-partially-verified and blocked
   items. Do not paste full page contents or raw worker output unless asked.

For each input link, return:

```text
Source: <https://example.com/item>
Primary page: <document title> — <slug>
Additional pages: <role, title — slug> | None
Summary: <exactly two sentences on what was discovered>
Linked brain findings: <existing page — why linked> | No strong existing links found
Notes: <material provenance, indexing or access caveat, if any>
```

Wrap external URLs in `<...>` in chat summaries to suppress embeds. A blocked
item gets the URL, specific reason and one next action. Never report a draft as
filed or a local raw file as preserved in configured storage without verification.
