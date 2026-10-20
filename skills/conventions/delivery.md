# GBrain remote delivery

Local filesystem registration (`mcp.skills_dir` plus `mcp.publish_skills=true`)
serves the catalog and entrypoint prose. It does **not** package sibling assets or
declare revision-bound dependencies. A remote client cannot resolve a local
Markdown path. GBrain v2 shared-skill publication is the existing delivery path:

1. Each skill has a generated `references/gbrain-files.json` declaration.
   From the resolved pack root, run `node skills/wstack/scripts/publication.mjs --write` after changing loaded assets; `--check` reports stale declarations.
   `node skills/wstack/scripts/publication.mjs <skill-name>` emits the `name` and
   complete v2 `files` payload without publishing or writing state. Omit the name
   for wstack. The read-only improve submodule's declaration lives outside it at
   `skills/wstack/references/publication/improve.json`.
   Declarations inventory the skill's runtime files and follow its concrete
   convention/reference links; routing fixtures, tests and generated declarations
   are excluded. Conditional files are delivered without requiring eager loading.
   File fields are GBrain's `file_class`, `audience`, `media_type` and `depends_on`.
   Shared conventions are allowed under `skills/conventions/`; they are no skill.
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
Every leaf's declaration includes its own closure; adding a dependency to
wstack alone does not fix another leaf.

GBrain rejects raw sibling-skill asset paths. For an asset loaded by another
skill, replace its canonical `skills/` prefix with
`skills/<consumer>/references/shared/` to find the published alias. The generated
declaration records its canonical input as local-only `source_path`.
The publisher reads those canonical bytes and strips `source_path` before sending
any API payload. Consumers resolve a sibling file through that deterministic alias
at the same qualified ID/revision. Interpret relative links inside aliased prose
against its canonical source path, then use the same alias rule. The underlying
file is maintained once; there is no copied source or API extension.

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
