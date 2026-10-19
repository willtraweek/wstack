# Explanation pass

Given the question, code identity and exploration findings, build one working
mental model. The parent may perform this pass; a separate explainer is useful
when synthesis benefits from fresh context, not for every small answer.

Reconcile overlaps and contradictions by inspecting the relevant source. Reuse
sound exploration rather than starting over. Check material locations/citations,
and preserve unresolved paths. Explain what triggers the behavior, what happens
next, where data/state goes, and which components own the boundaries.

Lead with the answer and adapt detail to the reader. For a subsystem walkthrough,
an overview, key concepts, flow, small file map and gotchas can help; omit empty
sections. Cite actual files/symbols and runtime artifacts, keeping evidence levels
distinct. Include a diagram only for relationships prose leaves unclear. Do not
turn code into presumed motivation, annotated source dumps or a curriculum.
Return the explanation and coverage gaps to the caller, with no product edits.
