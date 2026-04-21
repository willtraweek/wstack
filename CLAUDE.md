# CLAUDE.md — skill-registry

## Project

A Rust service (`axum` + `sqlx` + `askama` + `htmx`) that serves Claude Code skill definitions from git repos to AI coding agents over HTTP. Single-writer architecture with a Tokio mpsc queue and git2 TreeBuilder for commits. Server-rendered dashboard for browsing skills, version timelines, diffs, token management, tombstones, and live request activity.

See `TODOS.md` for the 15-step implementation plan.

## Design System

**Always read `DESIGN.md` before making any visual or UI decisions.** All font choices, colors, spacing, and aesthetic direction are defined there. Do not deviate without explicit user approval. In QA mode, flag any code that doesn't match DESIGN.md.

Key constraints:
- Dark-only for v1 (`#0F1A17` bg, `#D7DED3` text, `#B3C6A6` primary, `#F7C663` warning)
- Typography: PP Neue Montreal (display + body), Berkeley Mono (identifiers only)
- No glow/bloom, no gradients, no shadows, no bubble radius, no info-blue
- Hierarchy rule: **mono for identity (skill names, SHAs, tokens), proportional tabular-nums for magnitude (counts, timestamps, durations)**
- Persistent 1px phosphor sparkline strip at viewport bottom on every page

## Skill routing

When the user's request matches an available skill, ALWAYS invoke it using the Skill tool as your FIRST action. Do NOT answer directly, do NOT use other tools first. The skill has specialized workflows that produce better results than ad-hoc answers.

Key routing rules:
- Product ideas, "is this worth building", brainstorming → invoke office-hours
- Bugs, errors, "why is this broken", 500 errors → invoke investigate
- Ship, deploy, push, create PR → invoke ship
- QA, test the site, find bugs → invoke qa
- Code review, check my diff → invoke review
- Update docs after shipping → invoke document-release
- Weekly retro → invoke retro
- Design system, brand → invoke design-consultation
- Visual audit, design polish → invoke design-review
- Architecture review → invoke plan-eng-review
- Save progress, checkpoint, resume → invoke checkpoint
- Code quality, health check → invoke health
