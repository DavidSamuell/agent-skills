---
description: Start spec-driven development — write a structured specification before writing code
disable-model-invocation: true
---

Invoke the agent-skills:spec-driven-development skill.

Begin by reading `tasks/brief.md` if it exists, plus any blind spot pass or interview in this conversation. Then ask clarifying questions only about what they leave open:
1. The objective and target users
2. Core features and acceptance criteria
3. Tech stack preferences and constraints
4. Known boundaries (what to always do, ask first about, and never do)

Then generate a structured spec covering all six core areas: objective, commands, project structure, code style, testing strategy, and boundaries. Give each success criterion the command that checks it where one can. If the work changes a model, prompt, retrieval step, dataset or judge, include the evaluation plan the skill describes.

If the request bundles several independently testable capabilities, first propose a capability map (module ids, dependency direction, build order) per the skill's Phase 0 and get it approved, then spec each module in dependency order.

Save the spec as SPEC.md in the project root and list the assumptions you made that the user did not state. Confirm with the user before proceeding.
