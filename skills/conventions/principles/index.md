# Principles library

These are owned references, not public skills or a checklist for every task.
Load the relevant file when a decision needs that lens. A principle cannot widen
task scope, override a repository contract or grant external-action authority.
Resolve paths from the real skillpack root; remote consumers need the same
revision's delivered asset or a scoped capsule, not a guessed local path.

| Decision | Reference |
| --- | --- |
| Several repairs rely on the same uncertain premise | [Attack the premise](attack-the-premise.md) |
| Where to validate and adapt representations | [Boundary discipline](boundary-discipline.md) |
| Whether a rerunnable tool earns its cost | [Build the lever](build-the-lever.md) |
| How a recurring lesson should persist | [Encode lessons in structure](encode-lessons-in-structure.md) |
| Whether useful design alternatives remain | [Exhaust the design space](exhaust-the-design-space.md) |
| Which authorized result serves its users | [Experience first](experience-first.md) |
| Whether a measured number supports a claim | [Explain the number](explain-the-number.md) |
| Where a failure first becomes incorrect | [Fix root causes](fix-root-causes.md) |
| Which data and infrastructure the task needs | [Foundational thinking](foundational-thinking.md) |
| How to keep evidence usable in limited context | [Guard the context window](guard-the-context-window.md) |
| How much mechanism a solution needs | [Laziness protocol](laziness-protocol.md) |
| What happens after retries or partial execution | [Make operations idempotent](make-operations-idempotent.md) |
| How to finish a coordinated internal migration | [Migrate callers, then delete legacy APIs](migrate-callers-then-delete-legacy-apis.md) |
| What the reader must trace and remember | [Minimize reader load](minimize-reader-load.md) |
| Which domain concepts deserve a model | [Model the domain](model-the-domain.md) |
| Whether human input is actually needed now | [Never block on the human](never-block-on-the-human.md) |
| What may break between migration boundaries | [Outcome-oriented execution](outcome-oriented-execution.md) |
| What evidence establishes completion | [Prove it works](prove-it-works.md) |
| How a new requirement changes the design | [Redesign from first principles](redesign-from-first-principles.md) |
| What concurrent actors actually share | [Separate before serializing shared state](separate-before-serializing-shared-state.md) |
| Where intermediate verification belongs | [Sequence verifiable units](sequence-verifiable-units.md) |
| What complexity can safely be removed | [Subtract before you add](subtract-before-you-add.md) |
| Which tests survive a behavior-preserving refactor | [Test behavior, not implementation](test-behavior-not-implementation.md) |
| Which invariants a type actually establishes | [Type system discipline](type-system-discipline.md) |

## Provenance

Adapted by Will Traweek from Lauren Tan's MIT-licensed PStack at
[`75fabace38ce507ee044546eaca64167c8c1e21b`](https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills).
Each local filename maps to the upstream `principle-<filename>/SKILL.md`.
The exact mappings and owned comparison base are in `skills/_vendored.json`.
The upstream license is preserved in [LICENSE.md](LICENSE.md).
