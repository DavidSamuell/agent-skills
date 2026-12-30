---
description: Explain the change, then quiz the user on its behaviour — merge only on a perfect score
disable-model-invocation: true
---

Invoke the agent-skills:explain-and-quiz skill.

$ARGUMENTS

1. Read the spec, tasks/impl-notes.md, the check output actually run, then the diff.
2. Write a short explainer (prefer a single HTML file when visuals help): how the change fits existing code paths, the decisions that matter, behaviour before → after, deviations, what is not covered by tests.
3. Ask 5 behaviour questions (more for large changes), weighted toward behaviour that depends on existing code, incl. one on a deviation, one on a failure mode, one code-reading question (a snippet and an input: what does it return?) and one debugging question (an error: where does it come from?). Do NOT show answers.
4. After the user answers all of them, grade honestly. On a miss, first point to the area of code and let them try once more; then give the answer with file:line evidence.
5. Perfect score → ready to merge, or /agent-skills:ship for production work; offer to archive the finished planning files as the skill describes. If /agent-skills:review has not run yet, recommend it first, because fixes change the code. Any miss → point to what to re-read and ask two fresh questions on that area. Record the score on the PR/ticket.
