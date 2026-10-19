---
name: grill-with-docs
version: 1.1.0
description: "Interview the user about a design and capture settled concepts in GLOSSARY.md and consequential decisions in ADRs. Use when they want both grilling and documentation."
triggers:
  - "grill with docs"
  - "grill me and write the glossary"
  - "grill me and record ADRs"
  - "grill me about this architecture and record ADRs"
  - "interview me on the plan and capture terms"
  - "grill me and record the big design decisions"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/engineering/grill-with-docs
  notes: "Eligible on a requested interview plus decision capture; never an unsolicited interview. Composes grilling + domain-modeling."
---

# Grill With Docs

Adapted from Matt Pocock's composition.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Use `grilling` for the requested interview and `domain-modeling` to capture settled
concepts and warranted ADRs as answers arrive. Reuse known answers; recommendations
accompany questions. Do not record open guesses as accepted decisions or create an
ADR for each answer. Return the resulting paths, settled decisions and remaining
questions to the caller. Documentation alone does not request an interview.
