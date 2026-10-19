# Migrate callers, then delete legacy APIs

For a coordinated internal change, inventory callers, move them to the new
contract, verify the migration and remove the obsolete API in the same planned
wave. Avoid leaving permanent compatibility layers for callers you control and
can migrate together. Update tests around the new behavior rather than preserving
private implementation details.

This does not authorize breaking public consumers or backward-compatibility
promises. Check published APIs, deployed versions, stored data and clients outside
the repository before declaring the migration coordinated. Real compatibility
requirements may need versioning, staged rollout or an adapter with an explicit
retirement condition. Respect the task's branch ownership and migration boundaries;
report unknown consumers instead of treating a local search as proof of absence.

Adapted from Lauren Tan's PStack `principle-migrate-callers-then-delete-legacy-apis`; see [provenance](index.md#provenance).
