---
name: planning-and-task-breakdown
description: Breaks work into ordered tasks. Use when you have a spec or clear requirements and need to break work into implementable tasks. Use when a task feels too large to start, when you need to estimate scope, or when parallel work is possible.
---

# Planning and Task Breakdown

## Overview

Decompose work into small, verifiable tasks with explicit acceptance criteria. Good task breakdown is the difference between an agent that completes work reliably and one that produces a tangled mess. Every task should be small enough to implement, test, and verify in a single focused session.

## When to Use

- You have a spec and need to break it into implementable units
- A task feels too large or vague to start
- Work needs to be parallelized across multiple agents or sessions
- You need to communicate scope to a human
- The implementation order isn't obvious

**When NOT to use:** Single-file changes with obvious scope, or when the spec already contains well-defined tasks.

## The Planning Process

### Step 1: Explore Read-Only

Before writing anything, operate in read-only mode:

- Read the spec and relevant codebase sections
- Identify existing patterns and conventions
- Map dependencies between components
- Note risks and unknowns

**Do NOT write code during planning.** The final output is a plan document saved to `tasks/plan.md` and a task list recorded in the task list target (see Output Files; default `tasks/todo.md`), not implementation.

### Step 2: Identify the Dependency Graph

Map what depends on what:

```
Database schema
    │
    ├── API models/types
    │       │
    │       ├── API endpoints
    │       │       │
    │       │       └── Frontend API client
    │       │               │
    │       │               └── UI components
    │       │
    │       └── Validation logic
    │
    └── Seed data / migrations
```

Implementation order follows the dependency graph bottom-up: build foundations first.

### Step 3: Slice Vertically

Instead of building all the database, then all the API, then all the UI — build one complete feature path at a time:

**Bad (horizontal slicing):**
```
Task 1: Build entire database schema
Task 2: Build all API endpoints
Task 3: Build all UI components
Task 4: Connect everything
```

**Good (vertical slicing):**
```
Task 1: User can create an account (schema + API + UI for registration)
Task 2: User can log in (auth schema + API + UI for login)
Task 3: User can create a task (task schema + API + UI for creation)
Task 4: User can view task list (query + API + UI for list view)
```

Each vertical slice delivers working, testable functionality.

### Step 4: Write Tasks

Each task follows this structure, whether it lands in the markdown task list or as an item in an external tracker (see Output Files):

```markdown
- [ ] **T[N]: [Short descriptive title]**

  **Description:** One paragraph explaining what this task accomplishes.

  **Acceptance criteria:**
  - [ ] [Specific, testable condition]
  - [ ] [Specific, testable condition]

  **Verification:**
  - [ ] Tests pass: [the repository's focused-test command]
  - [ ] Build succeeds: [the repository's build command]
  - [ ] Manual check: [description of what to verify]

  **Dependencies:** [Task IDs this depends on, or "None"]

  **Decisions used:** [e.g. D1, or "None"]

  **Files likely touched:**
  - `src/path/to/file.ts`
  - `tests/path/to/test.ts`

  **Estimated scope:** [Small: 1-2 files | Medium: 3-5 files | Large: 5+ files]
```

Mark a task `[experiment]` after its ID when its outcome is a measured result rather than a feature (e.g. comparing two prompts). `incremental-implementation` runs those with its Experiment Slices loop.

### Step 5: Order and Checkpoint

Arrange tasks so that:

1. Dependencies are satisfied (build foundation first)
2. Each task leaves the system in a working state
3. Verification checkpoints occur after every 2-3 tasks
4. High-risk tasks are early (fail fast)

Add explicit checkpoints to the task list target:

```markdown
## Checkpoint: After Tasks 1-3
- [ ] All tests pass
- [ ] Application builds without errors
- [ ] Core user flow works end-to-end
- [ ] Review with human before proceeding
```

### Step 6: Present, Then Save

1. Present the full plan, decisions first. State the strongest case against the riskiest decision, and the cheapest check that would settle it. Then ask the human to approve the plan or request changes.
2. Write the output files only after approval. A harness's plan mode can block file writes until then, so saving earlier may fail.
3. Stop once the files are saved. Approval covers the plan, not implementation, unless the user asked for both (e.g. `/build auto`).

If nobody can respond (a non-interactive run), save the files and report that the plan is awaiting approval.

## Task Sizing Guidelines

| Size | Files | Scope | Example |
|------|-------|-------|---------|
| **XS** | 1 | Single function or config change | Add a validation rule |
| **S** | 1-2 | One component or endpoint | Add a new API endpoint |
| **M** | 3-5 | One feature slice | User registration flow |
| **L** | 5-8 | Multi-component feature | Search with filtering and pagination |
| **XL** | 8+ | **Too large — break it down further** | — |

If a task is L or larger, it should be broken into smaller tasks. An agent performs best on S and M tasks.

**When to break a task down further:**
- It would take more than one focused session (roughly 2+ hours of agent work)
- You cannot describe the acceptance criteria in 3 or fewer bullet points
- It touches two or more independent subsystems (e.g., auth and billing)
- You find yourself writing "and" in the task title (a sign it is two tasks)

## Output Files

- **Plan document:** Save the implementation plan to `tasks/plan.md`. This is always a markdown file — design decisions, risks, and open questions don't map cleanly onto individual tracker issues.
- **Task list:** Record each task in the **task list target** (defined below).

The plan holds the plain-English approach, decisions, risks, and open questions; the task list holds tasks, order, checkpoints, and status. Write `plan.md` in plain English so a human can follow the whole plan without reading code, keeping code paths, flags, and implementation details clearly separated (e.g., under a compact **Code & files (for agents)** line). Never copy tasks, checkboxes, or live status tags into `tasks/plan.md`: two copies drift apart. The plan's `Tasks:` line says where the tasks live.

Create the `tasks/` directory if it does not exist.

**Never overwrite an incomplete plan.** Before writing `tasks/plan.md` or `tasks/todo.md`, check whether they already exist and still contain unchecked tasks:

- Same work being replanned (the user asked to revise or extend this plan) → update the existing files in place.
- Different work → **stop and ask.** The unchecked tasks may be mid-build in another session. Do not delete, overwrite, or rename the existing files on your own; present the conflict and let the user decide (finish the old plan first, explicitly discard it, or tell you where the new plan should go).

The same rule applies to an external task list target: never bulk-close or delete another plan's open tracker items to make room for new ones.

### Task List Target

The task list target is where tasks and checkpoints are recorded. It is defined once, here; every other reference in this skill defers to it.

- **Default: a checklist-style markdown file at `tasks/todo.md`.** This is the convention the `/build` command and other downstream tooling expect. Use it unless the project says otherwise.
- **External tracker:** if the project's agent rules (`CLAUDE.md`, `AGENTS.md`, etc.) or the user designate an issue tracker (e.g. GitHub Issues, Jira, Linear, `bd`/beads), create one tracker item per task instead of writing `tasks/todo.md`. Map the Step 4 structure onto the tracker's fields: acceptance criteria and verification steps in the item body, dependencies via the tracker's linking mechanism (`bd dep add`, "blocked by", etc.). Keep the `T[N]` ID in each item's title so the build order survives. Record Step 5 checkpoints as tracker items too, or in the body of the last task before the checkpoint if the tracker has no natural equivalent.

When using an external tracker, name it on the plan's `Tasks:` line (e.g. `Tasks: Linear project FOO`) so downstream steps and future sessions know where to look.

### When the Plan Changes Mid-Build

If the approach or scope changes after approval, a stale unchecked task can be built correctly and still be wrong. Before starting another task:

1. Update `tasks/plan.md`: what changed and why. If requirements changed, update the spec first.
2. Review every unchecked task: keep, edit, remove, or add. Never renumber existing task IDs.
3. Leave completed tasks checked. If finished work is now wrong, add a new task to rework it.
4. Get approval for the change before resuming.

Edits to a single task that leave the approach and scope alone go in the task list only.

## Plan Document Template

```markdown
# Implementation Plan: [Feature/Project Name]

Source spec: [path to the spec this plan was generated from, e.g. SPEC.md or SPEC-<change>.md; omit if no spec]
Tasks: [task list target, e.g. tasks/todo.md or Jira epic FOO-12]

## Overview (Plain English)
[3-4 short plain-English sentences explaining what we are building, why it matters, and the end-to-end flow, plus a simple dependency/flow diagram when helpful]

## The Plan, Step by Step (Plain English)
### Phase 1: [Plain-English phase title] (`T1`–`T[k]` in todo.md)
- **What this phase does:** [Plain-English explanation of inputs, actions, and outputs — no code jargon or live status tags]
- **Why it matters:** [1 sentence]
- **Code & files (for agents):** [Compact technical reference: file paths, flags, contracts]

## Architecture Decisions
- D1: [Plain-English choice the spec doesn't fix]. Rejected: [alternative]. Why: [plain-English reason]
- D2: ...

## Risks and Mitigations
| Risk | Impact | Mitigation |
|------|--------|------------|
| [Risk] | [High/Med/Low] | [Strategy] |

## Open Questions
- [Question needing human input]
```

## Task List Template

For the default `tasks/todo.md`. Each task carries the full Step 4 structure, indented under its checkbox. The checkbox beside the task ID is the task's status.

```markdown
# Tasks: [Feature/Project Name]

Plan: tasks/plan.md

## Phase 1: Foundation
- [ ] **T1: ...**
- [ ] **T2: ...**

### Checkpoint: Foundation
- [ ] Tests pass, builds clean

## Phase 2: Core Features
- [ ] **T3: ...**
- [ ] **T4: ...**

### Checkpoint: Complete
- [ ] All acceptance criteria met
- [ ] Ready for review
```

## Parallelization Opportunities

When multiple agents or sessions are available:

- **Safe to parallelize:** Independent feature slices, tests for already-implemented features, documentation
- **Must be sequential:** Database migrations, shared state changes, dependency chains
- **Needs coordination:** Features that share an API contract (define the contract first, then parallelize)

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll figure it out as I go" | That's how you end up with a tangled mess and rework. 10 minutes of planning saves hours. |
| "The tasks are obvious" | Write them down anyway. Explicit tasks surface hidden dependencies and forgotten edge cases. |
| "Planning is overhead" | Planning is the task. Implementation without a plan is just typing. |
| "I can hold it all in my head" | Context windows are finite. Written plans survive session boundaries and compaction. |
| "The old `tasks/plan.md` is stale, I'll just replace it" | Unchecked tasks may be mid-build in another session. Overwriting them destroys work state that exists nowhere else. Stop and ask. |
| "I'll list the tasks in the plan too, for convenience" | Only one copy gets ticked. The other goes stale and the next session can't tell which is right. |

## Red Flags

- Starting implementation without a written task list
- Tasks or task checkboxes in `tasks/plan.md`
- The plan's approach changed but the unchecked tasks were not reviewed
- Overwriting a `tasks/plan.md` or `tasks/todo.md` that still has unchecked tasks for different work, without asking
- Writing `tasks/todo.md` when the project has designated an external tracker (or scattering tasks across both)
- Tasks that say "implement the feature" without acceptance criteria
- No verification steps in the plan
- All tasks are XL-sized
- No checkpoints between tasks
- Dependency order isn't considered

## Verification

Before starting implementation, confirm:

- [ ] Every task has acceptance criteria
- [ ] Every task has a verification step
- [ ] Task dependencies are identified and ordered correctly
- [ ] Tasks are recorded only in the task list target (default `tasks/todo.md`), and the plan's `Tasks:` line names it
- [ ] `plan.md` explains the plan in plain English first (phase walkthrough + decisions), keeps code/file details separated for agents, and contains no duplicated checkboxes or live status tags
- [ ] No pre-existing incomplete plan was overwritten without explicit user confirmation
- [ ] No task touches more than ~5 files
- [ ] Checkpoints exist between major phases
- [ ] The human has reviewed and approved the plan

## See Also

Acceptance criteria are per-task and answer "did we build the right thing?". They sit on top of the project-wide Definition of Done, the standing bar every task clears before it counts as done. See `references/shared/definition-of-done.md`.
