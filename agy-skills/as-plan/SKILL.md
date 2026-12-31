---
name: as-plan
description: Breaks the spec into decisions and small verifiable tasks, and saves them after approval. Use only when the user types /as-plan.
disable-model-invocation: true
---

<!-- Generated from .claude/commands/plan.md by scripts/build-agy-skills.js. Do not edit. -->

Invoke the planning-and-task-breakdown skill.

Read the existing spec (SPEC.md or equivalent) and the relevant codebase sections. Then:

1. Explore read-only — no code changes, no files written yet
2. Identify the dependency graph between components
3. Slice work vertically (one complete path per task, not horizontal layers)
4. Write tasks with acceptance criteria and verification steps
5. Add checkpoints between phases
6. Present the plan for human review, decisions first (D1, D2, ... each with the rejected alternative and why), with the strongest case against the riskiest one, and wait for approval
7. After approval, save the plan (decisions, risks, open questions) to tasks/plan.md and the tasks to tasks/todo.md, or to the project's designated tracker, then stop — approving the plan does not start implementation

If the plan came from a spec, put a `Source spec: <path>` line at the top of tasks/plan.md. `/as-build auto` checks it.

Keep tasks and checkboxes out of tasks/plan.md. Add a `Tasks: <where the tasks live>` line there instead (e.g. `Tasks: tasks/todo.md`).

If tasks/plan.md or tasks/todo.md already exists with unchecked tasks for different work, stop and ask before writing — never silently overwrite an incomplete plan.
