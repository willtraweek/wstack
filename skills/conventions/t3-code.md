# T3 Code bindings

Verified against the live MCP catalog on 2026-10-18; the visual binding was
verified by schema inspection on 2026-10-19. Prefixes may be normalized
(for example `mcp__t3_code__delegate_task`); use the exposed name and schema.
Presence/schema inspection is not an end-to-end execution claim.

| Operation | Binding and boundary |
| --- | --- |
| Discover providers/models | `orchestrator_capabilities({})` returns the current thread ID as `parentThreadId`, provider instance IDs, configured custom models, option IDs and capability restrictions. Resolve [model roles](models.md) against this live catalog. |
| Delegate | Prefer native same-provider delegation only when it supports the chosen model. Otherwise use `delegate_task`, including for same-provider custom models, cross-provider work or explicitly T3-owned children. Supply the scoped [capsule](delegation.md), `target.providerInstanceId`, `target.model` and supported options. |
| Isolate | `delegate_task` with `isolation: "worktree"` starts at the parent's local commit and runs project setup. Uncommitted changes are not copied. Omitted isolation shares the checkout: assign separate writers/outputs explicitly. |
| Track/cancel | Retain each `taskId`; use `task_status` when needed mid-turn and `task_cancel` to stop it. Dispatch asynchronously and end the turn for completion events; never poll. A wait timeout does not cancel work; never respawn just because it timed out. Each independent review round uses a new `delegate_task` call and distinct `clientRequestId`, stable on retries of that round. |
| Ask | Use the active provider's native question tool if exposed, or plain text. Pending-question list/read/respond tools answer existing requests; they do not create a new user question. Do not ask again for an already settled decision. |
| Schedule | `schedule_task` creates persistent work only when requested. Pass a structured schedule object (for example `{ "type": "interval", "everyMs": 3600000 }`), retain `scheduledTaskId`, and report `nextRunAt`. Use `update_scheduled_task`/`delete_scheduled_task` for the existing schedule; do not implement a polling daemon. |
| Link PRs | `link_pull_request({url})` immediately after creating or starting work on each PR, including every stack layer. `list_thread_pull_requests` audits links before handoff. Forge writes do not register PRs automatically. Report linking failures honestly. |
| Watch/unwatch PRs | Parent calls `watch_pull_request` (`until: "merged"` when the run merges the PR, such as `ship` or `full-send`; `until: "checks"` when handing off unmerged), then ends its turn for events instead of polling or starting another watcher. Handle existing feedback before watching. Children return PR state to the parent; they cannot own the watch. Use `pull_request_merge` with `expectedHeadSha` when merging. Call `unwatch_pull_request` before handing back so the thread returns to the user's inbox. |
| Hand off a long ship, full-send or full-stop run | After writing both `.context` files and calling `unwatch_pull_request`, call `t3_thread_launch` with `workspaceStrategy: {"type": "existing_worktree", "worktreePath": ..., "branch": ...}` and a `message` naming the run (ship, full-send or full-stop), the PR, the handoff count and the two context files. The new thread links the PR, reads its current state and handles existing feedback first, then watches it while checks or reviews are pending. Retain the returned thread ID; after an ambiguous launch error, check `t3_thread_list` before retrying. |
| Own transcript | Use `t3_thread_read` with the verified current `threadId` and bounded pagination (`afterPosition`, then `nextPosition`). Recover truncated items via `itemId`/`textOffset`. Filter to the identified run and relevant inherited task context; do not browse unrelated threads for a current-run trail. IDs come from the host, not guessed paths or newest timestamps. |
| Browser | First `preview_status`; if no automation tab is attached, `preview_open`. Then `preview_navigate`, `preview_snapshot`, and focused locator-based tools. Read a human-controlled tab with snapshots; interact only with an agent-owned or unclaimed tab. Use a profile ID only from status. |
| Show a visual | Use a self-contained HTML document for a diagram, chart, table or mockup that says more than prose. `html_preview({html})` renders it in T3's headless browser and returns a PNG screenshot, `contentHeight` and console output. Check it, then use `html_render({html, title, height})` to show the finished page inline above the final reply; `height` is 80–2000 pixels. Use inline style and script; local absolute image paths are inlined and T3 injects theme CSS variables. This binding does not provide an editable diagram file or image export. |

T3 exposes no thread environment variable to child processes. Obtain this run's
current thread ID from `orchestrator_capabilities({}).parentThreadId` when needed.
Use that verified ID for scoped own-thread reads; read children's RESULT files,
not transcripts. Do not infer identities from filesystem timestamps. Mutable
orchestrator state stays in the two `.context` files, not the shared run helper.

`t3_thread_launch` and `create_threads` create ordinary top-level conversations,
only for an explicit request for separate/new conversations or a ship, full-send or
full-stop handoff under the shared policy. They are not child
delegation. A returned `childThreadId` is backing storage: do not send another
review round to it through `t3_thread_send`. A launch has no retry key; retain its
thread ID and inspect existing threads after an ambiguous error before retrying.

When MCP attachment is lazy, make one bounded direct capability call before
declaring T3 absent. If tools are absent and the host supplies `T3_ACP_MCP_NODE`,
its documented `acp-mcp-call` transport is a supported fallback; do not substitute
an arbitrary shell-launched agent. Respect the caller's runtime permissions.

If the preview is initially closed, open it before switching browser systems.
Switch when tools are absent, opening explicitly reports unsupported/unavailable,
the user/project workflow names another system, or the same step fails twice on
an open tab. Quote the raw error and use an available supported browser. A failed
verification still needs real evidence or an honest missing-coverage result.
