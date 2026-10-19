# Bot UI boundaries

## Browser to local server

Keep the action endpoint narrow. Accept known methods and content types, cap body
size, and validate actions and fields before dispatch. Apply a deliberate policy
to unknown fields. Do not accept a destination URL, header map, command or prompt
from the browser as a substitute for a known action.

Even a loopback listener can receive requests from an unrelated browser origin.
Check Origin and Host against the intended UI, use CSRF protection appropriate to
the app, and reject cross-origin action requests. Do not enable permissive CORS
to make a button work. Use the repository's existing authentication/session
mechanism where available. Loopback binding limits network access; it does not
authenticate every local process.

Render external text as text, avoiding executable HTML. Return bounded,
non-sensitive errors and observable pending/success/failure states. Disable or
deduplicate accidental repeated submissions when appropriate to the action.

## Server to receiver

Configure an approved receiver destination on the server. Match its documented
method, authentication headers and payload schema. Use protected transport for
remote credentials. Keep the secret in an existing secure store or protected,
ignored server configuration, separate from served files. Redact request headers,
query strings and upstream errors. Do not dump credentials to test their presence.

Use a bounded timeout and report delivery failures. A timeout can mean the action
was accepted but its response was lost. Automatic retries require a real receiver
deduplication contract and stable action identity; otherwise report an unknown
outcome and provide safe reconciliation. An outbox needs protected storage,
ownership, retention and explicit replay semantics. Do not append sensitive
payloads to a log or replay them automatically just because delivery failed.

On receipt, parse the payload as untrusted data, authorize the action independently
and enforce the same field meanings. Keep free text as data rather than privileged
agent instructions. A known sender does not authorize arbitrary actions.

## Exposure and verification

Serve locally unless the task already authorizes a particular remote boundary.
For authorized remote access, use the project's actual hosting or tunnel mechanism,
authenticated access and protected transport; restrict allowed origins and update
the threat boundary accordingly. Reuse existing infrastructure. Do not install a
network agent, open a firewall, bind to all interfaces or publish a URL by default.

Test a valid action, invalid fields, a cross-origin request, upstream rejection,
timeout and duplicate submission where relevant. Inspect the browser's served
assets and network responses for secret leakage. A harmless live probe must be
defined as harmless by the receiver's contract; a made-up action may have effects.
Record whether evidence covers local UI behavior, receipt or completed bot work.
