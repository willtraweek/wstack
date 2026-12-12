# Compare interfaces

Use when materially different interfaces could satisfy the known requirements.
Reuse settled choices; an obvious local design does not need a contest.

State actual callers, required invariants, dependencies and representative usage.
Sketch distinct alternatives, such as a minimal operation, a caller-oriented
workflow or an adapter boundary. For broad exploration, `architect` owns the
exercise; this reference supplies the comparison vocabulary.

Compare what callers must learn, what knowledge stays hidden, how change remains
local, failure behavior, compatibility and useful test surfaces. Show a usage
example for each serious option and recommend one with the decisive tradeoff.
A hybrid earns its place only if it improves those properties.

Independent designs can help when useful and authorized. Follow the shared
`skills/conventions/delegation.md` and `models.md`; give each child the same
contracts plus a distinct design question, and ask for read-only recommendations.
Use the shared latest `gpt-astra` default (`skills/conventions/models.toml`); no
fixed worker count or additional user confirmation is required. Return scoped
advice to the caller rather than starting a competing implementation.
