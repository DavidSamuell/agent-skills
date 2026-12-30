---
name: as-ship
description: Runs code, security and test reviews, then gives one GO or NO-GO decision with a rollback plan. Use only when the user types /as-ship.
disable-model-invocation: true
---

<!-- Generated from .claude/commands/ship.md by scripts/build-agy-skills.js. Do not edit. -->

Invoke the shipping-and-launch skill.

`/as-ship` is a **fan-out orchestrator**. It runs three specialist personas in parallel against the current change, then merges their reports into a single go/no-go decision with a rollback plan. The personas operate independently — no shared state, no ordering — which is what makes parallel execution safe and useful here.

## Phase A — Parallel fan-out

If you can start subagents (`invoke_subagent` in Antigravity CLI), start all three in one turn so they run in parallel. Give each one the full text of its persona file below, the change to review, and nothing from the other two. If you can't, work through the persona files one at a time and finish each report before opening the next file.

- `code-reviewer`: [references/code-reviewer.md](references/code-reviewer.md)
- `security-auditor`: [references/security-auditor.md](references/security-auditor.md)
- `test-engineer`: [references/test-engineer.md](references/test-engineer.md)

1. **`code-reviewer`** — Run a five-axis review (correctness, readability, architecture, security, performance) on the staged changes or recent commits. Output the standard review template.
2. **`security-auditor`** — Run a vulnerability and threat-model pass. Check OWASP Top 10, secrets handling, auth/authz, dependency CVEs. Output the standard audit report.
3. **`test-engineer`** — Analyze test coverage for the change. Identify gaps in happy path, edge cases, error paths, and concurrency scenarios. Output the standard coverage analysis.

Personas do not call each other, and each returns only its report.

## Phase B — Merge in main context

Once all three reports are back, the main agent (not a sub-persona) synthesizes them:

1. **Code Quality** — Aggregate Critical/Required findings from `code-reviewer` and any failing tests, lint, or build output. Resolve duplicates between reviewers.
2. **Security** — Promote any Critical/High `security-auditor` findings to launch blockers. Cross-reference with `code-reviewer`'s security axis.
3. **Performance** — Pull from `code-reviewer`'s performance axis; cross-check Core Web Vitals if applicable.
4. **Accessibility** — Verify keyboard nav, screen reader support, contrast (not covered by the three personas — handle directly here, or invoke the accessibility checklist).
5. **Infrastructure** — Env vars, migrations, monitoring, feature flags. Verify directly.
6. **Documentation** — README, ADRs, changelog. Verify directly.
7. **Understanding** — For agent-written code, look for a recorded perfect /explain-and-quiz score on the PR, ticket or notes, taken after the last code change. If there is none, list it under Recommended fixes and suggest /explain-and-quiz. It does not block GO on its own; the user decides.

## Phase C — Decision and rollback

Produce a single output:

```markdown
## Ship Decision: GO | NO-GO

### Blockers (must fix before ship)
- [Source persona: Critical finding + file:line]

### Recommended fixes (should fix before ship)
- [Source persona: Important finding + file:line]

### Acknowledged risks (shipping anyway)
- [Risk + mitigation]

### Rollback plan
- Trigger conditions: [what signals would prompt rollback]
- Rollback procedure: [exact steps]
- Recovery time objective: [target]

### Specialist reports (full)
- [code-reviewer report]
- [security-auditor report]
- [test-engineer report]
```

## Rules

1. Run the three Phase A personas in parallel when subagents are available. Otherwise run them one at a time, and do not let one report shape the next.
2. Personas do not call each other. The main agent merges in Phase B.
3. The rollback plan is mandatory before any GO decision.
4. If any persona returns a Critical finding, the default verdict is NO-GO unless the user explicitly accepts the risk.
5. **Skip the fan-out only if all of the following are true:** the change touches 2 files or fewer, the diff is under 50 lines, and it does not touch auth, payments, data access, or config/env. Otherwise, default to fan-out. `/as-ship` is designed for production-bound changes — when the blast radius is non-trivial, run the parallel review even if the diff looks small.
