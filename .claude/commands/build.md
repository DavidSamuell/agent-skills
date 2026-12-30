---
description: Implement tasks incrementally — build, test, verify, commit. Add "auto" to run the whole plan in one approved pass, or "experiment" to test one measured question.
disable-model-invocation: true
---

Invoke the agent-skills:incremental-implementation skill alongside agent-skills:test-driven-development.

## Modes

- **`/build`** — implement the *next* pending task, then stop (careful, one slice at a time).
- **`/build auto`** — generate the plan if needed, get a single approval, then implement *every* task without stopping between them.
- **`/build experiment <question>`** — answer one measured question (e.g. does this prompt or model change help?) with no spec or plan needed.

`$ARGUMENTS` selects the mode. Treat `auto` (canonical) or `all` as autonomous mode; treat `experiment` as experiment mode, with the rest of the text as the question; anything else (or empty) is the default single-task mode. Note: autonomous mode is not faster *per task* — it runs the same test-driven loop — it only removes the human stepping *between* tasks.

## Default: one task

Read `tasks/plan.md` for the decisions, then pick the next unchecked task from the task list named on its `Tasks:` line (default `tasks/todo.md`). If that task contradicts the plan, stop and ask. If the plan has no `Tasks:` line and its tasks are listed in the plan itself (an older format), use that list and do not create a second one.

If the task is marked `[experiment]`, follow the experiment section below instead of these steps. Otherwise:

1. Read the task's acceptance criteria
2. Load relevant context (existing code, patterns, types)
3. Write a failing test for the expected behavior (RED)
4. Implement the minimum code to pass the test (GREEN)
5. Run the full test suite to check for regressions (this is the end of the task; in `/build auto`, run the tests that cover each task and the full suite once at the end, or sooner when a task is risky)
6. Run the build to verify compilation
7. Commit with a descriptive message
8. Mark the task complete, rewrite the Current state block in `tasks/impl-notes.md` (create the file per agent-skills:implementation-notes if it is missing), report the commands you ran with their results, list any decisions you logged for this task as the numbered list implementation-notes describes, and stop

## Experiment: one measured question

Follow "Experiment Slices" in agent-skills:incremental-implementation: write the question, prediction, baseline, metric and limit to `tasks/experiments.md` before running, compare with uncertainty, then record keep, drop or inconclusive. If it was a task from the task list, mark it complete whatever the verdict, and stop.

## Autonomous: the whole plan (`/build auto`)

Use this once a spec exists and you want to collapse plan + build into one run. It removes the manual stepping between tasks — **not** the verification. Every task still earns a passing test and its own commit.

1. **Require a spec.** Look only for a spec at a known path: `SPEC.md` at the repo root, a root-level `SPEC-<change>.md` delta spec (per the spec-driven-development skill's Spec Evolution section — when one exists and the run is building that follow-up change, it takes precedence over `SPEC.md`; if there are several, use the one whose `Status:` line is not `implemented`, and if more than one remains, ask which change to build), `docs/SPEC.md`, or a file under `spec/`. A README or arbitrary doc does **not** count. If none exists, stop and tell the user to run `/spec` first — do not invent requirements.
2. **Establish a clean baseline.** Run `git status --porcelain`. If there are uncommitted changes outside the expected planning artifacts (`SPEC.md`, root-level `SPEC-*.md`, `docs/SPEC.md`, `spec/*`, `tasks/*.md`), stop and ask the user to commit, stash, or confirm how to handle them. Autonomous per-task commits must not absorb unrelated local work, or the clean-rollback guarantee breaks.
3. **Plan if needed.** If there is no `tasks/plan.md`, invoke agent-skills:planning-and-task-breakdown to generate one, and record the spec it was generated from as a `Source spec: <path>` line at the top of the plan (e.g. `Source spec: SPEC-ocr.md`). The approval that skill asks for is the checkpoint in step 4: present the plan once, and save it after approval. If `tasks/plan.md` already exists, reuse it only when its `Source spec:` line names the spec selected in step 1. On a mismatch, or if the line is missing, stop and ask the user whether to reuse, archive, or replace it; never silently execute a plan generated from a different spec.
4. **Single checkpoint.** Present the full plan and its task list, and wait for an unambiguous affirmative (e.g. "approve", "go", "yes"). Treat hedged responses ("looks reasonable", "I guess") as **not** approved. This is the only human gate — after approval, run autonomously. If you generated them, save both now. Commit any uncommitted planning files as a single preparatory commit so they don't bleed into the first task's commit.
5. **Execute every task in dependency order.** Use each task's declared dependencies; if they aren't explicit, execute in the order the task list gives them. For each task, run the full default loop above (RED → GREEN → regression → build → commit → mark complete), or the experiment loop if it is marked `[experiment]`. Stage only the files that task touched plus its task-status and `tasks/impl-notes.md` updates — never `git add -A` blindly — and make one commit per task so any point is a clean rollback.
6. **Stop and ask the user** (do not push through) when:
   - a test can't be made to pass or the build breaks without an obvious fix → follow agent-skills:debugging-and-error-recovery
   - the spec is ambiguous, or a task needs a decision the spec doesn't cover
   - a task contradicts `tasks/plan.md`, an experiment's result overturns a decision, or the approach has to change → follow "When the Plan Changes Mid-Build" in agent-skills:planning-and-task-breakdown
   - a task is high-risk or irreversible — auth/permission changes, destructive data migrations, payments, deletions, deploys, anything touching secrets, **or anything you can't undo with `git revert`** → follow agent-skills:doubt-driven-development and get explicit sign-off before continuing

   Before stopping, write the blocker and the exact next step into Current state in `tasks/impl-notes.md`, so a fresh session sees why the task is still unchecked. After the user resolves a blocker, they re-invoke `/build auto` — it resumes from the next pending task.
7. **Summarize at the end:** tasks completed, tests added, commits made, and anything skipped, flagged, or left for the user. Re-check the spec's acceptance criteria and add any unmet one to the task list as an unchecked task. End with the close-out list: the numbered decisions with their lettered alternatives, the deviations, and the unmet criteria, so the user can reply "2b" to switch one. Close out `tasks/impl-notes.md` as agent-skills:implementation-notes describes. Then name the next steps: /agent-skills:review in a fresh session, then /agent-skills:explain-and-quiz before merging.

If any step fails, follow the agent-skills:debugging-and-error-recovery skill.
