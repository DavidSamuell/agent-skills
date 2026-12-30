---
description: Conduct a five-axis code review — correctness, readability, architecture, security, performance
disable-model-invocation: true
---

Invoke the agent-skills:code-review-and-quality skill.

Review the current changes (this branch against its base, or staged changes) against the spec and `tasks/impl-notes.md` if they exist, across all five axes:

1. **Correctness** — Does it match the spec? Edge cases handled? Tests adequate?
2. **Readability** — Clear names? Straightforward logic? Well-organized?
3. **Architecture** — Follows existing patterns? Clean boundaries? Right abstraction level?
4. **Security** — Input validated? Secrets safe? Auth checked? (Use security-and-hardening skill)
5. **Performance** — No N+1 queries? No unbounded ops? (Use performance-optimization skill)

Categorize findings as Critical, Required, Optional, or Nit.
Output a structured review with specific file:line references and fix recommendations. Number the findings so the user can say which to fix.

For agent-written changes, finish with the two lists the skill describes: decisions nobody approved, and what was not verified.

Do not fix anything until the user chooses. Then fix one finding at a time, running the checks after each, and record any Critical or Required finding the user declines, with their reason, under Decisions in `tasks/impl-notes.md` (or in the PR if there is no notes file).

Once the chosen fixes are done, or there was nothing to fix, recommend /agent-skills:explain-and-quiz as the next step before merging agent-written code. Skip it when the whole change is visible in a small diff.
