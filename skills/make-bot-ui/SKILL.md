---
name: make-bot-ui
version: 0.1.0
description: Build a page or dashboard whose controls send structured actions to a bot through a server-side webhook adapter. Use when a custom bot UI is requested, with credentials kept on the server and network exposure limited to the task's authorization.
triggers:
  - "/make-bot-ui"
  - "build a bot UI"
  - "make a bot dashboard"
  - "buttons that wake my bot"
  - "webhook control panel"
  - "page that sends actions to my bot"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/make-bot-ui
  notes: Host-neutral browser/server/webhook pattern; no assumed bot product, credential API, auth headers or network exposure.
---

# Make a bot UI

Build controls the user clicks, a server that validates their structured action,
and a webhook receiver that treats the payload as data. The server owns the
credential and delivery; the browser receives neither the secret nor raw upstream
errors that might contain it.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery rather than guessing an installed path.

1. Establish the requested actions, existing bot/webhook contract and deployment
   target from the task and repository. Discover actual host automation,
   credential, browser and hosting capabilities. Reuse an existing receiver or
   create one only within the task's authorization. If a capability is missing,
   build a local adapter and mock receiver, and report the exact remaining setup.
2. Define a small allowlisted action schema with field types and limits. Validate
   it at the UI server and receiver. Render payload text safely and keep external
   data separate from agent instructions. The receiver maps known actions to its
   own authorized behavior; a webhook cannot grant arbitrary tool or shell access.
3. Use the host's secure credential store or established server configuration.
   Discover the real protocol's URL and authentication scheme from its contract;
   do not invent headers or ask for a secret in chat. Keep credentials out of
   browser bundles, URLs, source control, logs and screenshots. Missing credential
   access leaves live delivery unverified; a mock still supports useful work.
4. Implement a same-origin browser action endpoint and a server-side webhook
   adapter. Follow [boundaries.md](references/boundaries.md) for request validation,
   local access, credential handling, exposure and delivery failures. Bind locally
   by default. Broader network access needs actual authorization; selecting this
   skill does not authorize a tunnel, public listener, account change or installation.
5. Verify the browser interaction, accepted and rejected payloads, upstream failure
   behavior and absence of secrets in browser responses. Use the host browser
   capabilities and a mock first. With live credentials and authority, send a
   receiver-documented harmless probe. An HTTP acceptance response proves receipt,
   not completion of the bot action; verify the promised outcome separately.

Return the working page/server, how to run it, configured access boundary, checks
and any missing live setup or outcome verification. Do not call a local mock a
live integration. Preserve an existing caller's scope and hand the result back.

Load `skills/conventions/principles/boundary-discipline.md` for adapter decisions
or `make-operations-idempotent.md` when retries or delivery reconciliation matter.
