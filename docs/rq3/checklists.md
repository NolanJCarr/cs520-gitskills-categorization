# RQ3 checklists

**Draft, written before reading.** In calibration the two readers go through the 9 calibration versions (`role = calibration` in `form.csv`) and add, merge, reword or drop items until each list covers what those versions contain. Then mark it final with the date. After that the ids don't change, and anything new goes under "other" in the form.

Mark an item when the version tells the agent to do it or follows it in its examples. Mentioning it in passing doesn't count.

## Write commit messages (`commit`)

| Id | Item |
|---|---|
| C1 | Look at the changes first (git status, diff, staged files) |
| C2 | Keep commits atomic: one logical change, split or stage selectively |
| C3 | Conventional Commits types (feat, fix, …) |
| C4 | A scope in the subject |
| C5 | Subject rules: length limit, imperative mood, capitalization, no period |
| C6 | A body that explains what or why, with a wrapping limit |
| C7 | Footers: breaking changes, issue or ticket references |
| C8 | Run checks before committing (lint, tests, hooks) |
| C9 | Ask the user to confirm the message before committing |
| C10 | Rules about AI attribution or co-author lines |
| C11 | Rules about pushing or never pushing |
| C12 | Example messages |

## Review code changes (`review`)

| Id | Item |
|---|---|
| R1 | Get the changes to review (diff, branch, staged files, PR) |
| R2 | Check correctness and bugs |
| R3 | Check security |
| R4 | Check performance |
| R5 | Check readability, style and maintainability |
| R6 | Check tests and coverage |
| R7 | Check design and architecture |
| R8 | Check against project-specific rules or standards |
| R9 | Rank findings by severity |
| R10 | A fixed output format (findings with file and line) |
| R11 | Suggest or apply fixes |
| R12 | Read-only: don't change the code |
| R13 | Several passes or sub-agents |

## Write unit and integration tests (`tests`)

| Id | Item |
|---|---|
| T1 | What to test: behaviour, edge cases, errors |
| T2 | Test structure (Arrange-Act-Assert, Given-When-Then) |
| T3 | Naming conventions for tests and files |
| T4 | A named framework or tools (pytest, Jest, JUnit, Go testing, …) |
| T5 | Mocking, fakes and test doubles |
| T6 | Table-driven or parameterized tests |
| T7 | Fixtures, setup and cleanup |
| T8 | Unit and integration split |
| T9 | A coverage target |
| T10 | Where test files go |
| T11 | Run the tests and fix until they pass |
| T12 | Avoid brittle tests (no implementation details, no sleeps) |
| T13 | Code examples or templates |
