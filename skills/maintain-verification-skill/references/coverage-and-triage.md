# Coverage and triage

Identify the maintained skill and its owned harness files before editing. A shared
product test utility is outside this role unless it is explicitly owned by the
verification skill; report needed changes to its owner.

Affected mode starts from the relevant diff and journey map. Trace direct behavior
and shared prerequisites (startup, auth, navigation, data, selectors and harness
helpers) to all affected entry points. Include new user-visible paths supported
by concrete source evidence. State why excluded journeys are unaffected. When the
impact cannot be bounded reliably, broaden coverage or report the uncertainty.

Full audit reads every mapped feature against source, checks the index for missing
or duplicate/dead entries, searches for unrepresented surfaces and drives every
feature. It need not assign a worker per file: source reading can be partitioned
when useful; one coordinator drives a shared instance. Report actual feature and
entry-point coverage rather than converting a single convenient path into a pass
for every path listed in the map.

Classify findings against intended behavior from requirements, stable contracts
and supported change evidence:

- Intentional behavior changed; recipe stale: correct the recipe and re-drive.
- Behavior works; harness cannot observe/drive it: repair the owned harness and
  re-drive all affected recipes. Document actual helper invocations.
- Expected behavior broken: preserve the expectation and report a product defect
  with reproduction/evidence. Do not edit product code or redefine success.
- Prerequisite/tool/environment unavailable: record attempted path, exact missing
  condition and unverified scope. “Unreachable” does not mean behavior passed.

Clean failed iterations without removing evidence. Retry corrected verification
steps when a useful change was made; unchanged capability failures do not improve
with repetition. Before handoff inspect the diff for edits outside verification
ownership and verify the effective project registration still resolves this skill.
An affected pass can be clean within its stated scope; a full audit with missing
required journeys is blocked. Keep product findings and unverified paths explicit
in every outcome, even when documentation corrections succeeded.
