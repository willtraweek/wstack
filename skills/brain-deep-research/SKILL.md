---
name: brain-deep-research
version: 0.1.0
description: Clarification-first deep research workflow that uses brain context, optional Perplexity/web research, citations, saves a detailed Markdown report into the brain, and renders a beautiful Willipedia/Wikiwand-style HTML reading copy, with PDF optional only when the renderer can preserve the design. Use when the user asks for deep research, a research brief, a research dossier, or a topic-specific Markdown/HTML/PDF report that should live in the brain.
triggers:
  - "deep research"
  - "research deeply"
  - "research dossier"
  - "research brief"
  - "brain-backed research"
tools:
  - search
  - query
  - get_page
  - put_page
mutating: true
writes_pages: true
writes_to:
  - research/
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# brain-deep-research

> **Convention:** see [conventions/brain-first.md](../conventions/brain-first.md).

## Contract

Produce a durable, cited Markdown research report after a short clarification phase. Do not skip the clarification phase unless the user has already supplied enough constraints or explicitly asks the agent to proceed on assumptions.

The report must be answer-shaped around the user's goal, saved into the brain as Markdown only, rendered into a beautiful HTML reading copy outside the brain repo, and returned in chat in readable form. The Markdown remains the source of truth; HTML is the primary polished reading copy. PDF is optional/secondary and should only be shipped when it preserves the design rather than becoming ugly or whitespace-heavy.

**Brain repo invariant:** outside explicitly sanctioned raw-storage areas, the brain repo should contain ingested `.md` brain pages only. Do not leave `.html`, `.pdf`, scripts, screenshots, or generated render artifacts inside `~/brain`. Store reading-copy artifacts in the agent workspace, managed media/artifacts directory, or another non-brain output path, and link/report that path.

## Phase 1: Intake and orientation

1. Identify the topic and likely domain: historical/economic, medical/scientific, business/investing, technical, personal/project, or general.
2. Run brain-first lookup before external research when the topic may already exist in the brain.
3. Use `scripts/brain-deep-research.mjs "<topic>"` when useful to generate a deterministic question scaffold and default research plan.
4. Optional light orientation is allowed before asking questions, but do not let orientation become the research phase.

## Phase 2: Clarifying questions, 2-5 minutes max

Ask 3-6 concise questions. Favor fewer questions when the topic is narrow.

Cover the dimensions that matter:

- Desired use: learning, decision support, writing, investing, medical discussion, technical implementation, etc.
- Scope boundaries: timeframe, geography, mechanisms, actors, adjacent debates, inclusions/exclusions.
- Output shape: executive brief, deep dossier, chronology, literature review, practical protocol, opposing-views memo.
- Evidence standard: primary sources, academic papers, trials, official data, reputable journalism, market data, expert commentary.
- Risk posture and sensitivities:
  - **Medical/legal/financial caution:** assume the relevant expertise and professional oversight are present. Do not add boilerplate such as "discuss with your clinician/lawyer/advisor." Instead, separate evidence from interpretation, state regulatory/safety constraints plainly, and label limits of the evidence.
  - **Privacy:** assume reports are private or for very trusted readers. Include relevant private brain context, names, deal terms, and personal details by default. Redact only when Sir asks for a public/external version or specifies redactions.
  - **User naming in brain artifacts:** in Markdown pages, reports, HTML reading copies, and other durable GBrain artifacts, refer to the user as **Will**, not “Sir”. Reserve “Sir” for direct chat/address and operational notes.
  - **Uncertainty tolerance:** informed speculation is welcome when useful, but label it explicitly as speculation, inference, or hypothesis.

For each clarifying question, provide a recommendation or default. Do not ask open-ended questions alone. Use the pattern: `Question — Recommendation/default: <recommended choice and why>`. Example: `What evidence standard should govern? Recommendation/default: primary sources plus high-quality secondary synthesis; for medical topics, separate animal/preclinical evidence from human clinical evidence, state safety/regulatory constraints, and avoid boilerplate professional-advice disclaimers.`

If the user does not answer but wants progress, proceed using the stated recommendations/defaults and note them in `Scope and Assumptions`.

## Phase 3: Research plan and minion handoff

Before deep work, create a compact plan:

- Core questions to answer.
- User answers plus the recommended defaults being assumed.
- Existing brain context to preserve or challenge.
- Source classes to consult.
- Whether `perplexity-research` should be chained.
- Expected filing path.
- HTML reading-copy expectations, optional PDF expectations, and font/style notes.
- Browser-use/browser-harness requirements for live source inspection.
- Gemma4 subagent-minion execution details.

After the 2-5 minute clarification phase, dispatch the deep research + Markdown brain-page write + HTML render outside the brain repo, plus optional PDF render only if suitable and also outside the brain repo, as a non-blocking minion/subagent job by default. Read and follow `skills/minion-orchestrator/SKILL.md` for the handoff. The chat thread should receive a concise handoff acknowledgement with the job/session identifier and expected deliverables, then later receive the completed Markdown brain path, HTML output path, and any acceptable PDF path when the minion finishes.

Default execution lane for the research worker:

- Use a **Gemma4 subagent minion** by default: local Ollama model `gemma4:26b-mlx-bf16` unless Sir specifies another Gemma4 target.
- Give the worker browser access through **browser-use/browser-harness**, not merely static `web_fetch` extraction, when web research is involved. The worker should be able to open pages, inspect rendered content, follow source trails, and capture URLs/titles/dates for citations.
- If Gemma4, the minion queue, or browser-use/browser-harness is unavailable, do not silently substitute another model/tool. Report the blocker and recommend the smallest fallback: usually `codex exec --oss --local-provider ollama` pointed at Gemma4, or native OpenClaw subagent with browser-harness, only with Sir's approval.

Keep final synthesis single-writer inside the Gemma4 minion job. Use additional subagents only for bounded source gathering or review when useful.

## Phase 4: Chain `perplexity-research` when useful

Read `skills/perplexity-research/SKILL.md` and use it when the task benefits from current web synthesis or freshness deltas against existing brain context, especially for:

- Current-state checks.
- Entity enrichment.
- Company, market, deal, or monitoring research.
- Fast multi-source web synthesis with citations.

Do not use `perplexity-research` as a substitute for final judgment. Its output is an input to the final report. Verify important citations and separate what is new from what the brain already knew.

Use other source paths when better suited:

- Academic/medical claims: prefer primary literature and chain `academic-verify` when appropriate.
- Simple URL extraction: use `web_fetch` or direct source fetch.
- Brain-only questions: use `gbrain query` / `gbrain search`.

## Phase 5: Deep research

Research in layers:

1. Brain-first lookup: existing pages, prior notes, related entities.
2. Primary/high-authority sources.
3. Secondary synthesis and expert interpretation.
4. Contrarian or critical sources.
5. Currentness checks for mutable facts.

Capture source title, URL or slug, author/publisher, date, and access context. Prefer fewer strong sources over many weak ones.

For medical, legal, or financial topics, distinguish evidence from interpretation, state safety/regulatory constraints plainly, and avoid boilerplate professional-advice disclaimers. Assume expert oversight is present unless Sir says otherwise.

## Phase 6: Write the report

Default filing target is `research/<topic-slug>.md` unless the resolver or filing rules select a more specific home. Avoid dumping into inbox unless routing remains genuinely uncertain. The brain repo write must be a single properly-frontmattered Markdown brain page unless the research naturally requires multiple Markdown pages.

Default structure:

```markdown
---
title: "<Title>"
type: research
date: YYYY-MM-DD
---

# <Title>

## Executive Summary

## Key Takeaways

## Scope and Assumptions

## Background / Context

## Main Analysis

## Evidence and Source Notes

## Open Questions / Uncertainties

## Practical Implications

## Further Reading
```

Every durable factual claim needs inline provenance, but the finished report should not dump full URLs inline. Use short inline source keys such as `[S01]`, `[S02]`, or `[Source: S01]` at paragraph/bullet-cluster level, then add a `Source Registry` / `References` section that maps each key to the full title, URL/slug, publisher, date, and access context. Full URLs belong in the registry, not repeated throughout the prose.

Maintain links/backlinks for known people, companies, concepts, projects, or existing pages when appropriate. Before considering the report complete, force a backlink/link pass: identify likely existing brain pages for major entities/concepts, add explicit `[[wikilinks]]` where they improve navigation, then run link extraction and backlink repair checks so the report joins the graph rather than sitting as an isolated document.

## Phase 7: Verify and sync the Markdown source

Before rendering:

1. Inspect the saved Markdown for structure, citations, formatting, and obvious gaps.
2. Force possible backlinking:
   - Search/query the brain for the report's major entities, concepts, projects, companies, people, and prior notes.
   - Add explicit `[[wikilinks]]` to high-confidence existing pages where useful; do not invent links to pages that do not exist unless creating a justified new Markdown page.
   - Run `gbrain extract links --source fs --dir <brain-repo> --type research` or a narrower equivalent when available.
   - Run `gbrain check-backlinks fix --dir <brain-repo> --dry-run`; if the changes are safe and expected, run the non-dry-run fix, otherwise report the blocker.
3. Run the smallest meaningful check available: targeted test, `gbrain lint <saved-page>`, `gbrain doctor --json`, `gbrain stats`, or citation/link check.
4. Run `gbrain sync --repo <brain-repo>` after meaningful writes.
5. Usually run `gbrain embed --stale` unless blocked or explicitly deferred.

## Phase 8: Render a beautiful HTML reading copy, PDF only if it survives design review

The source brain page remains canonical. The primary polished artifact is a self-contained HTML reading copy because it preserves Willipedia/Wikiwand design better than the current PDF path. Render PDF only when the output is visually acceptable after inspection; otherwise deliver Markdown + HTML and state that PDF is deferred.

Render the HTML with a Willipedia/Wikiwand-style reading-room aesthetic grounded in these project references:

- `~/brain/projects/willtraweek-Willipedia/willtraweek-willtraweek_gbrain-wiki-design-20260420-203735.md`
- `~/brain/projects/willtraweek-Willipedia/designs/design-system-20260421-005800/fonts/specimen.html`
- `~/brain/concepts/flexoki.md`

Design direction:

- **Mood:** warm paper, bistre/near-black ink, subtle rules, restrained oxblood accents.
- **Body typography:** start with Source Serif 4, Fraunces, EB Garamond, Iowan Old Style, or Charter. Ask Sir before locking a long-term house face if the choice matters for the deliverable.
- **Display typography:** prefer Fraunces or Source Serif 4 Display-style headings for a carved, editorial feel.
- **Mono typography:** use Berkeley Mono from `/Users/willtraweek/.openclaw/workspace-clawdius-maximus/fonts/mono/` for code blocks, command transcripts, data snippets, and citation/debug blocks. Available faces: `BerkeleyMono-Regular.otf`, `BerkeleyMono-Bold.otf`, `BerkeleyMono-Oblique.otf`, `BerkeleyMono-Bold-Oblique.otf`.
- **HTML layout:** responsive article shell, readable max-width, warm paper background, restrained section furniture, sticky/side table of contents only if it helps, and no ornamental whitespace.
- **PDF layout if rendered:** prefer dense-but-readable report layout over ornamental whitespace: roughly 0.55–0.70in margins on Letter, no cover by default, no standalone TOC by default, line-height around 1.42–1.55, running headers/page numbers only if they do not consume too much space.
- **Citations:** use compact citation keys inline (`[S01]` / superscript-style markers) and put full source strings in the registry/endnotes. Never render long raw URLs in every paragraph.
- **TOC:** include only where it improves reading. In HTML, a tasteful sidebar/sticky reader aid is welcome; in PDF, avoid a standalone whitespace page unless Sir explicitly wants a formal document.

If the current `brain-pdf` renderer cannot support the desired style, deliver the Markdown + HTML and report the PDF limitation clearly rather than silently shipping an ugly or whitespace-heavy PDF.

## Phase 9: Deliver in chat

Return:

1. Saved brain Markdown path.
2. HTML reading-copy path or attached HTML from outside the brain repo.
3. PDF path only if rendered, visually acceptable, and stored outside the brain repo.
4. Verification performed and result, including backlink/link extraction status and confirmation that no non-Markdown render artifacts were left in the brain repo.
5. The full Markdown report or a readable channel-safe equivalent.

## Output Format

A completed run reports:

1. Saved brain path.
2. Attached/rendered HTML reading copy.
3. Optional PDF only if visually acceptable.
4. Verification performed and result, including backlink/link extraction status.
5. The full Markdown report or a readable channel-safe equivalent.

## Quality Bar

The artifact is successful when it is cited, uncertainty-aware, filed for retrieval, and immediately useful to the user's stated purpose.

## Anti-Patterns

- Skipping the 2-5 minute clarification phase when the scope is under-specified.
- Saving generated HTML, PDF, scripts, screenshots, or render artifacts inside the brain repo.
- Shipping PDF as the primary polished artifact when the HTML rendering is better.
- Leaving the final research page isolated without citations, wikilinks, backlink checks, or sync/embed follow-through.
- Substituting weak web summaries for source-backed synthesis.
