# Workflow Guide: Think First, Then Build

**You think first and you make the decisions. The agent explores, builds and checks.**
Choose a lane, type the commands, and stop where the lane says stop.

**Contents:** [Choose a lane](#1-choose-a-lane) · [Brief](#2-write-the-brief-5-minutes-no-agent) · [Feature](#3-feature-lane) · [High stakes](#4-high-stakes-add-these-three-steps) · [Experiment](#5-experiment-lane) · [Rules](#6-rules-that-always-apply) · [Files](#7-where-things-live) · [Setup](#8-set-up-once) · [Stay sharp](#9-stay-sharp)

## 1. Choose a lane

Choose by what a wrong result costs, not by how big the task is.

| Lane | Use it when | Type this |
| --- | --- | --- |
| **Fix** | A bug or a small change you can undo | `/agent-skills:test` → `/agent-skills:review` |
| **Experiment** | The question is "does this change improve the number?" | `/agent-skills:build experiment [question]` |
| **Feature** | New work that is internal or easy to undo | Brief → `/agent-skills:spec` → `/agent-skills:plan` → `/agent-skills:build auto` → `/agent-skills:review` → `/agent-skills:explain-and-quiz` |
| **High stakes** | Production writes, sensitive data, a model release, login or permissions, or an area you don't know | The Feature lane, plus the three steps in section 4 |

For a typo or a one-line change, read the diff and move on.

**Move up a lane** when something surprises you, or when the work starts to touch production or sensitive data.

## 2. Write the brief (5 minutes, no agent)

Use this for the Feature and High stakes lanes. Save it as `tasks/brief.md`. Write it yourself, because it is the part the agent can't do for you.

```markdown
# Brief: [name]
Problem, and who has it:
Success (with a number):
Not doing:
Limits (data, privacy, cost, deadline):

My prediction: [approach], hardest part is [...], least sure about [...]
```

If you can't fill in a line, write "don't know". The spec step will ask you about it.

## 3. Feature lane

| Step | Type | What you do |
| --- | --- | --- |
| Spec | `/agent-skills:spec` | Answer its questions. Check the success criteria and the list of assumptions. |
| Plan | `/agent-skills:plan` | Read the decisions (D1, D2, ...). For each one: agree, change it, or ask "what breaks if we choose the other option?" Then approve. |
| Build | **New session.** `/agent-skills:build auto` | Type `approve`. Come back when it stops or finishes. |
| Review | **New session.** `/agent-skills:review` | Read "Decisions nobody approved" and "Not verified" first. Then say which findings to fix, for example "fix 1, 2 and 4". |
| Quiz | `/agent-skills:explain-and-quiz` | Write the three decisions that matter in your own words, then answer five questions. If you miss one, use the hint, re-read that code and answer two new ones. |
| Merge | | Merge when every answer is right. |

**Skip the quiz** when you can see the whole change in a small diff. Instead, explain it out loud in 60 seconds. Quiz after the review fixes, not before, because fixes change the code.

You don't need to attach files or start the notes. The commands find the brief, spec, plan and task list, and keep the notes themselves.

**If the approach changes during the build:** update `tasks/plan.md` first, then check every unfinished task in `tasks/todo.md`. You can say: "The approach changed: [what]. Follow the plan-change steps."

## 4. High stakes: add these three steps

1. **Before the spec:** run `/agent-skills:blind-spot`, then `/agent-skills:interview-me`. Tell it what you know well and what you don't. Run the spec in the same session so that it uses your answers.
2. **During the build:** use `/agent-skills:build` (one task, then stop) for tasks that touch data, production or permissions. Use `auto` for the rest.
3. **Before release:** run `/agent-skills:ship`. It gives GO or NO-GO with a rollback plan, and checks that you passed the quiz on the final code.

Never skip the quiz in this lane, even for a small diff.

## 5. Experiment lane

Use this for prompts, models, data changes, thresholds and ablations. A failing test can't tell you if a prompt is better, so this lane compares numbers instead.

```text
/agent-skills:build experiment Does [change] improve [metric] on [dev set]?
I predict [result]. Limit: [cost or time].
```

It writes the plan for the run in `tasks/experiments.md`, tries a few examples, runs the baseline and the change under the same conditions, then records **keep**, **drop** or **inconclusive**.

- Change one thing at a time.
- Read 20 or more real failures yourself before you accept "keep".
- For a long cluster job, the agent writes down the job ID and stops. Start again from the notes later.
- If an experiment is one step of a bigger feature, ask for it in the plan. The task gets an `[experiment]` label and `/agent-skills:build` runs it this way.

**When you want many tries against one number,** use an automatic loop instead. Both come from [agent-toolkit](https://github.com/DavidSamuell/agent-toolkit), not this repository:

| You want to improve | Use |
| --- | --- |
| Existing code: speed, memory, cost or word error rate | `/aae:aae` |
| An LLM pipeline: prompts, retrieval or agent logic | `/meta-harness-guarded` |

## 6. Rules that always apply

**Personal and sensitive data**

- Don't put raw transcripts, audio, names or support chats in prompts, `tasks/`, tickets, shared notes or pull requests. Use IDs and totals.
- Data goes only to services that your organisation or study has approved for it.
- Redact failure examples before you share them.

**Evaluation**

- Keep three sets: **dev** (use freely), **regression** (runs on every release, never tune on it) and **holdout** (rarely, to confirm a final claim).
- Check an LLM judge against human labels before you trust its scores.
- Show results by language and speaker group, with a confidence interval.
- Record the model version and the prompt version with each result.
- Use recorded LLM responses in fast tests. Run live calls as a separate evaluation.

The spec, build and review steps use the full list: [ML and LLM evaluation checklist](../references/ml-evaluation-checklist.md).

**Production**

- A write to production needs a person's approval, a log, and a way to undo it.

## 7. Where things live

| File | Holds |
| --- | --- |
| `tasks/brief.md` | Your problem and prediction |
| `SPEC.md` | What to build and how to check it. A later change to the same feature gets its own `SPEC-[change].md`. |
| `tasks/plan.md` | Decisions, risks and open questions |
| `tasks/todo.md` | Tasks and their status. This is the only task list. |
| `tasks/impl-notes.md` | What the agent decided or changed on the way, and where to resume |
| `tasks/experiments.md` | A running log of experiments |

- **Issue tracker:** for each repository, choose the tracker (Jira, Linear, GitHub Issues) **or** `tasks/todo.md` for tasks, not both. To use a tracker, connect it to your agent and name it in `CLAUDE.md` or `AGENTS.md`. On the ticket, keep only the brief, the pull request link and your own short explanation.
- **Research notes:** keep one page for each question: the question, your prediction, the result and what you learned. Link to the runs.
- **When you finish:** move the finished files in `tasks/` to `tasks/archive/[feature]/`, so that the next brief starts clean. Leave `SPEC.md` and `tasks/experiments.md` where they are. `/agent-skills:explain-and-quiz` offers to do this. If you skipped the quiz, ask the agent to do it.

## 8. Set up once

These steps use [agent-toolkit](https://github.com/DavidSamuell/agent-toolkit). To install this repository on its own, see the [README](../README.md#quick-start).

1. Update your skills from the agent-toolkit folder, then restart your agent: `python3 manage.py update`
2. In each repository you work in often, run `/agent-guards:stop-gate-setup`. The agent then can't finish while your fast checks fail, so you don't have to ask it to run them.
3. Install the automatic loops when you need them: `python3 manage.py install --group aae --group meta-harness --agent claude`

<details>
<summary><b>Codex, OMP and Antigravity CLI</b></summary>

The `/agent-skills:` commands are for Claude Code. In Codex, call the skill with `$`. In OMP, name the skill in your message. In Antigravity CLI (`agy`), type `/` and the skill name, such as `/planning-and-task-breakdown`.

`agy` also has shortcuts that work like the Claude Code commands: `/as-spec`, `/as-plan`, `/as-build` (with `auto` and `experiment`), `/as-test`, `/as-review` and `/as-ship`. See the [Antigravity setup](antigravity-setup.md#shortcuts-in-this-fork).

| Claude Code command | Skill name |
| --- | --- |
| `blind-spot` | `blind-spot-pass` |
| `interview-me` | `interview-me` |
| `spec` | `spec-driven-development` |
| `plan` | `planning-and-task-breakdown` |
| `build` | `incremental-implementation` with `test-driven-development` |
| `build experiment` | `incremental-implementation`, and say "use Experiment Slices" |
| `test` | `test-driven-development` |
| `review` | `code-review-and-quality` |
| `explain-and-quiz` | `explain-and-quiz` |
| `shift-left` | `shift-left` |
| `ship` | `shipping-and-launch` |

In Claude Code, keep the `/agent-skills:` prefix. Plain `/plan` and `/review` start Claude Code's own commands.

</details>

<details>
<summary><b>Extra tools, when you need them</b></summary>

| Situation | Use |
| --- | --- |
| You don't know the best approach | "Give me 4 different approaches, including the simplest baseline. For each: data needed, cost to try and main way it fails. Don't recommend one yet." |
| You will know it when you see it (a page, a report) | "Make 3 different versions as single HTML files with fake data." |
| Existing code or a notebook already does it | `/agent-skills:reference [path]` |
| One decision feels risky | `/agent-skills:doubt-driven-development` |
| A test fails and you don't know why | `/agent-skills:debugging-and-error-recovery` |
| The code works but is hard to read | `/agent-skills:code-simplify`, before the quiz |
| Another person must approve | `/agent-skills:pitch [who]` |
| A web page feels slow | `/agent-skills:webperf` |
| A new repository needs quality limits | `/agent-skills:constraints` |

</details>

<details>
<summary><b>Example: a pronunciation checker (High stakes, made up)</b></summary>

1. **Brief.** One LLM proposes pronunciations and a second one checks them. Success: at least 95% of approved entries match a human reviewer. Not doing: new languages. Prediction: the checker will be too easy on the writer.
2. **Blind spot and interview.** They find that no one has compared the checker with human labels, and that one average would hide a weak language.
3. **Spec.** It adds a human-labelled sample for each language, a limit for each language, and a rule that every production write needs approval and can be undone.
4. **Plan.** D1 is the output format. D2 is how approval works. T2 is an `[experiment]`: does the checker agree with human labels?
5. **Build.** T2 shows that the checker accepts too much in one language, so the plan changes before the approval step is built. The production write is built one task at a time.
6. **Review.** "Decisions nobody approved" shows that empty LLM responses were being skipped without a record.
7. **Quiz and ship.** You miss one question about undoing a batch, read that code again and pass. Ship gives GO with a rollback plan.

</details>

## 9. Stay sharp

- **Before you ship, ask:** What must be true for this to be wrong? Did I check that myself? Can I explain it in plain words?
- **When a run goes wrong,** don't send the same prompt again. Find what the agent didn't know, add it to the brief or spec, then restart.
- **When the agent repeats a mistake,** turn it into a test or a line in `CLAUDE.md`.
- **Each week,** do 30 minutes of real work without the agent. If you can't review everything your agents produce, run fewer at the same time.

<details>
<summary><b>Why this works, and sources</b></summary>

This guide prevents two problems:

- **Intent debt:** the request was unclear, so the agent filled the gaps with its own choices. The brief, spec and "Decisions nobody approved" list prevent this.
- **Comprehension debt:** the tests pass, but you can't explain the code. The quiz prevents this.

Sources:

- Addy Osmani, "Critical thinking when agents do the work", 3 Nov 2026: [original](https://x.com/addyosmani/article/2117512471930167377), [TechFlow translation](https://www.techflowpost.com/en-US/article/35077), [AICoder summary](https://aicoder.com/news/news-20261103-x-discussion-addy-osmani-cognitive-surrender-critical-thinking-when-agents-do-the-work)
- Addy Osmani, ["Agentic Verification"](https://addyo.substack.com/p/agentic-verification), 14 Oct 2026
- Thariq Shihipar, ["A field guide to Claude Fable 5: Finding your unknowns"](https://claude.com/resources/articles/a-field-guide-to-claude-fable-finding-your-unknowns), Anthropic, 6 Jul 2026
- Martin Zinkevich, [Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml), Google
- Breck et al., [The ML Test Score](https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/), 2017

</details>
