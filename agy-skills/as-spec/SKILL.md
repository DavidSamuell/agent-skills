---
name: as-spec
description: Writes SPEC.md from the brief and a few questions, or a delta spec for a change to an existing one. Use only when the user types /as-spec.
disable-model-invocation: true
---

<!-- Generated from .claude/commands/spec.md by scripts/build-agy-skills.js. Do not edit. -->

Invoke the spec-driven-development skill.

First read `tasks/brief.md` if it exists, plus any blind spot pass or interview in this conversation, and don't re-ask what they answer. Then check whether SPEC.md already exists in the project root — that decides which flow applies.

**New spec** (no SPEC.md, or the request is unrelated to what it describes): Ask clarifying questions only about what is still open:
1. The objective and target users
2. Core features and acceptance criteria
3. Tech stack preferences and constraints
4. Known boundaries (what to always do, ask first about, and never do)

Then generate a structured spec covering all six core areas: objective, commands, project structure, code style, testing strategy, and boundaries. Give each success criterion the command that checks it where one can. If the work changes a model, prompt, retrieval step, dataset or judge, include the evaluation plan the skill describes.

If the request bundles several independently testable capabilities, first propose a capability map (module ids, dependency direction, build order) per the skill's Phase 0 and get it approved, then spec each module in dependency order.

Save the spec as SPEC.md in the project root (if one is there for unrelated work, ask where to save rather than overwrite it) and list the assumptions you made that the user did not state. Confirm with the user before proceeding.

**Delta spec** (SPEC.md exists and this request is a change to what it describes): do not overwrite it — write a delta spec (e.g. SPEC-<change-slug>.md) covering only the change, per the skill's Spec Evolution section, and confirm with the user before proceeding.
