# TODOS — skill-registry

Implementation order from the design doc's Next Steps section (post-review architecture). Each step includes tests in the same commit/PR — no test-at-the-end phase.

**Effort-estimate reality check (added 2026-04-21 eng-review pass 2):** "evening-sized" = one focused session of ~2-4 hours. Steps 4, 5, 7, 8, 10, 11, and 15 are realistically 2+ sessions each once tests land. Budget 4-6 weeks of evenings, not 15.

## Pre-work

- [ ] Stand up Debian VM/container on Mac Studio. Install Postgres, Rust toolchain (stable 1.85+ — required by edition 2024), git.
- [ ] Create `skill_registry` Postgres database (dedicated, not shared).
- [ ] Configure ngrok with reserved domain.
- [ ] Verify GBrain config specifics: branch name (`main` vs `master`), `root` path (`skills/` or other). (GBrain is public — no deploy key needed.)

## Implementation (15 steps, each an evening)

- [ ] **Step 1 — Skeleton.** `cargo new skill-registry`, axum `/healthz` (unauth liveness, always 200), `/readyz` (checks `SELECT 1` on Postgres + stat on registry repo root, 503 on failure), Postgres connection via `sqlx`, config loading from TOML with `#[serde(deny_unknown_fields)]`, systemd unit. Tests: `/healthz` always 200; `/readyz` 200 when DB+repo healthy, 503 when either fails; config-loading unit tests for missing file, malformed TOML, unknown field, missing `database_url`, empty API key.

- [ ] **Step 2 — Repo layout + submodule config.** Initialize registry git repo. Add gstack + gbrain as submodules per config. `scan.rs` walks `upstream.root/*/SKILL.md`. Tests: fixture repo; scan identifies expected skills; non-skill files excluded.

- [ ] **Step 3 — Migrations.** Initial `sqlx` migrations: `tokens` (no `last_used_at` — derived from `requests`), `sessions`, `skills`, `skill_versions`, `requests` with index `(token_id, requested_at DESC)`, `skill_renames (old_skill_id, new_skill_id, detected_at)`, `webhook_deliveries (id UUID PRIMARY KEY, received_at)` for idempotency, `config_versions (id SERIAL, recorded_at, config_hash)` for change detection. Run on startup. Tests: `sqlx::test` applies from empty DB; idempotent re-run.

- [ ] **Step 4 — Startup reconciliation (pre-writer).** Runs BEFORE the writer's mpsc receiver starts. Gate: `git fsck --full` — abort startup with clear error if repo corrupt, do not reconcile. Also: `git submodule update --recursive --init` first so historical submodule commits are available locally (historical reconciliation needs them). Then: compare current config hash to last row in `config_versions`; if changed and no `--accept-config-change` flag, abort with clear diff. Walk registry `git log` forward from oldest reachable commit. For each commit: upsert `skills` + `skill_versions`; detect renames by tree-SHA match (old dir deleted + new dir added with matching tree SHA → insert `skill_renames` row, preserve `skills.id`). Orphan rule: `skill_versions` pointing at unreachable commits → hard-delete (rederivable). `skills` rows: NEVER hard-delete; tombstone only via explicit writer action. Tests: handcrafted fixture history → expected DB state; corrupt repo → abort with fsck error; config drift → abort with diff; rename detection produces `skill_renames` row + preserves skill_id. **Realistic effort: 2 evenings.**

- [ ] **Step 5 — Read-only HTTP API.** `GET /skills`, `/skills/{ns}/{name}`, `/skills/{ns}/{name}/files/{path}`, `/skills/{ns}/{name}@{version}`, `/skills/{ns}/{name}/versions`. `{version}` accepts BOTH full 40-char SHA (exact match) and 12-char short SHA (via `revparse_single`, 409 on ambiguous). Pin resolution = two-level walk (registry tree → submodule commit → blob). Scan-time safety: reject symlinks (log + skip), normalize paths (reject `..`, absolute, NFD vs NFC drift). Handlers use `repo.head().peel_to_commit()` → tree → blob for read path (immutable commit objects, not working dir). If skill is renamed: old path returns 301 to new path (via `skill_renames` table). Hardcoded bearer for bootstrap. Tests: each endpoint; 409 on synthetic ambiguous short SHA; 301 on rename; scan rejects symlinks; `..` paths rejected. **Realistic effort: 2 evenings.**

- [ ] **Step 6 — Token + session storage + auth.** Tokens (HMAC-SHA256 with pepper), 5s in-memory cache. No `last_used_at` column — derived via `SELECT max(requested_at) FROM requests WHERE token_id = ?`. Sessions table. `POST /login` → cookie with `HttpOnly; Secure; SameSite=Lax; Domain=<ngrok-host>`. Security headers middleware: `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`. Middleware accepts bearer OR cookie. Admin CLI for token create/revoke. Tests: CRUD via `sqlx::test`; revoke invalidates within 5s; cookie roundtrip; security headers present on all responses; session cookie has correct Domain. (Rate limits, failed-login throttling, audit log: v2.)

- [ ] **Step 7 — Single-writer task + shell-git imports.** Tokio mpsc, one consumer. Writer task panic = fail-fast (process exits, systemd restarts). Commit sequence shells out to `git` (not `git2::TreeBuilder`): guarded by `flock` on a sentinel file. For submodule pointer update: `git update-index --cacheinfo 160000,<sha>,<path>` → `git write-tree` → `git commit-tree` → `git update-ref refs/heads/main <new-commit>` → `git checkout HEAD -- .`. For proprietary subtree writes: `git add` + `git commit` + ref update, same flock. Handle `UpstreamSyncRequested`, `ProprietaryPublishRequested`, `TombstoneRequested`. Job coalescing: sync-for-same-namespace jobs dedup in the queue. Tests: kill-test between ref update and checkout (reconciliation re-runs checkout on next boot); flock contention (second writer blocks); proprietary write produces commit at HEAD; tombstone sets `skills.tombstoned_at`. **Realistic effort: 2-3 evenings.**

- [ ] **Step 8 — Submodule sync (cron + webhook).** `tokio::time::interval` for cron. `POST /webhook/github` with HMAC-SHA256 (`X-Hub-Signature-256`) verification + `X-GitHub-Delivery` UUID dedup against `webhook_deliveries` table (GitHub retries + replay protection). Tombstone detection via old-vs-new submodule tree diff: if a path disappears, writer posts `TombstoneRequested` for that skill. Tests: mock submodule upstream → cron updates; webhook with valid sig + new delivery ID → 202 queued; valid sig + replayed delivery ID → 202 no-op; bad sig → 403; unknown repo → 404; **pin-read of pre-tombstone version returns 200 + `X-Tombstoned: true` header (SOFTENED from 1A=A); latest-only read returns 410.** **Realistic effort: 2 evenings.**

- [ ] **Step 9 — Request logging + SSE events.** Middleware records requests. Writer broadcasts import events. `/events` SSE. Tests: SSE client sees event after triggered import.

- [ ] **Step 10 — Summarization pipeline.** Second mpsc + summarizer task. Haiku call, store result in `skill_versions.summary`. Config-flag off by default (blank `anthropic_api_key` short-circuits). Rate limit: max 1 req/sec. Tests: mock HTTP success → summary populated; mock 429/500 → NULL stored + log entry, next version retries; blank key → no call made; eval suite at `evals/summarizer/` (baseline comparison, prompt stability, edge inputs, failure handling). **Realistic effort: 2 evenings including eval harness.**

- [ ] **Step 11 — Dashboard v1 + login.** `askama` + htmx. Login page + cookie-auth middleware. Skill list with summary + last-used + request count. Tests: `insta` HTML snapshots; login flow integration.
    - Visual prototype scaffolded 2026-04-20: `templates/base.html`, `templates/index.html`, `static/base.css`, `static/main.js`, `static/pretext.js`. Content is fixture data marked `TODO(step-11)` — wire to handler structs when the axum routing lands. Source: `~/.gstack/projects/willtraweek-skill-registry/designs/dashboard-home-20260420/finalized.html`.

- [ ] **Step 12 — Skill detail + diff-to-previous.** Version timeline, unified `SKILL.md` diff, file-tree diff. Tests: snapshot test on known-input diff.

- [ ] **Step 13 — Token management page.** Create/revoke via UI. CSRF-protected (double-submit). Tests: lifecycle via UI; **token value displayed exactly once on create — navigate away, navigate back, plaintext NOT shown (only prefix + label) (CRITICAL security invariant)**; revoke via UI propagates to API within 5s; missing CSRF on create/revoke → 403.

- [ ] **Step 14 — Tombstone UI.** Dashboard section for tombstoned skills. Tests: snapshot with tombstoned fixture.

- [ ] **Step 15 — Polish + proprietary CLI.** `skill-registry publish <scratch-dir>` + IPC socket at `/run/skill-registry/control.sock`. Server-rendered sparklines. Recent activity feed. End-to-end smoke test from MacBook Pro to ngrok. Tests: e2e publish + fetch across ngrok.
    - Activity-feed visual prototype scaffolded 2026-04-20: `templates/activity.html` + activity section appended to `static/base.css` (`.title-row`, `.readout--6`, `.filter-row`/`.filter-group`/`.filter-chip`, `.teletype-col-labels`, `.teletype--feed`, `.teletype-footer`, `.t-token`, `.t-path .ver`, `.t-dur.slow|.open`, `.visually-hidden`). Content is fixture data marked `TODO(step-15)` — wire to `ActivityPage` / `ActivityStats` + event iterator when the `/activity` handler lands (events from the step-9 SSE stream). Source: `~/.gstack/projects/willtraweek-skill-registry/designs/activity-feed-20260420/finalized.html`.

## Operational

- [ ] Install pre-commit hook (`scripts/pre-commit` → `.git/hooks/pre-commit` via `core.hooksPath = scripts/git-hooks`) as part of `scripts/install.sh`. Hook rejects `skills/**` edits unless `SKILL_REGISTRY_WRITE=1` is set. **Explicitly: this is a developer-ergonomics guardrail, not a security control** — `--no-verify` and `SKILL_REGISTRY_WRITE=1` bypass it. The real enforcement is that the service is the only process running writes in production.
- [ ] Document first-run setup: config.toml example, token bootstrap (`skill-registry token create`), ngrok tunnel, systemd enable. Document the `--accept-config-change` flag for upstream root/namespace/branch rotations.
- [ ] Set up backup strategy: Debian → external offsite (B2/S3 via restic or similar). Nightly pipeline: `git fetch --all --prune-tags` on each submodule (maximize upstream object retention) → snapshot `.git/` + `.git/modules/` + Postgres dump → push to offsite. Note: backup preserves only what has been fetched; if an upstream force-pushes and deletes the commit before the next backup fetch runs, the pre-force-push object is lost. Acceptable risk for v1 (upstreams are benign).
- [ ] **Disaster recovery drill (quarterly).** Spin up a fresh VM from latest backup, verify: service boots, `/readyz` passes, pinned reads against a set of known SHAs return expected content, tombstoned skills render 410 on latest-only reads, dashboard renders without errors. If any step fails, fix root cause before next drill.
- [ ] **Requests table retention.** Nightly scheduled task (tokio job): `DELETE FROM requests WHERE requested_at < now() - INTERVAL '90 days'`. Daily rollup table `request_rollups (skill_id, day, count)` populated via `INSERT ... ON CONFLICT` nightly before the delete. Dashboard sparklines read from the rollup for historical data, raw table for current-day. Added: 2026-04-21.

## Deferred to v2 (reference only)

See design doc's "Deferred to v2" section. No work here until v1 is done.
