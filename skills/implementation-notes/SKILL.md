---
name: implementation-notes
description: Keeps a running implementation-notes file during a build that records every decision the spec didn't cover, every deviation (taking the conservative option and continuing), surprises about the codebase, and open questions for the human. Use when starting implementation from a spec or plan, especially in a fresh session or a long or autonomous run (/build auto), when the user asks for "implementation notes", "a decision log" or "log your deviations", or when handing work between sessions or agents.
---

# Implementation Notes

## Overview

A spec never covers everything. During a build the agent meets edge cases and makes dozens of small decisions the human never sees. Those decisions are where comprehension debt and intent debt hide: the code works, the tests pass, and nobody knows that missing labels are being dropped instead of counted as errors.

Implementation notes make those decisions visible. The agent keeps a short file beside the plan, writes each unplanned decision as it happens, and when an edge case forces a departure from the spec it **takes the conservative option, logs it as a deviation, and keeps going** rather than either stopping for every question or silently improvising.

The notes serve three readers: the human reviewing the change (read Deviations first), the next session or agent picking up the work (fresh context, full history), and the human's own learning (Surprises is the fastest tour of an unfamiliar codebase).

## When to Use

- Starting `/build` or `incremental-implementation` from a spec or plan
- Any autonomous or long-running build (`/build auto`, background agents)
- Handing work between sessions: start the new session with spec + plan + notes
- The user asks for a decision log, deviation log, or implementation notes

**When NOT to use:**

- One-line fixes and mechanical changes with no decisions to record
- Architecture-level decisions that deserve an ADR — use `documentation-and-adrs` (link the ADR from the notes)

## The Process

### Step 1: Create the file at the start

Create `tasks/impl-notes.md` (or next to the existing plan) before writing code:

```markdown
# Implementation notes: [feature] ([ticket / spec link])
Spec: [path]  Plan: [path]  Started: [date]

## Current state (overwrite every time you stop)
- Updated: [date/time]
- Last done: [task #] [one line] — [commit sha]
- In progress: [task # and what's half-done, or "none"]
- Next step: [the exact next action, specific enough to start cold]
- Blocked on: [what and why, or "nothing"]

## Decisions (not covered by the spec)
- [n] [task #] [decision] — alternatives: [a] [...] / [b] [...] — why: [...] — reversible: yes/no

## Deviations (conservative option taken; needs human review)
- [task #] Spec said: [...] → Did: [...] — because: [edge case] — [file:line]

## Surprises (things learned about the codebase)
- [...]

## Open questions for the human
- [ ] [...]
```

### Step 2: Write as you go, not at the end

Add an entry at the moment of the decision. Reconstructed notes miss exactly the small decisions that matter. One line each; link file:line.

Number decisions in order across the whole build, and give each one the alternatives you actually considered, lettered, so the human can answer "2b" to switch it. Only list alternatives you really weighed; inventing options to fill the format makes the list useless. A decision with no real alternative is not a decision: leave it out.

### Step 3: Update Current state every time you stop

Current state is the only section you overwrite; the others are append-only. Rewrite it whenever work stops for any reason: a task finished, a single-task `/build` ended, a blocker was hit, the context is about to run out, or the session is ending. `tasks/todo.md` says which tasks are done; Current state says where the work actually is between and within tasks.

- **Next step** must be concrete enough that a fresh session with no memory can start on it ("make `parseLabels` return the skipped count; failing test is `labels.test.ts:42`"), not "continue task 3".
- **Blocked on** records the blocker in the file, not only in the chat, so the next session sees why the box is still unchecked.
- A new session reads Current state first, then Deviations, then the plan.

### Step 4: The deviation rule

When an edge case conflicts with the spec, or the spec is silent where it matters:

1. Is it in the spec's "Ask first" or "Never" boundaries, or irreversible (data deletion, auth, payments, deploys)? → **Stop and ask.** Follow `doubt-driven-development`.
2. Otherwise → choose the **conservative** option: the one that changes the least, loses no data, is easiest to revert, and keeps existing behaviour. Log it under Deviations and continue.

"Conservative" examples: exclude-and-count rather than drop silently; keep the old default rather than invent a new one; fail loudly rather than guess.

### Step 5: Close out

At the end of the build:

- Set Current state to "In progress: none", with the next step for the human (review, merge, follow-up)
- Move resolved open questions into Decisions
- Put a 3-line summary at the top: tasks done, number of deviations, the one deviation the reviewer must look at
- Re-check the source spec's acceptance criteria against what was built. Add each unmet one to the task list (default `tasks/todo.md`) as an unchecked task, and say which
- End the build's final message with the close-out list, so the human can answer it without opening the file:

  ```
  Decisions I made that you didn't specify:
  [1] Cache in memory (a: Redis, b: no cache). Reversible.
  [2] Reject empty names (a: allow them, b: default to "untitled"). Reversible.
  Deviations: [3] Spec said drop rows with missing labels; I count and skip them instead.
  Unmet acceptance criteria (added to tasks/todo.md): "export to CSV".
  Reply with a number and letter (e.g. "1a") to switch a decision.
  ```

  Deviations continue the same numbering. When the human answers, make the switch as a normal task and log it.
- Link the notes from the PR description and the ticket

The reviewer (or `explain-and-quiz`) reads Deviations before the diff.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "It's a tiny decision, not worth logging" | Tiny unlogged decisions are exactly what the reviewer can't see. One line costs seconds. |
| "I'll write the notes at the end" | By the end the small decisions are forgotten or rationalized; write at the moment. |
| "The spec was ambiguous, so I picked what seemed best" | "Best" is a guess; "conservative and logged" is reviewable. |
| "Stopping to ask is safer" | Stopping for every edge case stalls the build; reserve stops for irreversible or Ask-first items. |
| "The commit messages already say this" | Commits say what changed, not what the spec didn't cover or where you departed from it. |
| "The decisions are in the notes file; no need to repeat them at the end" | Unrequested choices get treated as the human's own by later sessions. A numbered list in the final message is what gets read and answered. |
| "The todo checkboxes show where I am" | A checkbox is done or not done. It doesn't say what's half-built, what's next, or why it's blocked. |
| "I told the user about the blocker in chat" | The next session can't read the chat. Write it in Current state. |

## Red Flags

- A finished build with an empty Deviations section on a non-trivial spec
- Notes written in one block at the end
- Current state older than the last commit, or a vague "Next step" like "continue"
- A build stopped on a blocker with "Blocked on: nothing"
- A deviation on an "Ask first" / irreversible item that wasn't escalated
- Notes not linked from the PR or ticket
- A build that ends without the numbered decisions list, or with acceptance criteria unmet and not added to the task list
- Alternatives in the list that were never really considered

## Verification

- [ ] Notes file exists, created before the first code change
- [ ] Current state was rewritten at the last stop and names a concrete next step
- [ ] Every deviation has spec-said / did / because / file:line
- [ ] No irreversible or Ask-first item handled as a silent deviation
- [ ] Close-out summary at the top; open questions resolved or listed
- [ ] Decisions numbered, each with its real alternatives lettered, and printed as a list in the final message
- [ ] Spec acceptance criteria re-checked; unmet ones added to the task list
- [ ] Linked from the PR and ticket
