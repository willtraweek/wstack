---
name: wizard
version: 1.1.1
description: "Generate a guided script for setup or cutover steps that require human access or judgment. Use for manual dashboard, credential, or provisioning steps after the agent has completed what it can."
triggers:
  - "make me a setup wizard"
  - "walk me through setting up"
  - "write a wizard for"
  - "script the manual steps"
  - "guide me through the dashboard setup"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/engineering/wizard
  notes: "Copies template.sh; never hand-edit the library above the STAGES marker."
---

# Wizard

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Adapted from Matt Pocock's interactive setup template.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Prepare a runnable guided script for the steps that actually require the human's
account access or judgment. Complete the authorized agent-executable work first:
inspect existing config and CI references, resolve commands and destinations,
prepare files and checks, and perform supported reversible setup. Missing access
can leave one manual stage without stopping independent preparation.

## Prepare before handoff

1. Reuse the known goal, scope and credentials policy. Inspect example/config names
   and workflows without printing secret values. Determine each remaining stage's
   source, destination, secret/public status, prerequisites and success check.
2. Verify dashboard instructions against current official docs or available browser
   evidence. Name an uncertain step honestly instead of inventing a click path.
3. Copy [template.sh](template.sh) to the authorized scratch or project location.
   Keep the library above `STAGES` intact. Replace the example stages, set
   `TOTAL_STAGES`, and use its `stage`, `open_url`, `ask`/`ask_secret`, `write_env`,
   `set_secret`/`set_var`, `pause` and `confirm` helpers as needed. An env value
   need not also become a CI secret: follow actual workflow references.
4. Validate required captured values in the stages before writing or making an
   external change. Hidden entry does not validate input; blank input/EOF must
   not advance a required credential stage. Do not source the captured .env as
   shell code or persist values in a format that cannot represent them correctly.
   Confirm the target and effect before an irreversible stage.
5. Run `bash -n <script>` and `shellcheck` if available, make it executable, and
   trace values to their destinations. Noninteractive isolated checks may exercise
   stage logic; do not run human/browser stages end-to-end yourself. Do not put
   credentials in examples, logs, generated source or commits.

Hand off the prepared script path, exact command, remaining stages, expected
writes and any unverified dashboard steps. This is the point to involve the human;
no generic stage-list approval is needed before authoring. Keep the script in
scratch by default. For a requested repeatable setup path, retain a secret-free
script and usage link in the project's normal locations. Generating a wizard does
not itself authorize running its external mutations.
