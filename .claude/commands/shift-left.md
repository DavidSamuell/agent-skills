---
description: Turn a fixed mistake into the earliest check that catches its whole class, proven to fail on the old code; or turn instruction-file rules, or past bug fixes, into checks
disable-model-invocation: true
---

Invoke the agent-skills:shift-left skill.

$ARGUMENTS

`$ARGUMENTS` selects the mode: `rules` turns CLAUDE.md/AGENTS.md rules a tool can enforce into checks; `history` mines past fix and revert commits (agree a budget and range first); anything else (or empty) works on the most recent fix.

1. Name the bug and its class of mistake. If there is no class wider than the one bug, say so in one line and stop.
2. Pick the earliest check that catches the whole class: a type, then a lint rule, an assert at the boundary, a test, a hook or CI step, and only last a one-line instruction-file rule.
3. In a scratch copy, prove it fails on the code before the fix and passes after it; report other hits in the codebase.
4. Show the fix, the proposed check and the proof, then ask: add, change or skip. Write nothing until the user says yes.
5. On yes, add the check in its own commit and delete any prose rule it replaces.
