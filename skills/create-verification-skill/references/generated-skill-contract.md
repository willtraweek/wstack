# Generated verification contract

Write for an agent opening the target project cold. Use its established project
skill location, not a provider's personal root. Frontmatter names `verify-<area>`
and describes the actual surface and relevant-change cues; include project-required
version, mutation and invocation metadata. Use portable prose and capabilities,
with concrete bindings to tools that project actually exposes. Do not insert
wstack policy paths unless the target distributes them itself.

The generated skill must supply real, tested instructions for:

- **Launch:** build/install prerequisites, isolated data/ports/profiles, seed/auth,
  usable readiness and teardown. For short-lived CLIs, each drive can be its own
  session; no idle server is required. Check the boundaries of any dry-run mode
  rather than assuming its name guarantees no side effects.
- **Doctor:** confirm app/build identity, owned endpoint or process, required data
  and auth. Recheck after surprising behavior; a healthy process may still need
  a reset to a known UI state. Preserve human-owned sessions.
- **Drive:** exact existing harness invocations and stable semantic handles for
  user actions. Exercise real entry points with known preconditions, not internal
  state setters or invented endpoints. Keep mocks at established boundaries.
- **Evidence:** capture action and result, correctness expectations and relevant
  durable effects. CLI evidence includes command, stdout/stderr and exit status;
  service evidence includes request, response and side effects; UI evidence includes
  the action trace and meaningful visible/accessibility state. Bind evidence to
  revision, working state, environment, journey and entry point. Store proof outside
  disposable runtime data and verify it survives cleanup.
- **Cleanup:** terminate only owned processes by recorded identity; remove only
  owned fixture state. Clean failed iterations and preserve proof artifacts.
- **Discovery:** register through the repository's catalog/loader or scoped project
  guidance. Verify the loader resolves the intended skill path; name affected paths
  and behaviors so future relevant work can select it automatically. Do not edit
  personal provider roots or install schedules.

Keep a feature index and one recipe per useful journey. Each recipe states the
user goal, entry points, setup/preconditions, exact actions and observable result,
cleanup and known gaps. Seed a bounded relevant set and name remaining coverage.
The map tracks behavior; changing a broken expectation to “pass” is not maintenance.

Run the generated instructions end to end on at least one mapped real journey.
Record failed steps and prove corrections by rerunning them. If only a stand-in
environment is available, name its setup differences and uncovered real-target
steps. Unrun journeys and unverified discovery remain explicit; a written skill
without an executable successful journey is a draft.
