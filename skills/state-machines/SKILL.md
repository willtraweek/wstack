---
name: state-machines
version: 0.1.0
description: Find the implicit state machines in a repository, record each one with where it lives, how it is enforced and a disposition, then hand the accepted changes to implementers and the consequential machines to formal verification. Use for "find the implicit state machines" or to refresh an earlier inventory.
triggers:
  - "find all of the implicit state machines"
  - "find the implicit state machines"
  - "implicit state machines in this repo"
  - "state machine inventory"
  - "make these state machines explicit"
mutating: true
writes_pages: false
license: UNLICENSED
metadata:
  author: Will Traweek; prompt from Steve Ruiz via Lauren Tan
  upstream: https://x.com/poteto/status/2119521036660314339
  notes: Owned. Added after two catalog-ops runs of the same prompt two days apart (3 and 5 Nov 2026) re-derived the inventory from scratch; the second never read the first's record.
---

# State machines

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Find the places where code moves something between states without saying so:
status columns, event logs whose latest row is the state, flags that combine
into a phase, retries with a cooldown, locks and leases, resumable jobs. Record
each one, decide what to do about it, and keep the record so the next run starts
from it instead of from zero.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md`; delegation follows
`skills/conventions/delegation.md` and the roles in `skills/conventions/models.md`.

## Start from the record

Look for an earlier inventory before reading code: `docs/reviews/state-machines-*.md`,
`docs/decisions/state-machine-*.md`, or whatever the repository's instructions
name. When one exists, take its revision and diff the code since then. Carry
forward every disposition that still matches the code, cite the record, and
inventory only what changed or was missed. A fresh full inventory is for a
repository with no record, or when the user asks for one.

## Inventory

Work the repository in slices (domain and API, storage and jobs, parsers and
imports, web and tooling) and delegate slices to `researcher` children in
parallel when the codebase is large. For each family record: an ID, the state or
relationship in the reader's words, where it lives (file and symbol), how it is
enforced today (database constraint, code guard, convention, nowhere), and one
disposition:

- **Keep**: an owner already enforces it, or it is a projection of other state.
- **Make explicit**: name the states and transitions in one place; no behavior change.
- **Bug**: the code allows a transition it should not, or loses one. Give the path.
- **Verify**: several actors interleave and nothing referees them. This is the
  handoff to `create-formal-verification-skill`, which writes the bounded model;
  `/statechart` checks it with TLC and draws it when the user asks for the chart.

Then have an independent reviewer challenge the inventory before anything is
built: dispositions that are wrong, machines that are missing. Use `interrogate`
or one reviewer from the council roster. Fix the record from what it proves.

## Hand off

Write or refresh the record file with the revision, every family and its
disposition, and what the inventory leaves out. Make-explicit and bug items go
to implementers under the user's authority through the normal path (`ship`,
`full-stop` or `full-send` when the user says so), one isolated slice per
worker, bugs with a failing regression first. Verify items go to
`create-formal-verification-skill` with the family's ID, actors and rule. Report
the counts by disposition, the bugs with their paths, and the record's location.
