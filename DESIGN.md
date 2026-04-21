# Design System — skill-registry

## Product Context

- **What this is:** A Rust service (axum + sqlx + askama + htmx) that serves Claude Code skill definitions (SKILL.md files + referenced resources) from git repos to AI coding agents over HTTP, with a server-rendered dashboard for browsing skills, inspecting version timelines + unified diffs, managing bearer tokens, tracking tombstoned skills, and watching a live request activity feed.
- **Who it's for:** Solo operator (willtraweek). Runs on a Debian VM on a Mac Studio, tunneled via ngrok. Low stakes audience, high standards for craft.
- **Space/industry:** Developer infrastructure / package registry. Category peers: crates.io, docs.rs, sr.ht, internal skill/plugin registries.
- **Project type:** Server-rendered admin dashboard with a small public read API surface. Not a SPA. Not a marketing site.

## Aesthetic Direction

- **Direction:** *Instrument panel at anchor* — a cold-leaning operational telemetry surface. A radar console on the bridge of a research vessel at 3am. Quiet, precise, phosphorescent. The product feels *alive* without raising its voice.
- **Decoration level:** *Intentional-invisible* — no illustrations, no gradients, no decorative shadows, no glow/bloom. The only "decoration" is typographic: hairline rules, small-caps section labels, tabular alignment, the persistent 1px sparkline strip at the foot of the viewport. Decoration that serves reading is invisible decoration.
- **Mood:** Operational. Quiet confidence. The first reaction should be "oh — this is listening." A user who cares about their tools should feel this is a tool that respects them back.
- **Posture (user's own words):** *"When you walk into a man's garage and it's spotless, you know he's a professional with his tools."* Polish lives in details, never in flourish.
- **Reference sites reviewed:** Linear (polish), Vercel (monochrome discipline), docs.rs (functional density), man.sr.ht (trust-the-reader), Railway (what NOT to do — atmospheric overdesign), are.na (considered minimalism).
- **Signature moves:**
  1. Persistent 1px phosphor sparkline strip at viewport bottom (request rate, last 60 min) — always visible, the "heartbeat."
  2. Asymmetric poster-wall hero on home + detail pages — left: oversized title block, right: live ledger.
  3. Ledger tables, not card grids. Archival-exact, not modular-disposable.
  4. Data hierarchy: **Berkeley Mono for identifiers** (things you copy/paste: skill names, SHAs, token prefixes, paths), **proportional tabular-nums for magnitude** (counts, durations, timestamps).

## Typography

Dev tools converge on Inter. This one does not.

- **Display (page titles, big headers, statement type):** **PP Neue Montreal** — grotesque, free for personal use (~$40 commercial). Uppercase + wide-tracked for page titles. Its voice is "serious institution" without the New York Times cliché. Mandatory uppercase: 0.08em letter-spacing.
- **Body / UI / H3-H5:** **PP Neue Montreal** — same family, regular weight, 15px base. Pairs with itself; zero fuss.
- **Identifiers (skill names, SHAs, tokens, file paths, version strings, CLI output, code, diffs):** **Berkeley Mono** (US Graphics Company, $75 personal license) — a sharp, high-grid mono designed for reading code and data. Professional-tools coded (Zed, Warp, some Raycast). Its numerals are the reason it's on this list. Use for *identity* — things the reader might copy/paste.
- **Magnitude (counts, durations, timestamps in tables):** **PP Neue Montreal** with `font-variant-numeric: tabular-nums` — NOT mono. This is the critical hierarchy rule: mono reads as "this is a thing," proportional tabular reads as "this is a value you're scanning." Blanket-mono flattens the hierarchy.
- **Small-caps labels:** PP Neue Montreal, 11px, uppercase, 0.12em letter-spacing, muted color — for section headers, column headers, navigation groups.

### Loading strategy

Self-host. No Google Fonts / external CDN tracking.
- PP Neue Montreal: purchase + host under `/static/fonts/`, serve as `woff2`.
- Berkeley Mono: purchase from US Graphics, host under `/static/fonts/`, serve as `woff2`.

`@font-face` declarations in one CSS file. No FOUT tolerated — `font-display: swap` is ok on internal admin; ship with `font-display: block` if load is fast (self-hosted from same origin should be <50ms).

### Scale (1.200 ratio, base 16px)

```
11px  micro        — small-caps labels, column headers
13px  caption      — metadata, muted annotations, sparkline labels
15px  body         — default UI body
18px  emphasized   — primary skill row, stat readout values
24px  h5           — subsection headers
32px  h4           — page subheads
42px  h3           — skill identifier on detail pages (Berkeley Mono)
56px  h2           — section hero titles
72px  h1           — page title / poster-wall display (uppercase grotesk)
```

### Data-voice rules

1. A skill name (`gstack/ship`) is Berkeley Mono.
2. A count of requests (`1,847`) is proportional tabular-nums.
3. A version SHA (`7f3a2c9`) is Berkeley Mono.
4. A timestamp in a table (`17:42:03`) is proportional tabular-nums.
5. A timestamp in a raw log row (teletype) is Berkeley Mono (because the whole row is fixed-width).
6. A scope chip (`read, write`) is PP Neue Montreal small-caps.

## Color

**Dark-only** for v1. Light-mode deferred. If light becomes a requirement later, the "warm paper workshop" palette explored during consultation (`#F8F6F0` bg, `#1A1815` ink, `#B85C38` terracotta, Instrument Serif display) is the documented starting point — saved at `~/.gstack/projects/willtraweek-skill-registry/designs/design-system-20260420/warm/`.

Values are grounded in the approved mockup (`cold-A.png`). Extracted values preferred over briefed values where the generator's call landed softer and more matte.

| Role | Token | Hex | Usage |
|---|---|---|---|
| Background | `--bg` | `#0F1A17` | page background (warm near-black, faint green undertone) |
| Surface | `--surface` | `#141F1B` | cards, panels, side rails |
| Raised | `--raised` | `#1F2826` | hover states, modals, active row highlight (no shadow) |
| Text primary | `--text` | `#D7DED3` | body text, headings (bone — warm, NOT pure white) |
| Text muted | `--text-muted` | `#8B9A93` | secondary text, captions, metadata |
| Text dim | `--text-dim` | `#5A6661` | tertiary text, disabled states |
| Rule / border | `--rule` | `#1F2826` | 1px borders (nearly invisible; hierarchy from proportion not from line weight) |
| Rule strong | `--rule-strong` | `#2C3732` | 1px borders where emphasis is needed (table header underlines) |
| **Primary / LIVE / HEAD** | `--primary` | `#B3C6A6` | current-version marker, LIVE chip, active nav, primary CTA, sparkline |
| **Warning / tombstone** | `--warning` | `#F7C663` | sodium amber — tombstoned skills, revoked tokens, slow-latency flags |
| Error | `--error` | `#D66B5A` | 5xx status, delete actions, destructive confirms |
| Success | `--success` | `#B3C6A6` | same as primary (success is not its own color — aliveness IS success) |
| Info | `--info` | `#8B9A93` | same as muted text (there is no info-blue; anything noteworthy deserves primary or nothing) |

### Usage rules

1. **Phosphor is flat color.** No glow, no bloom, no box-shadow with mint. The temptation will be constant. Resist it.
2. **Primary is rare.** Used for: LIVE chip, HEAD version dot, active nav link, primary submit button, sparkline stroke. Nothing else. A page should have ~2-5 phosphor tokens visible at once, never 20.
3. **Status chips have no background fill.** Use colored text + a hairline left border (2px) in the chip color. Solid-fill chips are SaaS convention — we don't do that here.
4. **No developer-blue.** No info blue. If something is noteworthy it's either primary (alive) or muted (reference).

## Spacing

4px base unit. Scale: `2 4 8 12 16 20 24 32 40 48 64 80 96 128`.

Density: **comfortable-compact.** Denser than SaaS marketing, airier than git log. Reference: table rows have 12px vertical padding (not 8, not 16).

## Layout

- **Approach:** *Grid-disciplined dashboard with asymmetric hero on high-level pages.* Ledger layouts for every list. Poster-wall composition for the home and skill-detail pages specifically.
- **Grid:** 12-column, 24px gutters at ≥1024px. Below that: single column with no gutter changes.
- **Max content width:** 1280px for list/dashboard views. 960px for detail pages with long-form content (SKILL.md previews, diffs). 68-72ch for prose blocks inside a detail page.
- **Border radius scale:**
  - `2px` — hairline borders, chip borders, inputs
  - `4px` — default (cards, table corners, minor surfaces)
  - `6px` — buttons
  - **Never** — bubble radius / pill radius / full-round. Bubble UI is a category tell we don't match.
- **Elevation:** no shadows. Hierarchy comes from background variation (`--bg` → `--surface` → `--raised`) plus hairline borders. A shadow would be a tell of "this was designed by someone who reached for Material."

### Canonical page compositions

1. **Home / Dashboard** (`GET /`):
   - Poster-wall hero: left 55% = big title + stat readout row + short tagline. Right 45% = live activity ledger (teletype, latest at top).
   - Below hero: skill index as ledger table. Columns: Skill Name (Berkeley Mono) | Summary (body italic, muted) | Last Used | Requests (tabular-nums right-aligned) | Status chip. Hairline rule between rows, 12px vertical padding.
   - Persistent 1px phosphor sparkline strip fixed to viewport bottom.

2. **Skill detail** (`GET /skills/:ns/:name`):
   - Breadcrumb top-left in small-caps: `HOME / GSTACK / ship`. LIVE chip top-right.
   - Skill identifier in Berkeley Mono at 42px display.
   - Left panel (30%): metadata (namespace, owner, created, updated, request count, current version, SHA, upstream repo).
   - Main content (70%): Version timeline (chronological rail, every row: version | SHA | relative date | commit message) + Unified diff viewer below (full-width, hairline dividers, +/- lines tinted text only — no background fills).

3. **Token management** (`GET /admin/tokens`):
   - Big uppercase grotesk title. Short editorial body paragraph explaining the trust model.
   - Active tokens ledger: Name | Prefix | Created | Last Used | Scopes | Actions (`REVOKE` as text button, not colored until hover).
   - Revoked rows have `--warning` left-border + muted row text.
   - Create form below with hairline-bordered inputs.

4. **Activity feed** (`GET /activity`):
   - Title + LIVE chip + stat readout row (6 stats, small-caps labels).
   - Filter row: METHOD | STATUS | SKILL chips.
   - Full-width teletype column — entire row in Berkeley Mono, fixed-width. Latest row highlighted with 2px phosphor left border only.
   - Persistent sparkline strip fixed to viewport bottom.

## Motion

*Minimal-functional.* Only transitions that aid comprehension.

- Button hover: 120ms ease-out, color change only (no transform, no shadow)
- Nav/link hover: 120ms ease-out on underline + color
- htmx content swap: 150ms opacity fade on swap target (prevents flash of content jumping into place)
- Sparkline updates: new data slides left at 600ms linear, no easing flourish
- No scroll animations, no parallax, no hover transforms, no entrance animations, no loading spinners with personality
- Loading state for htmx: muted text "loading…" in tabular-nums (three dots that don't animate — count them yourself, they're not a show)

## Decoration — affirmative "yes" rules

These are the things we *do* use decoratively, because they earn their keep:

1. **Hairline rules** — 1px `--rule` between table rows, between major sections. The dominant visual separator.
2. **Small-caps letter-spaced labels** — section headers, column headers, nav groups. Reads as "workshop logbook chapter marker."
3. **Tabular-nums everywhere numbers live in columns.** Enforced via CSS, not just hoped for.
4. **Hanging punctuation in prose blocks.** Where rendering allows.
5. **Persistent live sparkline strip.** The only "chrome" in the entire app that's allowed to be always-on.
6. **2px left border as the status signal.** Not backgrounds, not dots, not icons.

## Decisions Log

| Date | Decision | Rationale |
|---|---|---|
| 2026-04-20 | Initial design system created | `/design-consultation` skill. Product context gathered, 7 reference dashboards researched (crates.io, docs.rs, Linear, Vercel, Fly, Railway, are.na, man.sr.ht). |
| 2026-04-20 | Cold/dark-only direction chosen over warm/light | User picked cold-A from 4-variant comparison board (2 warm + 2 cold). Cold suits "tech-forward operational dashboard." Warm palette saved for a future project. |
| 2026-04-20 | Outside voices consulted (Codex + Claude subagent) | Codex proposed warm "museum-grade workshop" direction (validated primary direction, rejected vs. cold). Subagent pushed cold "instrument panel at anchor" (won). Both contributed: ledger tables not cards (Codex), git-history-as-hero (Codex), mono-for-identity-not-magnitude rule (subagent), persistent sparkline heartbeat (subagent). Audio-tick idea rejected as novelty. |
| 2026-04-20 | Berkeley Mono chosen for identifiers ($75 license) | User approved the spend. Commit Mono was the free alternative but Berkeley's numerals and tight grid better match the operational aesthetic. |
| 2026-04-20 | PP Neue Montreal for display + body | Free for personal, ~$40 commercial. Grotesk institutional voice. Rejected Inter (convergent slop), Space Grotesk (convergent slop), Söhne (paid, ~$200+). |
| 2026-04-20 | Dark-only for v1, light-mode deferred | The palette was designed for dark. Going dual-mode doubles surface area for v1 without clear value (solo user, server dashboard). The warm palette explored in consultation is archived for future reuse. |
| 2026-04-20 | Design system validated across 4 screens | Home (cold-A), skill detail, token mgmt, activity feed. Artifacts at `~/.gstack/projects/willtraweek-skill-registry/designs/design-system-20260420/`. |

## Anti-patterns — things this dashboard explicitly does not do

1. No purple gradients anywhere. Anywhere.
2. No 3-column icon-in-colored-bubble feature grid.
3. No centered-everything hero blocks.
4. No `system-ui` fallback as primary font. If Berkeley Mono or PP Neue Montreal fails to load, we accept the fallback stack is visibly worse.
5. No phosphor glow / box-shadow / filter: drop-shadow anywhere. Flat color only.
6. No full-round bubble radius.
7. No "Built for X" / "Designed for Y" marketing copy.
8. No loading spinners, no progress animations, no entrance animations.
9. No solid-fill status chips.
10. No info-blue, developer-blue, or any blue. The palette is ink + phosphor + amber + bone.

## Implementation notes for v1

- CSS: a single `base.css` with `:root` custom properties from the color table, plus component classes. No Tailwind. No PostCSS. htmx-rendered partials inherit cleanly.
- Font loading: `@font-face` block at top of `base.css`, self-hosted from `/static/fonts/`.
- Tabular-nums: apply `font-variant-numeric: tabular-nums` to `td`, `.stat-value`, `.metric`, `.timestamp` classes globally.
- Sparkline: server-rendered SVG. Update via htmx poll or SSE. Do NOT use JS charting lib — a sparkline is ~20 lines of path math.
- No JS framework. The htmx + server-rendered approach is doctrinally aligned with the aesthetic ("nothing wasted").
