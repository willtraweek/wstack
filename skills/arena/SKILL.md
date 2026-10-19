---
name: arena
version: 0.1.0
description: Compare isolated candidate artifacts against one brief and revision, obtain independent judgment, and verify a coherent synthesis. Use when materially different implementations, designs or drafts are worth producing and comparing.
triggers:
  - "arena this"
  - "compare isolated alternatives"
  - "run competing implementations"
  - "produce competing design candidates"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/arena
  notes: Owned candidate comparison with revision-bound artifacts and independent judgment; no fixed cast.
---

# Arena

Produce alternatives only when comparison can improve the requested artifact.
`architect` owns an architectural sketch; this skill owns candidate comparison.
An unattended panel of perspectives on a decision belongs to `auto-council`.
Do not launch either workflow merely to repeat the other's settled evidence.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery explicitly. Use `skills/conventions/delegation.md` for isolated child
briefs and `skills/conventions/models.md`: `implementer` for candidates and
`reviewer` for judgment, resolved through the live host catalog.

1. Freeze the common brief, allowed actions, required artifact and concrete
   success criteria. Record its identity with base/head SHAs, task-owned working
   changes and inputs. Give all arms the same acceptance constraints; keep any
   private judging notes separate. Choose enough materially useful arms for the
   question, with no standing cast or provider defaults.
2. Give each arm a separate host-native worktree when it writes code, or an
   isolated artifact directory for sketches. One writer owns each output.
   Follow [arm contract](references/arm-contract.md); independent arms see neither
   competing outputs nor a provisional synthesis. Account for shared ports,
   data, credentials and services as well as files.
3. Wait for terminal results before judging; retain task IDs. Dropouts and
   artifacts produced for the wrong brief or revision remain explicit gaps.
   Read each valid artifact and run an independent read-only judge against the
   same rubric and frozen artifacts. Hide candidate model identities from the
   judge when practical. Missing independent judgment makes the comparison
   provisional; a local read does not supply it.
4. Choose a base with evidence for each relevant criterion. Investigate disagreement
   with the judge. Incorporate only compatible improvements from other arms;
   record sources and rejected ideas. Convergence may need no graft. Divergence
   needs a clarified constraint only if the brief actually failed to specify one.
5. Verify the synthesized artifact in its actual final state. Candidate passes
   do not establish that the synthesis works. Preserve evidence tied to the
   final revision, scope and environment, with unresolved failures explicit.

Return the synthesis, brief/revision identity, actual candidate/judge models,
comparison rationale, grafts, verification and missing coverage. Return to the
caller without taking over its PR, implementation or release. If a throwaway
prototype is useful, load the single owned
[prototype reference](../architect/references/prototype.md) from the resolved pack;
remote publication exposes the same canonical bytes at
`references/shared-prototype.md` through the declaration's `source_path` mapping.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
Materialize content from `source_path` when present (otherwise `path`), publish
under `path`, and omit `source_path` from the v2 file payload. Read canonical
sources from this same checkout/revision; no second maintained copy is created.
