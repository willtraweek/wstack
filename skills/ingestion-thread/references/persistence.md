# Parent persistence, verification and recovery

Only the parent writes. Use the resolved target's installed GBrain workflow and
current CLI/MCP schemas; never assume a local command or filesystem is available
to a remote consumer. Pin brain/source across reads, writes and retrieval checks.
Existing ingestion intent authorizes the requested saves, without another generic
approval. It does not authorize changing routing/configuration or publishing to
another audience.

1. Validate the returned artifact, proposed deterministic slugs and complete
   Markdown. Check source scope, primary-subject filing, factual inline citations
   and material uncertainty. `sources/` is for genuine raw material feeding pages,
   not every web article. Preserve existing useful content on duplicate/enrichment.
2. Preserve originals and required media/transcript artifacts. Explicitly register
   or upload raw files using the target's storage workflow, and verify each storage
   reference/files record. A staging path or ignored `.raw/` file alone is not
   proof. Retain the provenance relationship to its page.
3. Apply the inspected drafts through canonical GBrain writes. Add only forward
   links/backlinks that improve retrieval or synthesis; keep their rationale.
   Entity pages must pass notability. Do not let weak thematic similarity create
   a web of irrelevant links.
4. Run appropriate lint and citation/link checks, sync, stale embedding, exact
   slug retrieval and a meaningful semantic query, then check backlinks. Inspect
   the saved content, not just command exit status. Scope repairs to this ingest.
   If indexing lags or a check is unavailable, distinguish saved from verified.
5. Will's configured brain repo is the established ingestion workflow: after
   meaningful writes, commit only scoped changed paths, push to its configured
   remote and verify the remote contains that commit. Invocation authorizes these
   filing steps unless Will says "don't save" or requests a draft only. If the
   target has no remote, report that limit rather than claiming remote completion.
   Do not create a PR or publish to another audience; other external actions
   require their own authority.

Preserve per-link outcomes and the same idempotency keys on recovery. Re-read
saved content and current storage/index status before replaying partial writes;
avoid duplicate pages/uploads. Repair only missing steps. A worker draft is not
a filed page, and a failed sync/push is not a completed one. Return completed vs
blocked items with enough evidence for a precise retry. Keep raw worker logs and
internal orchestration details out of the final two-sentence discovery summary.
