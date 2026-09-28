# Changelog

All notable changes to this skillpack are documented here (Keep a Changelog format).

## [0.1.0] - 2026-09-28

### Added
- Initial skillpack, moved out of the private gbrain fork: longform-digest, ingestion-thread,
  adversarial-thinking, brain-deep-research, improve, teach, loop-me.
- `improve` now vendors Will's modernized fork (`willtraweek/improve@9362d23f`, v2.0.0) instead of
  `shadcn/improve@03369ee6d`; `references/audit-playbook.md` and `references/example-plan.md` dropped
  to match it.
- Routing evals for ingestion-thread, adversarial-thinking, brain-deep-research; a fifth loop-me intent.
- `scripts/sync-vendored-skills.ts` + `skills/_vendored.json` (vendoring tooling from the fork).

### Removed (not carried over from the fork)
- daily-household-report, ralph-loop, session-understanding-coach, grilling, writing-great-skills,
  resolving-merge-conflicts — no evidence of use; recoverable from `willtraweek/gbrain-private` history.
