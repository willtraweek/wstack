# GBrain remote delivery

Local filesystem registration (`mcp.skills_dir` plus `mcp.publish_skills=true`)
serves the catalog and entrypoint prose. It does **not** package sibling assets or
declare revision-bound dependencies. A remote client cannot resolve a local
Markdown path. GBrain v2 shared-skill publication is the existing delivery path:

1. Use `skills/wstack/references/gbrain-files.json` as the `files` declaration.
   `node "<skillpack-root>/skills/wstack/scripts/publication.mjs"` emits the
   `name` and complete `files` payload with content from this checkout, without
   publishing or writing state. Each file uses GBrain's existing `file_class`,
   `audience`, `media_type` and `depends_on` fields. Convention files are allowed
   under `skills/conventions/`; there is no conventions skill/catalog entry.
2. An authorized publisher uses the existing v2 publication operation with its
   source/pack identity, request ID, policy and expected revision. The emitted
   payload alone is **not** authority or a complete publication request. Do not
   widen publication policy, enable v2, or publish as a side effect of routing.
   Shared convention changes must remain consistent across every dependent skill;
   GBrain's publication code reconciles those closures at the canonical source.
3. Consumers discover with `list_skills({schema_version:2})`, then `get_skill`
   with the returned `qualified_id`, `revision`, and `schema_version:2`.
   Require `delivery: "complete"` and usable requirements. Retrieve needed files
   through `get_skill_asset` using that **same qualified ID and revision**, decode
   its declared encoding and verify its SHA-256. Never read the moving head for
   an asset belonging to an older skill body. Preserve the revision in child briefs.

The entrypoint declares all policy, model, host, delegation, delivery and routing
assets it needs. Detailed references can still be loaded conditionally. Deliberate
local preferences/configuration are private machine state, not published assets;
the parent supplies applicable scoped overrides explicitly to remote children.
Leaf skills published later must declare their own convention closure; adding
dependencies to wstack does not silently fix every existing leaf.

If v2 is rejected or assets are missing/prose-only, report that exact gap and use
a supplied inline capsule for a child, or continue an independently usable leaf
contract. Do not claim common policy loaded from an inaccessible sibling path.
Do not silently downgrade a failed v2 request to another revision or stale local
registration. Verify a configured remote knowledge lookup separately: knowledge
retrieval does not demonstrate skill dependency delivery.

Read-only inspection on 2026-10-18 found `mcp.skills_dir` set to
`/Users/willtraweek/skillpack/skills`, and `mcp.publish_skills=true`. The README's
Consumers section documents this filesystem path. Inspected GBrain sources:
`src/core/shared-skills/manifest.ts` validates `depends_on` and the conventions
allowance; `catalog.ts` requires an exact revision for assets; `publication.ts`
handles complete bundles and shared dependents. Filesystem delivery cannot carry
this closure. A read-only `gbrain skills --schema-version 2 --limit 1 --json` query
succeeded with `schema_version: 2` and an empty `skills` list. No published wstack
bundle was available to test. Publication and no-checkout retrieval need a separate
live probe; this change makes no GBrain configuration or publication writes.
