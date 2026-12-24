---
description: Break work into small verifiable tasks with acceptance criteria and dependency ordering
disable-model-invocation: true
---

Invoke the agent-skills:planning-and-task-breakdown skill.

Read the existing spec (SPEC.md or equivalent) and the relevant codebase sections. Then:

1. Explore read-only — no code changes, no files written yet
2. Identify the dependency graph between components
3. Slice work vertically (one complete path per task, not horizontal layers)
4. Write tasks with acceptance criteria and verification steps
5. Add checkpoints between phases
6. Present the plan for human review and wait for approval
7. After approval, save the plan to tasks/plan.md and the task list to tasks/todo.md, then stop — approving the plan does not start implementation

If the plan came from a spec, put a `Source spec: <path>` line at the top of tasks/plan.md. `/build auto` checks it.

If tasks/plan.md or tasks/todo.md already exists with unchecked tasks for different work, stop and ask before writing — never silently overwrite an incomplete plan.
