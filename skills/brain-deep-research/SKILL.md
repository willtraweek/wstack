---
name: brain-deep-research
version: 0.2.2
description: Research a question using GBrain context and current sources, producing a cited brief or report. Use for deep research, dossiers, and evidence-backed comparisons; save to GBrain when requested or already authorized.
triggers:
  - "deep research"
  - "research deeply"
  - "research dossier"
  - "research brief"
  - "brain-backed research"
mutating: true
writes_pages: true
writes_to:
  - research/
license: MIT
metadata:
  author: Will Traweek; investigation routing adapted from Lauren Tan
  upstream: https://github.com/cursor/plugins/blob/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/poteto-mode/playbooks/investigation.md
  notes: Owned research workflow. Broader research returns an answer; code explanation stays with how/why. No automatic implementation or publication.
---

# Brain Deep Research

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Answer the research question with a useful cited brief or substantive report.
A clear existing brief starts research immediately; ask only about material
unresolved purpose, scope or evidence requirements, with a recommendation.
For each clarifying question, provide a recommendation or default. No compulsory
interview or timer. The optional `scripts/brain-deep-research.mjs` emits a planning
scaffold, never evidence or authority to save.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path.

1. **Orient.** Use relevant GBrain context and supplied evidence before expanding
   outward. Resolve GBrain's installed identity/root or delivered assets through
   the host; load its brain-first/routing conventions when using it. Do not assume
   GBrain skills are sibling files in skillpack or assume `~/brain` is the target.
   If access is missing, disclose the missing context and continue useful public
   research within scope. A codebase mechanism/motivation question belongs to
   `how`; an X link with a question belongs to `look-at-this-tweet`; a supplied
   URL alone does not authorize filing to GBrain.
2. **Plan and research.** State the core questions, scope and useful source
   classes. Read [research standards](references/research.md). Use shared
   `models.md` role `researcher`, or `x_research` for needed X access; current task
   choices win. Delegate bounded source gathering when useful through shared
   `hosts.md` and `delegation.md`; the owner retains synthesis and delivery.
   Static primary-source retrieval is sufficient when it exposes the evidence;
   rendered, dynamic or authenticated evidence uses the host's browser.
3. **Synthesize.** Verify important citations and currentness, compare strongest
   competing explanations, and distinguish sourced facts, interpretation and
   speculation. Do not use `perplexity-research` as a substitute for final judgment.
   Optional external research tools or skills must be available through their
   installed identity; their absence does not force a model switch or stop other
   source gathering. Every durable factual claim needs inline provenance.
4. **Deliver and, when authorized, save.** Give the answer in chat with evidence,
   assumptions and uncertainties. If saving was requested or already authorized,
   read [filing and retrieval](references/persistence.md); otherwise return the
   report without a GBrain write. Research permission alone grants no publication,
   commit/push or bulk graph repair. Never call an unsaved draft filed.
5. **Present substantial work.** Read [reading copies](references/presentation.md)
   for a substantial report or a requested HTML/PDF artifact. Markdown is canonical;
   preserve its wording/provenance when rendering. Keep generated reading artifacts
   outside the brain repository. A brief answer needs no design phase.

Return the main findings and readable report, citations, any saved slug, optional
reading-copy path, actual verification and material gaps. Confirm that no render
artifacts remain in the brain repo. Missing optional tools
are limitations; an explicitly required unavailable model or source remains a
named gap under shared model/host policy.
