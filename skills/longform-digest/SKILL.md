---
name: longform-digest
version: 0.3.6
description: |
  Deep neutral digestion for nonfiction books, podcasts, lectures, interviews,
  documentaries, video essays, and other multi-hour nonfiction media. Produces
  raw-source preservation, optional podcast ad quarantine, chapter maps,
  atomic chapter notes, and whole-work synthesis first, then default downstream
  lenses such as personal application, strategic reading, and extraction into concepts.
triggers:
  - "long form digest"
  - "longform digest"
  - "deep digest this book"
  - "deep digest this podcast"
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
  - "sponsor reads"
  - "ad-stripped digest"
  - "CEO interview"
  - "four hour CEO interview"
  - "business interview"
  - "chronology, stories, claims, and business lessons"
  - "Joe Rogan episode"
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

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# longform-digest — Deep Neutral Nonfiction Long-Form Digestion

> **Convention:** Read `skills/_brain-filing-rules.md` before writing pages.
>
> **Convention:** Follow `skills/conventions/quality.md` for citations,
> backlinks, notability, and source hygiene.
>
> **Important doctrine:** neutral digestion comes before application. Do not
> load Will-context, project-context, or personalization context into the
> canonical digest pass unless the user explicitly asks for an application
> output. Application is a later transform, not the lens that reads the source.
>
> **Podcast hygiene doctrine:** raw transcript is preserved, but podcast/video
> sponsor reads and promotional ranges must be quarantined before digest,
> synthesis, entity extraction, concept extraction, or brain writes. This ad
> stripping requirement applies to podcasts/video/interviews, not ordinary books.

## Contract

This skill guarantees:

- Worker-heavy podcast/video/longform digestion runs use an isolated **Grok 4.6** Hermes process pinned to `xai-oauth/grok-4.6` with high reasoning as the coordinator. The coordinator creates the chapter map, owns ad quarantine, verifies artifacts and boundaries, assigns chapter work, synthesizes the whole work, and returns a structured draft bundle; it does not mutate GBrain, upload files, commit, or push.
- The coordinator may spawn up to three isolated **Grok 4.6** child processes concurrently—one per chapter/semantic segment—via synchronous `hermes chat` subprocesses pinned to `xai-oauth/grok-4.6` with `--reasoning high`. Chapter workers receive only their assigned filtered analysis range, chapter metadata, and strict neutral-digest contract; they return artifact files, not GBrain writes.
- The parent thread agent owns all canonical GBrain persistence: `gbrain put`, raw artifact uploads, explicit links/backlinks, lint, sync/embed, retrieval verification, scoped commit, and push. Worker labels are not proof; parent validates every required artifact before persistence.
- Nonfiction books, podcasts, videos, lectures, and interviews are split into meaningful chapters/sections/timestamped semantic chapters before synthesis.
- Books use their native chapters/parts/sections when available; podcasts/video get a durable chapter map: platform/RSS chapters when available, otherwise inferred semantic chapters with timestamp ranges and confidence.
- Raw source and transcript artifacts are preserved separately from the analysis corpus.
- Long-form audio/video transcription preserves full-file context when speaker alignment matters: prefer one ElevenLabs Scribe job via `webhook=true`, `source_url`, or `cloud_storage_url` over local manual chunking; direct blocking uploads are allowed only when the response can reliably complete inside client/proxy timeouts.
- Podcast/video/interview runs include a required ad/sponsor quarantine pass before digest, synthesis, entity extraction, concept extraction, or brain writes.
- Book runs do **not** run ad stripping by default; they may still exclude front matter, copyright, tables of contents, indexes, or non-substantive appendices from synthesis when appropriate.
- A canonical neutral digest is produced before any application or personalization layer.
- A single nonfiction/interview digest format is used across sources: chapter/segment summary, claims, chronology/career arc when relevant, stories/examples, lessons/frameworks, entities, quotes, uncertainty, and follow-on lenses.
- Every atomic chapter/segment note includes a short, source-faithful `Notable quotes` section with 1-3 high-signal quotes when the source contains quotable language; quote pulls should capture memorable phrasing, thesis sentences, vivid mental models, or decisive inflection points, not filler.
- Claims are labeled by epistemic status: source claim, verified fact, anecdote, opinion, speculation, joke/aside, sponsor claim, or medical/scientific claim.
- Atomic chapter/segment notes and whole-work synthesis are both captured as durable brain pages: chapter pages live alongside the source-level synthesis page, not merely as transient worker output.
- Default downstream lenses such as apply-to-me, strategic reading, concept extraction, and `How this is relevant to Will` are explicitly downstream transforms.
- Subagent/worker completion text is never accepted as proof of completion for artifact-producing phases. Every artifact-producing worker must be given an explicit output directory, required filenames, and a machine-checkable manifest; the orchestrator must verify those files exist and are parseable before advancing.
- After the neutral digest is complete, run the default downstream lens bundle unless Will explicitly asks for neutral-only or a narrower mode: `How this is relevant to Will`, `apply-to-me`, `strategic reading`, and `concept extraction`.
- Durable brain writes follow filing, citation, backlink, raw-artifact, sync, and embedding conventions.

## What this does

Use this skill when the user wants a serious reading of long-form nonfiction,
not merely a filing summary. Supported inputs include:

- Nonfiction books: EPUB, PDF, text, audiobook transcript.
- Podcasts and interviews: audio files, RSS episode links, YouTube interviews.
- Long-form video: lectures, documentaries, video essays, conference talks.
- Other nonfiction sources that need atomic breakdown plus whole-piece synthesis.

This skill is **not** for fiction/novels. Fiction should route to a separate
future skill if needed.

The pipeline produces a **canonical neutral digest** first:

0. For a serious longform run, start an isolated Grok 4.6 Hermes process (`xai-oauth/grok-4.6`, high reasoning) as the coordinator. It handles the canonical neutral-analysis pipeline and may launch independent atomic chapter/segment notes in up to three synchronous Grok 4.6 child processes with the same provider/model and reasoning level. Each child writes its contracted artifact bundle; the coordinator waits for and validates those files before synthesis. The parent thread agent remains the only GBrain writer.
1. Preserve raw source and transcript.
2. For podcasts/video/interviews only: build a filtered analysis transcript by quarantining ads/promotional ranges.
3. Build a chapter/segment map.
4. Produce atomic notes per chapter, section, timestamped semantic chapter, or segment.
5. Produce a whole-work synthesis that explains the source on its own terms.
6. Run the default downstream lens bundle only after the neutral digest exists, unless Will explicitly asks for neutral-only or a narrower mode.

This skill is intentionally different from `book-mirror`: `book-mirror` is
personalized by design; `longform-digest` preserves what the work actually is
before any personalization.

## Routing

Use `longform-digest` instead of `media-ingest` when the user asks for any of:

- chapter-by-chapter or section-by-section nonfiction reading;
- “read this well,” “deep digest,” “full breakdown,” “long form digest”;
- podcast/video chaptering, timestamped segments, or semantic chapters;
- a multi-hour podcast/video where a shallow summary would lose structure;
- ad-stripped/clean digest of long-form audio or video;
- later application, strategic reading, and concept extraction downstream of the neutral digest.

Use `media-ingest` when the user only wants the item filed with summary,
highlights, transcript artifacts, and entity propagation.

Use `book-mirror` only when the user explicitly asks for a personalized book
mirror / “apply this book to my life.”

## Modes

Default mode is `neutral`.

- `neutral` — What the work says, how it is structured, what chapters/segments,
  stories, claims, frameworks, chronology, and examples it uses. No personalization.
- `apply-to-me` — Reads the neutral digest and then maps it to Will’s life,
  projects, relationships, or current patterns using brain context.
- `strategic` — Reads the neutral digest through a named problem/question,
  e.g. “apply this to GBrain scheduling” or “what does this imply for product?”
- `concept-extract` — Promotes durable ideas, frameworks, entities, and
  vocabulary into concept/person/company pages when notable.

If the user does not specify a mode and the input is dropped in a podcast/book
queue, produce `neutral` first, then run the default downstream lens bundle
(`How this is relevant to Will`, `apply-to-me`, `strategic`, and
`concept-extract`) after the neutral artifact is written and cited. If Will asks
for `neutral-only`, `no lenses`, or a narrower named mode, honor that override and
do not run the omitted lenses.

## Phases

### Phase 1: Acquire and preserve raw source

Identify source format and preserve provenance before analysis.

| Input | Required handling |
|---|---|
| EPUB/PDF/book text | Extract text, identify book/part/chapter/section hierarchy, preserve original file if supplied. |
| Audio/podcast | Transcribe with ElevenLabs Scribe v2 for timed segments and diarization; preserve raw audio when available. Do not use Whisper/Groq unless Will explicitly authorizes a one-off exception after ElevenLabs is blocked. |
| YouTube/video | Prefer trustworthy native captions/chapters when available; otherwise transcribe with ElevenLabs Scribe v2; preserve URL and transcript. Do not use Whisper/Groq as an automatic fallback. |
| Existing transcript | Normalize timestamps/speakers if present; preserve original transcript. |

For podcasts/video, ElevenLabs Scribe v2 is the default required transcription path, not Whisper:

- `model_id=scribe_v2`.
- `diarize=true` to annotate which speaker is currently talking.
- `timestamps_granularity=word` for the default pipeline. Word-level timestamps are precise enough for citations, chaptering, quote lookup, and speaker-turn reconstruction.
- Avoid `timestamps_granularity=character` by default; use it only for special cases like subtitle alignment, exact quote clipping, or forensic transcript repair where character-level timing is worth the extra payload/noise.
- `tag_audio_events=true` to preserve events such as laughter.
- `num_speakers` when known; otherwise let the model infer within its supported limit.
- `source_url` may be used for hosted audio/video and supported video URLs; otherwise upload a file or cloud storage URL.
- If ElevenLabs is unavailable or unsuitable, stop and report the blocker. Do **not** silently fall back to Whisper/Groq; use those only if Will explicitly authorizes that exception for the run.

#### Single-job Scribe for long files

When diarization/speaker alignment matters for a long podcast/video, preserve
full-file context by submitting **one** Scribe job. Do not promote manually
chunked transcription as canonical unless Will explicitly authorizes that
tradeoff for the run.

Preferred order:

1. `source_url` / `cloud_storage_url` for a hosted full audio/video file.
2. `webhook=true` async Scribe job for a full local file upload.
3. Direct blocking full-file upload with a deliberately long read timeout.
4. Manual chunking only as provisional fallback or explicitly authorized canonical
   fallback.

For `webhook=true`:

- Use a public HTTPS receiver such as ngrok or Cloudflare Tunnel.
- Create/reuse an ElevenLabs workspace webhook and confirm `usage` includes
  `Speech to Text`; a generic webhook with `usage: []` will fail with
  `invalid_webhook_id` or `no_webhooks_configured`.
- Include stable `webhook_metadata` such as job id, source slug, and intended
  output prefix. Some SDKs require this field as a JSON string rather than a
  nested object in multipart form data.
- Keep API keys out of process arguments, logs, and chat. Pass keys through the
  environment or SDK configuration only.
- Persist the raw webhook body and headers, then extract
  `data.transcription` as the canonical transcript object.
- If the receiver gets a large payload but the local caller did not get a body,
  the webhook payload wins; validate the artifact on disk, not the client prose.

After receiving a Scribe webhook payload, run the bundled normalizer:

```bash
node skills/longform-digest/scripts/scribe-webhook-artifacts.mjs \
  --input /path/to/webhook/latest.json \
  --out-dir /path/to/work \
  --prefix transcript.single.webhook \
  --window-seconds 600
```

The helper accepts either the full webhook payload (`data.transcription`) or a
raw Scribe transcript object and writes:

- `{prefix}.raw.json` — canonical Scribe transcription object;
- `{prefix}.raw.md` — readable timestamped transcript;
- `{prefix}.segments.json` — normalized segment list;
- `{prefix}.validation.json` — parseability, timestamp coverage, speaker/count
  summary;
- `{prefix}.artifacts.json` — artifact manifest;
- `windows-{prefix}/` — fixed-duration Markdown windows for worker-safe chaptering.

Treat Scribe diarization as useful but fallible metadata. Even a single full-file
job can under-separate speakers; if speaker counts/turns are lopsided, chapter
and digest workers must rely on timestamps, content, host/guest context, and
quote verification rather than raw `speaker_0`/`speaker_1` labels alone.

Produce both:

1. `transcript.raw.json` or a more specific single-job variant such as
   `transcript.single.webhook.raw.json` — machine-readable canonical transcript
   with provider response/transcription object, timestamps, speaker labels,
   source URL/file metadata.
2. `transcript.raw.md` or `transcript.single.webhook.raw.md` — readable
   timestamped transcript.

Citations for audio/video should use timestamps:
`[Source: {title}#t=00:42:17]`.

### Phase 2: Podcast/video content hygiene and ad quarantine

This phase is required for podcasts, YouTube/video, RSS audio, interview shows,
and any audio/video source with ads/promotional inserts. It is **not required
for books** unless the source itself contains promotional inserts the user asks
to remove.

Run this phase **before** chaptering, atomic digest, whole-work synthesis,
entity propagation, concept extraction, or application transforms.

Produce:

1. `excluded-ranges.json` — machine-readable ranges with start/end timestamp,
   category, confidence, and reason.
2. `excluded-ranges.md` — human-readable audit log of removed/quarantined
   ranges.
3. `transcript.analysis.md` — filtered analysis transcript with excluded ranges
   removed or replaced by markers.

Quarantine by default:

- sponsor reads and midrolls;
- affiliate links, coupon codes, discount CTAs, “use code…”, “link in bio”;
- supplement/health/product ads, including examples like alpha-GPC;
- paid promotional claims or brand pitches;
- intro/outro boilerplate that is not substantively part of the interview/content;
- platform housekeeping (“like/subscribe/rate/review”) unless relevant to the source itself.

Preserve quarantined material in raw artifacts, but do not let it enter:

- chapter summaries;
- whole-work synthesis;
- entity extraction/backlinks;
- concept extraction;
- medical/health/science knowledge pages;
- application or strategic layers.

Only analyze quarantined ranges if the user explicitly asks to study the ads,
marketing, sponsors, or promotional strategy. If uncertain whether a range is an
ad, mark it `category=possible_ad` and exclude it from synthesis by default.

### Phase 3: Chapter map

Create a durable chapter map before digesting.

For books:

- Prefer real book/part/chapter boundaries from EPUB/PDF structure.
- If boundaries are poor, split by headings, then verify manually by spot-check.
- Preserve front matter and appendices separately from main chapters.
- Record a `chapters/INDEX.md` mapping chapter number → title → source range → word/token estimate → raw artifact path.

For podcasts/video:

1. Import existing chapters when available:
   - YouTube chapters;
   - Podcasting 2.0/RSS chapters;
   - transcript headings or platform chapter markers.
2. Remove or mark excluded ad ranges from Phase 2 before chapter inference.
   - Ad ranges are holes in the analysis transcript, not chapter content.
   - Start/end ad boundaries must be checked against the adjacent speaker turn
     so a substantive question/answer is not swallowed into the sponsor block.
   - If an ad ends immediately before a real question, chapter start should be
     the question's first substantive word, not the ad call-to-action tail.
3. Infer semantic chapters when no reliable chapters exist:
   - topic shifts;
   - speaker transitions and guest biography transitions;
   - repeated returns to earlier topics;
   - story boundaries;
   - questions from host/interviewer;
   - chronology/career arc transitions;
   - time windows as a fallback, not the primary chapter definition.
4. Merge/split chapters so dense sections are not overloaded and rambling
   sections do not collapse into generic summaries.

Boundary QA is mandatory before atomic digest workers run:

- Every chapter start/end must land on a sentence, question, answer, or speaker-turn
  boundary. Never cut mid-sentence, mid-clause, or inside a continuing answer.
- For every inferred boundary, include ±30 seconds of transcript context in a
  `boundary-audit.md` artifact and mark `pass`, `shift_start`, `shift_end`,
  `merge`, or `split` with a one-sentence rationale.
- Preserve connective transition material at edges (setup questions, concluding
  sentences, named pivot anecdotes, “let's keep going”-style decisions). Do not
  drop it merely because it sits near a timestamp boundary.
- If a transition explains why the next topic begins, assign it to the next
  chapter; if it resolves the prior answer, keep it with the prior chapter.

Before chapter-note/summarization workers start, the coordinator runs a separate adversarial
Grok 4.6 boundary-review pass — a mini-RALPH loop for chapter breaks:

1. Launch a fresh isolated Grok 4.6 process (`xai-oauth/grok-4.6` with
   `--reasoning high`) that did **not** create the chapter map.
2. Give it the proposed chapter map, excluded ad ranges, and ±30–60 seconds of
   transcript context around every boundary.
3. Require it to score each boundary and chapter from 1–10 for:
   `boundary_quality`, `transition_preservation`, `semantic_coherence`,
   `chapter_granularity`, `ad_boundary_safety`, and `synthesis_readiness`.
4. It must return explicit actions: `pass`, `shift_start`, `shift_end`, `merge`,
   `split`, `restore_transition`, or `review_manually`, with concrete timestamp
   evidence and a one-sentence reason for each non-pass.
5. Write both `chapter-boundary-review.json` and `chapter-boundary-review.md`.
6. Any boundary/chapter with `boundary_quality`, `semantic_coherence`,
   `chapter_granularity`, or `synthesis_readiness` below 8 must be fixed and
   re-reviewed before summaries begin, unless the operator records an explicit
   known-gap waiver with rationale. A single oversized terminal chapter that
   swallows multiple distinct topics is an automatic fail even if it is
   technically sentence-boundary clean.

The chapter map does **not** pass muster until this adversarial boundary review
passes. Only then launch atomic digest/chapter-summary workers.

Default raw chunk size for transcript processing is 8–15 minutes for dense
interviews and 15–25 minutes for slower lectures, but final semantic chapters
may span multiple chunks or split a chunk. Never let a multi-hour episode
collapse into one summary pass.

Each chapter entry records:

- id and title;
- source range (chapter number, page range, or timestamp range);
- speakers where relevant;
- topic summary;
- chronology/career arc stage when relevant;
- word/token estimate;
- raw artifact path;
- filtered analysis artifact path for podcasts/video;
- excluded ad/promotional ranges intersecting this chapter for podcasts/video;
- confidence and rationale for inferred boundaries;
- boundary QA status and any known boundary caveat.

### Phase 4: Atomic neutral digest

For each chapter/segment, produce a neutral note using this single nonfiction
format. Podcast/video notes use only the filtered analysis transcript from Phase
2. Book notes use the extracted chapter text directly.

Entity notability and filing decisions in this format follow
`skills/_brain-filing-rules.md` and `skills/conventions/quality.md`.

```markdown
## Chapter {N}: {Title}

**Source range:** {book chapter/page range or timestamp range}
**Speakers:** {for podcasts/interviews only}
**Claim posture:** source claims unless marked verified

### What this chapter covers
{Faithful detailed account of the chapter/segment.}

### Claims and assertions
- **Source claim:** {claim with citation}
- **Verified fact:** {only if checked against a reliable source}
- **Needs verification:** {claim that should not become durable fact yet}
- **Medical/scientific claim:** {label and avoid promotion without verification}

### Career arc / chronology / operating arc
{For biography, CEO interviews, business books, founder stories, or memoir-like content: life stage, company stage, inflection point, decision, consequence. Use “Not applicable” when genuinely irrelevant.}

### Stories, examples, and scenes
- **Anecdote/story:** {story with speaker/source attribution and citation}
- **Example/case:** {business/product/market example}

### Lessons, frameworks, and mental models
- {Lesson/framework as the author/guest frames it, not advice to Will}

### Entities and relationships mentioned
- {People, companies, books, places, events — notability-gated and citation-backed}

### Notable quotes
- “...” [Source: ...]

Quote-pull rule: include 1-3 quotes per chapter when the source offers strong language. Prefer quotes that name the chapter's thesis, memorable metaphor, decision point, operating principle, or distinctive voice. Do not pad weak chapters with generic quotes; write `None identified` only when no sentence is worth preserving.

### Open questions / ambiguity / do-not-promote
- {Unclear claim, contradiction, joke/aside, speculation, casual name-drop, ad content accidentally adjacent to this range}
```

Rules for all atomic passes:

- No Will-context.
- No advice.
- No “how this applies to you.”
- Preserve author/guest structure, caveats, examples, stories, and named references.
- Mark disagreements, weak claims, jokes, speculation, and medical/scientific claims as source claims or unverified claims, not truth.
- Use speaker attribution for interviews; do not let a host’s framing become the guest’s claim.
- Replace raw diarization labels (`Speaker 0`, `speaker_1`, etc.) with stable
  roles/names (`interviewer`, guest name, host name) before writing durable
  chapter notes. If the identity is uncertain, say `unidentified host` / `guest`
  rather than leaking raw labels.
- Distinguish historical media/deal chronology from current-state deals; do not
  collapse “then” and “now” into one partner narrative.
- For proper names recovered from noisy transcripts, preserve the transcript
  form in notes until verified; if using a likely canonical name, mark it as
  likely and avoid turning phonetic text into an uncited fact.
- Run entity/concept extraction only after podcast ad quarantine and notability checks.
- During review, spot-check quote pulls against the transcript/source text for wording, speaker attribution, and timestamp accuracy. Quotes should be exact enough to search back to the source; paraphrases belong in summaries, not `Notable quotes`.

### Phase 5: Whole-work synthesis

After every atomic digest completes, synthesize upward from the atomic notes and
analysis corpus:

```markdown
## Whole-Work Synthesis

### One-sentence thesis / throughline
### Structure of the work
### Main arguments / guest arc / career arc
### Chronology and inflection points
### Recurring claims, frameworks, and topic clusters
### Best stories and examples
### Weaknesses, gaps, unresolved tensions, or unverified claims
### Claim taxonomy summary
### Relationship to known concepts/entities in the brain
### Best follow-on lenses
```

This synthesis reads the work on its own terms. It may mention existing brain
concepts for filing and retrieval, but it must not personalize unless the mode
requires it. For podcasts/video, it must not incorporate quarantined ad/promotional
content except as a short audit note such as “excluded 4 sponsor ranges.”

### Phase 6: Default downstream lens transforms

Only after the neutral digest exists, run downstream transforms. The default bundle is now on by default for longform runs unless Will explicitly asks for `neutral-only`, `no lenses`, or a narrower named mode. Keep every lens clearly labeled as downstream/non-canonical so it cannot contaminate the neutral digest.

Default downstream lenses:

- **How this is relevant to Will:** gather Will-context from brain/workspace memory and map the neutral digest to Will's projects, operating doctrine, current systems, and decision patterns. Keep it downstream and clearly labeled; do not let it contaminate the canonical neutral digest.
- **Apply-to-me:** gather Will-context from brain and map the neutral digest to
  specific facts, quotes, projects, people, and dates. If a connection is weak,
  say so plainly.
- **Strategic:** apply to a named project/problem; cite both the digest and the
  relevant project/context pages.
- **Concept extraction:** create or enrich durable concept/person/company pages
  only when notability and citation rules are satisfied, and never from
  quarantined ads/sponsor reads.

Application transforms should cite the neutral digest and the underlying source.
They may be appended to the source-level digest or filed as sibling lens pages when long; either way, they must be labeled downstream and must not rewrite the canonical neutral digest.

### Phase 7: Grok 4.6 coordination, Grok chapter fan-out, and failure handling

For serious long sources, launch an isolated **Grok 4.6** Hermes process as the coordinator:

```bash
hermes chat --in "$WORKDIR" --provider xai-oauth --model grok-4.6 \
  --reasoning high --max-turns 250 --source tool --quiet \
  --query "$(<"$COORDINATOR_PROMPT")"
```

The Grok 4.6 coordinator is responsible for: source acquisition planning; ad/sponsor quarantine; chapter-map construction; boundary QA; fan-out planning; validating child artifact manifests; neutral whole-work synthesis; and emitting one structured draft bundle to the parent. It is **not** a GBrain writer.

#### Grok 4.6 child-process contract

**Do not use nested `delegate_task` here.** Hermes delegated children report asynchronously to the parent conversation, so a one-shot coordinator can exit before they return. Instead the coordinator launches and waits for isolated Grok 4.6 `hermes chat` subprocesses, with at most three active at once.

```bash
# One per prepared semantic chapter; launch up to three in parallel, then wait.
hermes chat --in "$CHAPTER_WORKDIR" --provider xai-oauth --model grok-4.6 \
  --reasoning high --max-turns 120 --source tool --quiet \
  --query "$(<"$CHAPTER_PROMPT")" \
  >"$CHAPTER_DIR/grok.stdout" 2>"$CHAPTER_DIR/grok.stderr"
```

Each worker receives only: the filtered chapter/segment range, relevant source metadata, chapter-map context, output directory, exact required files, and the neutral-digest contract. Children may not spawn additional workers and may not mutate GBrain or Git. Each command must be waited on and its artifact manifest verified before the coordinator uses its output.

Use fan-out only after the chapter map and ad quarantine pass. Assign one worker per semantic chapter/segment; do not give a multi-hour transcript to one child. Keep the concurrency cap at three to avoid resource contention and to preserve review capacity.

#### Artifact contract for the coordinator and every chapter worker

The parent creates the run directory and stable output paths before launching the coordinator. The coordinator creates a chapter-specific directory for each Grok 4.6 worker. Every worker must receive an explicit artifact contract:

- output directory path;
- exact required filenames;
- expected schema/minimum parseability check for JSON/Markdown outputs;
- a `worker-manifest.json` listing each artifact, byte size, status, source range, and caveats;
- instruction that its chat response is status-only and never substitutes for artifacts.

At minimum, the coordinator’s draft bundle includes:

- `worker-manifest.json`;
- `chapter-map.json` and `chapter-map.md`;
- `excluded-ranges.json` and `excluded-ranges.md` for audio/video sources;
- `boundary-audit.md`;
- `chapter-boundary-review.json` and `.md`;
- one artifact bundle per chapter/segment;
- `whole-work-synthesis.md`;
- `draft-bundle.json` identifying proposed slugs, page drafts, citations, provenance, links, and unresolved issues.

Before the coordinator reads any chapter-worker output, it must verify artifact existence and parseability. Before the parent persists anything, it repeats the verification on the coordinator’s returned draft bundle:

```bash
test -s "$OUT/worker-manifest.json"
test -s "$OUT/chapter-map.json"
test -s "$OUT/chapter-map.md"
test -s "$OUT/boundary-audit.md"
test -s "$OUT/chapter-boundary-review.json"
test -s "$OUT/whole-work-synthesis.md"
test -s "$OUT/draft-bundle.json"
python3 -m json.tool "$OUT/worker-manifest.json" >/dev/null
python3 -m json.tool "$OUT/chapter-map.json" >/dev/null
python3 -m json.tool "$OUT/chapter-boundary-review.json" >/dev/null
python3 -m json.tool "$OUT/draft-bundle.json" >/dev/null
```

For podcast/video, also require `excluded-ranges.json`/`.md` and a filtered analysis transcript before any chapter worker starts. Sponsor or promotional content remains in raw artifacts but never enters chapter digest, synthesis, entity extraction, concept extraction, or downstream lenses unless Will explicitly requests an ad/marketing analysis.

#### Boundary review and recovery

The coordinator performs a separate boundary review before launching chapter workers. The reviewer must assess each inferred boundary for sentence/turn integrity, semantic coherence, transition preservation, chapter granularity, and ad-boundary safety; weak boundaries are fixed and re-reviewed before atomic notes begin.

If any chapter-worker artifact is missing, empty, malformed, out of range, or clearly fails its neutral-digest contract, mark that chapter `failed_artifact_contract`. The coordinator may retry the chapter once with a tighter prompt or ask the parent to repair it inline. Do not synthesize missing material as though it were covered; label any final partial digest explicitly. Never substitute a worker’s chat response for a validated artifact.

#### Assembly and parent handoff

The coordinator synthesizes only from validated chapter artifacts and returns the full draft bundle. The parent thread agent then handles the single-writer assembly and all durable operations:

- source-level index/synthesis and chapter pages;
- raw source/transcript/filtered-transcript/QA artifact upload and verification;
- entity links/backlinks after notability review;
- lint, `gbrain sync`, embedding, retrieval checks, scoped commit, and push.

After each validated chapter is durably saved, the parent sends a concise thread breadcrumb: `{x}/{y} — Chapter {x} saved: {short title}`. Do not expose worker logs, internal task metadata, or raw chapter output unless Will asks.

### Phase 8: File, link, sync

Before writing, run duplicate detection against **both** canonical GBrain and the watched brain filesystem. Search by exact title/episode/source URL and likely slug variants with `gbrain search`/`get`, then inspect filesystem candidates under likely filing roots. A DB search alone is insufficient: untracked or recently written files may exist on disk before indexing, and a broad semantic search may miss a competing package. If a competing package was produced through an unauthorized or invalid worker route, hash-pin a quarantine copy outside the Brain and preserve a manifest. When GBrain autopilot/watch is active, move the invalid files outside the watched repo **before** `gbrain delete`; deleting DB rows first can cause the watcher to re-import files that remain on disk. Verify both DB retrieval failure and disk absence before continuing.

File the digest family by primary subject according to `_brain-filing-rules.md`. Raw
artifacts belong in a `.raw/` sidecar next to the brain page they support as a
local organization/cache convention. For longform digests, the original
source/transcript usually supports the source-level `index.md`, so its sidecar
is `{primary-subject}/{source-slug}/.raw/`. Do not create per-chapter `.raw/`
folders unless there are genuinely chapter-specific raw artifacts.

Do **not** rely on `.raw/` placement itself to upload or preserve artifacts.
Register/upload artifacts explicitly:

- Use `gbrain files upload <file> --page <source-slug>` for transcript JSON/MD,
  filtered transcript, excluded-range files, chapter maps, and any small text
  artifact that must be preserved in the configured storage backend.
- Use `gbrain files upload-raw <file> --page <source-slug> --type <type>` for
  original media/large files when size/media routing is desired. Note that
  `upload-raw` keeps small text/PDF local/git-style and may not upload them.
- If `.raw/` is gitignored or db-only, a local file inside `.raw/` is not enough;
  verify there is a `files` table record or storage reference for every required
  provenance artifact.

A completed run writes multiple durable levels:

1. **Source-level index/synthesis page** — the canonical neutral digest, whole-work synthesis, source metadata, chapter list, links to raw artifacts, and optional downstream lens links.
2. **Chapter-level brain pages** — one page per chapter/semantic podcast chapter, containing the atomic neutral digest: summary, claims, chronology/career arc when relevant, stories/examples, frameworks, entities, quotes, uncertainty, and citations.
3. **Raw/provenance artifacts** — original source, raw transcript, filtered transcript for podcasts/video, excluded ad ranges when applicable, and chapter map.
4. **QA artifacts** — `boundary-audit.md` and a final review note with per-chapter
   synthesis/boundary scores and known gaps.

Use a coherent single-folder layout under the selected primary-subject location.
The `{source-slug}` is the durable podcast/interview/work slug, not an artifact
suffix; do **not** append `-longform-digest`, `-chapters`, or `-lenses` to the
folder name. For example, use `health/huberman-jeff-cavaliere/`, not
`health/huberman-jeff-cavaliere-longform-digest.md` plus sibling chapter/lens
folders.

Example shape, adapted to the actual filing target:

```text
{primary-subject}/{source-slug}/index.md
{primary-subject}/{source-slug}/chapters/01-{chapter-slug}.md
{primary-subject}/{source-slug}/chapters/02-{chapter-slug}.md
{primary-subject}/{source-slug}/chapters/INDEX.md
{primary-subject}/{source-slug}/apply-to-me.md              # downstream lens, when run
{primary-subject}/{source-slug}/strategic-reading.md        # downstream lens, when run
{primary-subject}/{source-slug}/concept-extraction.md       # downstream lens, when run
{primary-subject}/{source-slug}/how-this-is-relevant-to-will.md  # downstream lens, when run
{primary-subject}/{source-slug}/.raw/...        # raw sidecar for index.md/source-level artifacts
```

Keep chapters together under the single `chapters/` subfolder. Keep downstream
lens pages flat in the source folder beside `index.md`; do not create a separate
`lenses/` or `*-lenses/` subfolder unless Will explicitly asks for an exception.

A completed run includes:

- canonical source-level neutral digest/index page;
- chapter-level atomic digest pages;
- raw source/transcript artifacts in the source-level `.raw/` sidecar, explicitly uploaded/registered via `gbrain files upload` or `upload-raw` as appropriate;
- filtered analysis transcript for podcasts/video, explicitly uploaded/registered;
- `excluded-ranges.json`/`.md` for podcasts/video when applicable, explicitly uploaded/registered;
- chapter index linking every chapter page;
- boundary audit and final review artifacts preserved with the source-level raw/QA
  materials;
- entity backlinks for real people/companies with pages;
- downstream lens pages or sections, kept flat beside `index.md`, clearly marked as non-canonical transforms, and produced by default after the neutral digest unless Will explicitly asks for neutral-only/no-lens/narrower output;
- `gbrain sync --repo ~/brain` and usually `gbrain embed --stale` after writes.

## Output Format

Report back to the user with:

```text
Digest complete: {title}
- Mode(s): neutral[, apply-to-me, strategic]
- Chapters processed: {N}
- Chapter pages written: {N}
- Podcast/video excluded ad/promotional ranges: {N or n/a for books} ({artifact path if applicable})
- Main digest: {slug}
- Raw/transcript artifacts: {path or slug}
- Filtered analysis transcript: {path/storage reference or n/a for books}
- Storage verification: {files records / storage references confirmed}
- Entities linked: {N}
- Downstream lenses: {default bundle run, skipped by explicit override, or any remaining not yet run}
```

For audio/video/podcasts, include transcript artifact locations but do not paste
the full transcript in chat by default.

## Quality bar

- The neutral digest should let the user understand the work without reading or
  watching the whole thing.
- Atomic notes should preserve the local texture; whole-work synthesis should
  preserve the global shape.
- Podcasts must not become generic summaries. Important guest claims, turns,
  disagreements, examples, timestamped moments, and memorable quote pulls survive.
- Books must not become “chapter vibes.” Authorial structure, arguments,
  frameworks, stories, claims, and examples survive.
- Business/CEO interviews should preserve chronology, speaker attribution,
  source-claim status, career/company arc, advice versus anecdote, and claims needing verification.
- Joe Rogan-style interviews should preserve semantic topic chapters, returning
  threads, jokes/asides, speculation, medical/science claims, and what should
  not become durable knowledge.
- Application layers are useful because they are downstream, not because they
  contaminate the source reading.

## Anti-Patterns

- ❌ Personalizing during the canonical digest pass.
- ❌ Personalizing before the canonical neutral digest exists.
- ❌ Collapsing a 3-hour podcast or 500-page book into one model call.
- ❌ Accepting a subagent chat response as completion when required filesystem artifacts were not written and verified.
- ❌ Letting a worker dump transcript text into its final response instead of writing the contracted files to the output directory.
- ❌ Losing timestamps or speaker attribution for podcasts/video.
- ❌ Promoting manually chunked transcription as canonical when Will asked for single-job/full-file diarization context.
- ❌ Treating a generic ElevenLabs webhook as Scribe-ready without confirming `usage: Speech to Text`.
- ❌ Running podcast ad stripping on books by default.
- ❌ Synthesizing podcast sponsor reads, affiliate CTAs, supplement ads, or product pitches into the brain.
- ❌ Letting alpha-GPC-style supplement ads create concepts, company pages, health claims, or application notes by default.
- ❌ Treating jokes, speculation, guest anecdotes, host framing, or medical/scientific claims as verified fact.
- ❌ Extracting concepts without citations or notability.
- ❌ Writing raw transcripts directly into chat instead of preserving artifacts.
- ❌ Running `book-mirror` when the user asked for a neutral digest.

## Related skills

- `skills/media-ingest/SKILL.md` — shallow/standard media filing and transcript preservation.
- `skills/book-mirror/SKILL.md` — personalized two-column book application.
- `skills/strategic-reading/SKILL.md` — specific problem-lens reading.
- `skills/brain-pdf/SKILL.md` — render digest output as PDF.

## Notes on ElevenLabs Scribe

ElevenLabs’ speech-to-text API documents `timestamps_granularity`, where `word`
provides word-level timestamps and `character` provides character-level
timestamps per word. For this skill, use `word` as the default; character-level
timestamps are deliberately reserved for exceptional alignment/repair tasks.
The API also documents `diarize=true` to annotate which speaker is currently
talking, `num_speakers` to help predict who speaks when, and
`tag_audio_events=true` for audio events such as laughter. This satisfies the
pipeline’s normal need for timestamped citations and back-and-forth speaker
turns when Scribe is available.

For multi-hour files, async Scribe webhooks are the preferred robustness pattern
when a blocking SDK/request upload reaches server-side success but local clients
hang, time out, or fail to write the response body. The webhook path still uses a
single full-audio provider job, preserving global diarization context better than
operator-side chunking. The helper in
`scripts/scribe-webhook-artifacts.mjs` exists so the artifact conversion and
validation step is deterministic rather than rewritten from memory during every
longform run.
