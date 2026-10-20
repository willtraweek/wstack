---
name: longform-digest
version: 0.4.1
description: Create source-faithful chapter notes and a whole-work synthesis from long-form nonfiction books, podcasts, or videos. Use for deep digests and timestamped breakdowns; preserve provenance and keep personal application separate.
triggers:
  - "long form digest"
  - "longform digest"
  - "deep digest this book"
  - "deep digest this podcast"
  - "deep digest this three hour podcast"
  - "read this book well"
  - "digest this long podcast"
  - "watch this long form content"
  - "summarize this whole book by chapter"
  - "summarize it chapter by chapter"
  - "break this down section by section"
  - "timestamped segments"
  - "semantic topic chapters"
  - "chapter this podcast"
  - "strip ads before digesting"
  - "remove sponsor reads"
  - "ad-stripped digest"
  - "chronology, stories, claims, and business lessons"
tools:
  - search
  - query
  - get_page
  - put_page
  - add_link
  - add_timeline_entry
  - file_upload
mutating: true
writes_pages: true
writes_to:
  - sources/
  - concepts/
  - people/
  - companies/
---

# Longform Digest

Preserve what a substantial nonfiction work says, chapter by chapter, before
applying it. Keep raw provenance, source structure, timestamp/speaker accuracy,
atomic notes and whole-work synthesis. Ordinary media filing or a few highlights
belongs to installed media ingestion; a personalized book mirror is a different
request. Fiction is outside this skill's scope. Invoking this workflow, including
a drop into its podcast/book queue, authorizes filing to Will's configured brain
repo, scoped commit/push and retrieval/remote checks unless he says "don't save"
or requests a draft only. Other external side effects need their own authority.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path.

1. **Acquire and preserve.** Resolve the source identity and original material.
   Books use native parts/chapters; audio/video use trustworthy timed captions
   or transcripts. Read [transcription](references/transcription.md) only when
   acquiring/repairing media transcripts. Preserve the deliberate full-file Scribe
   preference and explicit exception rules there; no silent transcription fallback.
2. **Prepare a clean analysis corpus.** Read [source analysis](references/source-digest.md)
   before chaptering/digesting. Podcast/video/interview ads, sponsor reads and
   promotional ranges are quarantined in an auditable excluded-range artifact
   before any synthesis, entity extraction, concept extraction or brain writes.
   Preserve them in raw data. Books need no ad pass by default. Uncertain ads are
   excluded conservatively; check adjacent substantive questions/answers survive.
3. **Map and check chapters.** Preserve real boundaries or infer timestamped
   semantic chapters with confidence and rationale. Audit ±30 seconds at each
   inferred edge; review sentence/turn integrity, transitions, coherence,
   granularity and ad safety using concrete evidence. Fix defects before the
   affected summaries run. A numeric score cannot override a bad boundary.
4. **Digest and synthesize.** Produce atomic neutral notes for every claimed
   chapter, then a whole-work synthesis. Preserve claims, chronology, stories,
   frameworks, entities, exact short quotes and uncertainty. Label source claim,
   verified fact, anecdote, opinion, speculation, joke/aside, sponsor claim and
   medical/scientific claim distinctly. Verify speaker/name/quote attribution;
   raw diarization labels are fallible metadata, never durable identities.
   No Will-context or advice enters the canonical source-reading pass.
5. **Apply separately.** Only after the cited neutral digest exists, read
   [downstream lenses](references/lenses.md). The existing default lens bundle
   follows neutral work unless Will asks for neutral-only, no lenses or a narrower
   mode. Keep personal relevance, apply-to-me, strategic and concept extraction
   explicitly downstream; they cannot rewrite the canonical digest. Do not
   fetch private application context for a neutral-only task.
6. **Validate and preserve.** For workers, load [coordination and recovery](references/workers.md)
   before dispatch. Use shared model/host references, bounded chapter packets and
   explicit artifact manifests; the parent is the sole durable writer. Verify
   artifact existence, parseability, source ranges and completeness. Missing
   chapters yield a labeled partial digest, never invented coverage.
   Filing is part of a completed digest unless explicitly narrowed to local-only;
   read [persistence](references/persistence.md) before writing. Preserve source-level
   synthesis and durable chapter pages, raw/filtered transcripts, excluded ranges,
   chapter map and QA evidence, plus substantive links and retrieval checks.
   A local-only request returns the same substantive artifacts without filing.

Return the title, modes, chapters processed vs missing, chapter pages/artifacts,
main digest, raw/filtered transcript locations, excluded-range count (n/a for
books), storage/retrieval verification, downstream lenses and known gaps. Do not
paste a full transcript by default or equate worker completion prose with files.
