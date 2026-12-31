---
name: as-test
description: Runs test-driven development for a feature, or reproduces a bug with a failing test before fixing it. Use only when the user types /as-test.
disable-model-invocation: true
---

<!-- Generated from .claude/commands/test.md by scripts/build-agy-skills.js. Do not edit. -->

Invoke the test-driven-development skill.

For new features:
1. Write tests that describe the expected behavior (they should FAIL)
2. Implement the code to make them pass
3. Refactor while keeping tests green

For bug fixes (Prove-It pattern):
1. Write a test that reproduces the bug (must FAIL)
2. Confirm the test fails
3. Implement the fix
4. Confirm the test passes
5. Run the full test suite for regressions

For browser-related issues, also invoke browser-testing-with-devtools to verify with Chrome DevTools MCP.
