# Coordination and artifact recovery

Use shared `models.md` roles `source_analyst` for coordination and source/chapter analysis and
`reviewer` for a fresh boundary check; use `x_research` if the source needs actual
X access. Explicit task choices win. Read shared host/delegation guidance before
launching workers; do not embed a provider command or assume nested task routing.

For a substantial source, the parent coordinates directly or gives an isolated
researcher a read-only coordination brief. A coordinator may own acquisition
planning, ad quarantine, chapter map, boundary QA, artifact validation and neutral
synthesis, but never GBrain writes. Only delegate child lifecycle ownership when
the host can await those children before that coordinator exits; otherwise the
parent launches and waits for chapter tasks itself. Parent-only inline analysis
is a disclosed fallback when optional delegation is unavailable; never collapse
a multi-hour source into a single undifferentiated summary call.

Chapter work starts only after ad quarantine and boundary QA. Give each worker
its assigned filtered range, metadata and chapter context, neutral-analysis
contract, output directory and required files. No Will-context, new delegation,
GBrain writes, uploads, Git mutations or external contacts. Bound concurrency to
available capacity and resource limits; a source/chapter owns a stable task key
and handle. Do not duplicate active work because a tool response was late.

The parent creates stable staging paths outside the brain before dispatch. Every
artifact-producing worker must receive exact filenames and a machine-checkable
manifest, not just a request to return prose. The coordinator validates child
artifacts; the parent independently validates the returned bundle before filing.
For each manifest entry, verify the file exists, is nonempty/parseable, corresponds
to its stated source range and fulfills the neutral contract. The manifest lists
path, size, status, source range and caveats. Completion text alone proves none
of those properties. Inspect content and coverage as well as JSON syntax.

At minimum the complete bundle contains:

- `worker-manifest.json` and `draft-bundle.json`, with proposed slugs, full page
  drafts, citations, raw provenance, link proposals and unresolved issues;
- `chapter-map.json` and `.md`, `boundary-audit.md`,
  `chapter-boundary-review.json` and `.md`;
- one validated atomic note bundle per source chapter/semantic segment;
- `whole-work-synthesis.md`;
- for audio/video, raw timed transcript JSON/Markdown, `excluded-ranges.json`
  and `.md`, and the filtered `transcript.analysis.md` before chapter workers run.

Check that chapter ranges cover the substantive work without unexplained holes
or duplicate coverage. For a failed, empty, malformed, out-of-range or non-neutral
chapter, mark `failed_artifact_contract`. Retry once with a precise correction or
repair inline; if unresolved, return a labeled partial digest and identify missing
ranges. A prose status message never replaces a missing artifact. Synthesize
only after every claimed chapter's artifacts pass; never silently fill gaps.

Use the host's task handles and recovery mechanism, retaining source identity,
completed ranges and artifact paths in the owning task's existing trail. Do not
introduce a provider-specific queue or duplicate orchestration service. On resume,
revalidate source revision and artifacts before reusing them. The parent alone
assembles the final family and owns persistence and final delivery. A useful
chapter-save breadcrumb may report `{x}/{y} — Chapter {x} saved: {title}` only
after that chapter is durably saved; do not expose raw logs by default.
