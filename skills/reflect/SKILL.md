---
name: reflect
version: 0.1.0
description: Extract useful lessons from a conversation and separate observed failures, proposed changes, and accepted changes. Use for a session retrospective or to improve agent guidance from what happened; implementation of enforcement belongs to correct.
triggers:
  - "/reflect"
  - "reflect on this session"
  - "what should we learn from this conversation"
  - "review the lessons from this session"
  - "extract lessons for our agent guidance"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/reflect
  notes: Owned source-checked reflection without mandatory reviewers or automatic external backlog filing.
---

# Reflect

Return the useful lessons this conversation supports. An empty result is valid.
Do not turn every one-off or stylistic disagreement into a standing rule.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and the applicable transcript guidance in
`skills/conventions/hosts.md`; remote consumers use revision-bound delivered
references. Use the identified current transcript and supplied artifacts. Search
only relevant original passages when the visible conversation lacks evidence;
report when working from a digest instead of the original.

Examine judgment, tooling and missed alternatives where they help explain the
actual outcome. Separate symptoms from causes. Check a proposed lesson against
counterexamples, current guidance and any existing enforcement. A repeated memory
of one event is still one event; an assistant's self-critique is an observation,
not a human preference. No fixed reviewer panel is needed. Use supported scoped
delegation only when independent coverage earns its cost within task authority.

Classify each surviving finding:

- **Observation:** what happened, its source and effect, including uncertainty.
- **Proposed change:** the smallest scoped fix, destination, reason and supporting
  evidence. A new inferred preference remains inactive `Status: proposal`.
- **Accepted change:** the exact human instruction or deliberate edit establishing
  adoption, with source, scope and date; whether applied and what verified it.

Existing authority applies without another confirmation round. Apply already
authorized edits within scope; a request to reflect alone does not adopt inferred
rules or authorize changing shared instructions. Keep unaffected guidance intact.
A commit, agent-written summary or silence cannot move a proposal to accepted.

Route an enforceable supported failure to `correct` with the rule, evidence and
scope when implementation is authorized; otherwise describe the proposed repair.
Personal working-convention refresh belongs to `automate-me`, with its source
checks, rather than another copy of common policy. Task-specific skill changes
use the established portable authoring workflow. If recording a substantial
reflection, reuse `show-me-your-work`; do not create a second memory store.

Return observations, proposals, accepted/applied changes and dropped claims with
reasons and useful evidence links. Keep external backlog candidates in the reply
or existing authorized local trail. File tickets, publish to GBrain, or message
others only under explicit authority for those actions.
