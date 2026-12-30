---
name: shift-left
description: Turns a mistake that was just fixed into the earliest automated check that would have caught every case like it (a type, lint rule, assert, test or hook), proves the check fails on the old code and passes on the fix, and asks the human before adding it. Use right after fixing a bug or mistake, whether the user reported it, a test or CI caught it, or the agent caught it in its own work. Also use when the user asks to "shift left", turn CLAUDE.md or AGENTS.md rules into checks, or mine past bug fixes for checks that would have prevented them. Not for new features, refactors or questions.
---

# Shift Left

## Overview

A regression test stops one bug from coming back. It does nothing for the next bug of the same kind. Shift-left asks a different question after every fix: what is the earliest check that would have caught every mistake like this one, and can it run on its own from now on? A type error at compile time beats a lint warning, a lint warning beats a failing test, and any of them beats a line in CLAUDE.md that the next session may ignore.

It proposes and proves; it never adds a check on its own. The human sees the fix, the proposed check and the evidence that it works, then decides.

## When to Use

- Right after you fix a bug or a mistake, from any source: the user reported it, a test or CI caught it, review found it, or you caught it in your own work
- The user asks to "shift left", "add a check so this never happens again", or "make this a lint rule"
- The user asks to turn rules in CLAUDE.md, AGENTS.md or similar files into checks (rules mode, below)
- The user asks which checks would have prevented past bugs (history mode, below)

**When NOT to use:**

- New features, refactors, performance work or plain questions: nothing was fixed
- The fix itself is not done or not verified yet: finish `debugging-and-error-recovery` first
- A one-off typo or a mistake with no wider class: say so in one line and move on

## The Process

### Step 1: Name the class of mistake

Write one sentence for the specific bug and one for its class. "`parseDate` accepted month 13" is the bug; "strings reach the date code without validation" is the class. The check targets the class. If you can't name a class wider than this one bug, the regression test from `debugging-and-error-recovery` is enough: say so in one line and stop.

### Step 2: Find the earliest check that catches the class

Go down this list and stop at the first one that would catch every case of the class, with few false alarms:

1. **A type**: make the wrong state unrepresentable (a validated `ISODate` type, a branded id, an enum instead of a string)
2. **A lint or static rule**: an existing rule turned on, a configured pattern ban, or a small custom rule
3. **An assert or guard** at the boundary where bad input enters
4. **A test**: a property test or a table of cases covering the class, not only the one input
5. **A hook or CI step**: a pre-commit check, a script in CI, a schema check
6. **Last resort, a one-line rule** in CLAUDE.md or AGENTS.md, only when no tool can check it

Prefer what the project already uses. Don't add a new linter or framework to catch one class of bug unless the user asks.

### Step 3: Prove it in a scratch copy

A check is only a check once you've seen it fail. In a scratch copy (a git worktree, a temporary branch or a stash; never the user's working tree):

1. Apply the check to the code **before** your fix. It must fail, and fail for the right reason.
2. Apply it to the code **after** your fix. It must pass.
3. Run it across the rest of the codebase and count other hits. Hits elsewhere are either more bugs of the same class (report them) or false alarms (narrow the check).

### Step 4: Show the human and ask

Stop and show three things, briefly:

```
Fix: parseDate accepted "2026-13-01" because the month wasn't range-checked. I added the check (src/date.ts:41).
Proposed check: an ISODate type that only parseDate can create, required at the API boundary,
so an unvalidated string fails to compile.
Proof: on the old code it fails to compile at 3 call sites; on the fixed code it passes. No other hits.
Add this check, change it, or skip it?
```

Then wait. Write nothing until the user says yes. If they say skip, move on without arguing. If they want a different kind of check ("make it a test"), go back to Step 3 with that kind.

### Step 5: Add it as its own change

After a yes: add the check in its own commit, separate from the fix, with a message that names the class of mistake. If it replaces an old CLAUDE.md or AGENTS.md line about the same mistake, delete that line in the same commit.

## Modes the user starts

These run only when the user asks (or calls `/shift-left rules` or `/shift-left history`), never on their own.

**Rules mode.** Read CLAUDE.md, AGENTS.md and similar instruction files. For each rule a tool could enforce ("never import from `internal/`", "always use the logger, not `console.log`"), propose the check that enforces it, prove it as in Step 3, and list the rules that only a person can judge. After the user approves a check, delete the prose rule it replaces. Prose rules that a check covers are noise the agent reads every session.

**History mode.** A long, budgeted run. Agree a budget (time or spend) and a range (e.g. the last 6 months) first. Read past fix and revert commits and linked issues, group them by class of mistake, and for each class propose the earliest check. Replay each proposed check against the commit before each fix to measure it. Report as "these 4 checks would have caught 11 of 37 past bugs", with the list. Add nothing until the user picks.

Wire approved checks into the pipeline as `ci-cd-and-automation` describes, so they run on every change.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "The regression test is enough" | It stops this bug. The next bug of the same class walks past it. |
| "I'll add the check now, it's obviously good" | Checks have costs (build time, false alarms, churn). The human decides. |
| "The check passes, so it works" | A check you've never seen fail may not check anything. Prove it on the old code. |
| "A CLAUDE.md line is quicker" | Prose is read sometimes and enforced never. Use it only when no tool can check the rule. |
| "Every fix needs a new check" | A one-off typo has no class. Say so in one line instead of asking. |
| "I'll bundle the check into the fix commit" | Then reverting one reverts both. Keep them separate. |

## Red Flags

- A check added without the user's yes
- A proposed check never run against the code before the fix
- A new tool or framework added to catch one bug
- A CLAUDE.md rule proposed where a type, lint rule or test would work
- The skill firing after a feature or refactor where nothing was fixed
- Rules or history mode started without the user asking

## Verification

- [ ] The class of mistake is named, wider than the single bug
- [ ] The proposed check is the earliest on the ladder that catches the class
- [ ] It failed on the pre-fix code and passed on the fixed code, in a scratch copy
- [ ] Other hits in the codebase were reported or the check was narrowed
- [ ] The user saw the fix, the check and the proof, and said yes before anything was written
- [ ] The check landed in its own commit; any prose rule it replaces was removed
