# Visual targets and comparisons

Create-verification-skill owns this reference; maintenance reuses it. Apply it
only when the task has an agreed target or visual-regression requirement. Broader
visual QA may inspect hierarchy, spacing, responsive layout and interactions,
but cannot claim exact parity from an informal glance.

Before changing a visual implementation, identify the authoritative baseline,
states, viewport, device scale, fonts, browser/runtime, seeded data and capture
readiness. If no baseline exists, gather the agreed target; do not invent a parity
claim. Compare the same user state and surface under reproducible conditions.

Use the existing screenshot/image-diff harness. Hold acceptance thresholds and
allowed masks fixed before comparing. Exact parity requires zero unexplained
delta under the agreed setup; an approved tolerance proves only that tolerance.
Wait for deterministic readiness, account for animations/dynamic regions explicitly
and preserve raw before/after images plus diff and configuration.

Investigate unexpected deltas instead of changing baselines, masks or thresholds
to hide them. An intentionally changed target needs the task's existing authority
or a concrete unresolved target decision, with old evidence retained. Verification
maintenance reports product defects without editing the product. Exercise relevant
interactions too; matching pixels cannot prove persistence, keyboard flow or API
effects. Missing capture tooling or target environments remain named gaps.
