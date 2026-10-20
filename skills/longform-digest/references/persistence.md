# Authorized filing, storage and retrieval

Read GBrain's installed brain-routing, quality and `_brain-filing-rules.md`
resources from its resolved identity/root or delivered assets, not assumed
skillpack siblings. Pin the target brain/source across writes and verification.
Missing write routing leaves validated local artifacts and a precise blocker.

Before writing, detect duplicates in both canonical GBrain and the configured
watched filesystem, using URL/title/episode and likely slug variants. A broad
semantic query alone can miss unindexed or untracked candidates. Inspect competing
packages and preserve useful originals. An invalid package does not authorize
moving or deleting it: propose a scoped quarantine/replacement when needed. If
replacement is already authorized, preserve a hash-pinned quarantine manifest
outside watched roots and coordinate watcher/database ordering so deleted rows
cannot immediately be reimported. Verify the intended replacement in both disk
and retrieval state. Never destroy a competing artifact merely because it used
a different worker route.

File the digest family by primary subject according to the resolved GBrain filing rules. Raw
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
   boundary dispositions, evidence and known gaps.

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
- `gbrain sync --repo <resolved-brain-repo>` and usually `gbrain embed --stale` after writes.


Run lint and citation/link checks, sync and stale embedding in the pinned target,
then verify exact source/chapter slug retrieval, relevant semantic retrieval and
substantive backlinks. Read saved content and confirm registered raw-storage
references; local `.raw/` presence alone is insufficient. Report indexing lag or
unavailable checks as incomplete verification. Will's configured brain repo is
the established digest workflow: after meaningful writes, commit only scoped
changed paths, push to its configured remote and verify the remote contains that
commit. Invocation authorizes these filing steps unless Will says "don't save"
or requests a draft only. If the target has no remote, report that limit. Do not
create a PR, publish to another audience or repair unrelated brain state; those
actions need their own authority.
