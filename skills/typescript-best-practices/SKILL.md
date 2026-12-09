---
name: typescript-best-practices
version: 0.1.1
description: Improve TypeScript models, signatures and validation so their guarantees match runtime behavior. Use when designing TS or TSX types, separating transport and domain models, or replacing unsafe assertions and invalid state combinations.
triggers:
  - "/typescript-best-practices"
  - "tighten these TypeScript types"
  - "review the TypeScript model"
  - "separate transport and domain types"
  - "replace these unsafe assertions"
  - "model this state in TypeScript"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/typescript-best-practices
  notes: Owned type guidance with validated durations, bounded indexing, explicit domain conversion and scoped assertions.
---

# TypeScript best practices

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery rather than guessing an installed path.

Use this lens on the requested files or design. Match advisory versus editing
intent. Follow the repository's compiler settings, existing schemas and naming;
do not add a dependency or rewrite every type because a `.ts` file is open.

- Model actual variants with a discriminated union instead of boolean and optional
  fields that allow contradictory states. Check exhaustiveness where handling
  every variant is part of the contract.
- Treat unparsed external input as `unknown`. Reuse the repository's runtime
  schema system when available, deriving transport types from authoritative
  schemas. Convert validated transport data into named domain concepts where
  representation or semantics differ; generated wire types do not automatically
  make good business interfaces.
- Validate at actual trust or lifecycle boundaries. Persistence, internal queues
  and authorization changes can introduce new boundaries. Do not remove a valid
  check merely because both functions live in the same process.
- Brand primitives when mixing them would be a meaningful error. A guard or
  constructor must establish the claimed invariant. Type annotations, `as` and
  `satisfies` do not validate runtime data. A small private assertion can express a
  proved invariant or library limitation; explain the proof and test its boundary
  rather than scattering unchecked assertions across callers.
- Use the simplest total signature. Keep an array when empty is valid; return
  `undefined` when absence is part of the result. A nonempty tuple proves index
  zero, not an arbitrary numeric index. Readonly types prevent mutation through
  that reference, not through all aliases.
- Constructive modeling needs real guarantees: pairs encode grouping, but a
  plain numeric duration still accepts negative values, infinity and `NaN`.
  Validate those constraints where required, and separately check arithmetic
  overflow and valid dates when computing a range's end.
- Use `satisfies` to check assignability without replacing an expression's inferred
  type. Prefer inference and existing authoritative types when they express the
  same domain concept; avoid coupling a domain API to a transport type just to
  eliminate a small interface. Object arguments help when positional values are
  easy to confuse; follow existing APIs where order is already clear.

Read [patterns.md](references/patterns.md) for the duration, array-index and
transport/domain examples. For boundary or invariant decisions, load the relevant
owned references [type system discipline](../conventions/principles/type-system-discipline.md)
and [boundary discipline](../conventions/principles/boundary-discipline.md).

Verify changed types with the actual compiler and meaningful boundary cases.
Compiler success proves assignability under those settings; runtime checks and
behavior tests establish data and operational guarantees. Return the change or
advice, guarantees established, checks and any remaining limitation.
