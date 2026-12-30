---
name: explain-and-quiz
description: Turns a finished change into an explainer (or a short pitch for reviewers) and a comprehension quiz the human must pass before merging, so they understand what was built rather than just approving a diff. Use after a long or agent-driven implementation session, before merging or shipping agent-written code, when the user asks for an "explainer", "pitch", "write-up for review", "quiz me" or "check I understand this", or when the user says they can't fully explain what the agent built.
---

# Explain and Quiz

## Overview

Agent-written code can be clean, tested, and still not understood by the person who has to answer for it. That gap is comprehension debt, and it shows up later, during an incident or a refactor, when nobody can say why the code works the way it does. Diffs alone don't close it: much of a change's behaviour depends on existing code paths the diff never shows.

This skill closes it in two parts:

1. **Explain** — an explainer that gives context and intuition, or a pitch that packages spec, prototype and notes for reviewers who weren't in the room.
2. **Quiz** — questions about the change's behaviour, especially behaviour that depends on existing code, which the human answers *before* seeing the answers. **Merge only on a perfect score.** A miss shows exactly what to re-read.

The explainer is for understanding; the quiz is the proof.

## When to Use

- After any long or autonomous build session, before merge
- After `/review` and its fixes, before `/ship`: review can change the code, and a quiz on the old code proves nothing
- The user needs buy-in or approval from someone who wasn't involved (pitch mode)
- The user says "quiz me", "explain this to me", "I'm not sure I understand what you built"
- The user is learning a new library or codebase through this change. The quiz should not be the first time they engage: during the build, suggest a learning-oriented mode if the agent has one (where it explains as it goes and leaves small, meaningful pieces for the user to write), or ask conceptual questions alongside the code. Developers who only delegate understand and debug worse afterwards; those who ask for explanations as they go do much better.

**When NOT to use:**

- Trivial changes whose behaviour is fully visible in a small diff
- Code review for quality and defects — that's `code-review-and-quality` (run it first; it answers a different question)

## The Process

### Step 1: Gather the evidence first

Read, in this order: the spec and acceptance checks, `tasks/impl-notes.md` (Deviations first), the test and check output actually run, then the diff. The explainer is built from evidence, not from the agent's memory of what it intended.

### Step 2: Write the explainer (or pitch)

**Explainer** (for the person who will own the code), one page:

```markdown
# What changed: [feature]
## In one paragraph
## How it fits the existing code (the paths it touches, with file:line)
## The 3 decisions that matter, and the alternative rejected for each
## Behaviour that changed (before → after)
## Deviations from the spec (from impl-notes) and why
## What's NOT covered by tests / still uncertain
```

**Pitch** (for a reviewer or approver), one page: lead with a demo (GIF, screenshots, or a short command + output), then problem, what changed, the 3 decisions, known risks and the checks covering them, deviations needing sign-off. Write it for someone who shares the user's *starting* unknowns.

Prefer a single HTML file when visuals help (diagrams, before/after screenshots); otherwise markdown.

**Ask the user to write the "3 decisions that matter" bullets themselves first**, then compare with the agent's version. If they can't write them, that's the first finding.

### Step 3: Write the quiz

Five questions (more for large changes), each:

- About **behaviour**, not trivia ("What happens when a transcript is missing?" not "What's the function name?")
- Weighted toward behaviour that depends on **existing code paths** the diff doesn't show
- Including at least one question about a **deviation** and one about a **failure mode**
- Including one **code-reading** question: show a short snippet from the change with a concrete input and ask what it returns or does ("What does `parse('5x')` return, or throw?")
- Including one **debugging** question: show a realistic error message or failing output and ask where it comes from and why ("This stack trace ends in `toMinutes`. Which input causes it?")
- Answerable in a sentence

Do not reveal answers. Ask the user to answer all of them first.

### Step 4: Grade honestly

Grade each answer as correct / partly / wrong. Don't round partial answers up to be polite.

For anything less than correct, **hint before you tell**: point to the area that holds the answer ("look at the unit table in `duration.js`") and let the user try once more. Finding it themselves is what builds the understanding. Only then give the right answer with the file:line that proves it, and point to what to re-read. A second attempt that gets it right is still recorded as a miss.

### Step 5: Gate and record

- **Perfect score** → ready to merge, or proceed to `shipping-and-launch` for production work. If the code has not been reviewed yet, run `code-review-and-quality` first and re-quiz on anything it changes.
- **Any miss** → user re-reads the indicated code, then answers two fresh questions on the same area.
- If `tasks/brief.md` holds the user's prediction, say in one or two lines where it turned out wrong.
- After a perfect score, offer to move the finished planning files to `tasks/archive/<feature>/` so the next piece of work starts clean: the brief, plan, task list and notes. Leave `SPEC.md` in place, because follow-up changes get a delta spec against it (Spec Evolution in `spec-driven-development`), and leave `tasks/experiments.md`; it is a running log. Move files only if the user agrees.
- Record the result where the work is tracked (PR description, ticket comment, research notes): score, the question missed, and the explainer link.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "Tests pass, so understanding is optional" | Tests prove behaviour on the cases they cover; they don't let you explain or change the code later. |
| "4/5 is good enough" | The miss is where your mental model is wrong. That's the line that will bite you. |
| "I'll make the quiz easy so it doesn't block" | An easy quiz is theatre. Ask about behaviour that depends on code outside the diff. |
| "The agent's explainer is enough, no need for a quiz" | Reading a fluent explanation creates a feeling of understanding; answering cold tests it. |
| "Showing the answers alongside saves time" | Then it's a reading exercise, not a check. |
| "Just tell them the answer after a miss, it's faster" | Finding it in the code is the learning. A hint costs one more turn and leaves them able to find the next one. |

## Red Flags

- Quiz questions answerable from the explainer's headings alone
- Answers shown before the user responds
- Partial answers graded as correct
- Merge recommended after a miss without a re-check
- Explainer written without reading impl-notes or actual check output

## Verification

- [ ] Explainer or pitch built from spec, impl-notes, check output and diff
- [ ] User wrote their own "3 decisions" before seeing the agent's
- [ ] Quiz: ≥5 behaviour questions, incl. existing-code-path, deviation, failure-mode, code-reading and debugging questions
- [ ] On a miss, a hint pointing to the code came before the answer
- [ ] Answers hidden until the user responded; graded honestly with file:line
- [ ] Perfect score before merge, result recorded on PR / ticket
