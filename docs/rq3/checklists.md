# RQ3 checklists

**Final, 2026-12-01.** Calibration covered nine snapshots. These coding rules apply to the independent sample and any activated reserves.

Mark an item when the snapshot gives an instruction or models the practice in an endorsed example. Passing mentions, cautionary examples, and detection of a practice without adopting it do not count. A placeholder may show a general practice without establishing a project requirement. Record any uncaptured instruction briefly in the existing notes where relevant.

Code `on_task` separately from `verdict`. A snapshot is on task when it substantively does the sampled task, including when it also does something else. Use `as-is` when a general skill can reproduce its behavior through ordinary task input and discovery. Use `settings` for a bounded tool, convention, stack, or policy profile that would preserve its behavior. Use `no` when the skill requires substantial project knowledge, implements a distinct required deliverable, or does not do the sampled task. A workflow step directly supporting the task, such as staging files before committing or running newly written tests, can be part of the same task.

## Write commit messages (`commit`)

| Id | Item |
|---|---|
| C1 | Look at the changes first (git status, diff, staged files, or equivalents) |
| C2 | Keep commits atomic: one logical change, split or stage selectively |
| C3 | Use Conventional Commits types (feat, fix, etc.) |
| C4 | Use a scope in the subject, including an explicitly optional scope |
| C5 | Follow subject length, mood, capitalization, or punctuation rules |
| C6 | Explain what or why in the body, or follow body formatting or wrapping rules |
| C7 | Mark breaking changes or include issue, ticket, or other commit footers |
| C8 | Run checks before committing or follow an explicit hook policy |
| C9 | Confirm the proposed message or get explicit approval before committing |
| C10 | Follow rules about AI attribution or co-author lines |
| C11 | Follow rules about when to push or never push |
| C12 | Give example commit messages |
| C13 | Infer commit conventions from repository history or configuration |
| C14 | Screen changes for secrets or unintended files before staging or committing |
| C15 | Verify or report the commit result after committing |
| C16 | Restrict which branches may receive commits or when existing commits may be amended |

## Review code changes (`review`)

| Id | Item |
|---|---|
| R1 | Get the changes to review (diff, branch, staged files, PR) |
| R2 | Check correctness and bugs |
| R3 | Check security |
| R4 | Check performance |
| R5 | Check readability, style and maintainability |
| R6 | Assess tests and coverage |
| R7 | Check design and architecture |
| R8 | Check against project-specific rules or discover and apply local standards |
| R9 | Rank or label findings by severity |
| R10 | Follow a prescribed output structure, with file and line where requested |
| R11 | Suggest concrete fixes |
| R12 | Keep the review explicitly read-only |
| R13 | Use several review passes or sub-agents |
| R14 | Run validation commands or tests to substantiate the review |
| R15 | Assess user-facing interaction or accessibility |
| R16 | Specify what to report when findings are absent or validation is incomplete |
| R17 | Apply fixes or refactor the reviewed changes |

## Write unit and integration tests (`tests`)

| Id | Item |
|---|---|
| T1 | Specify what to test, including behavior, edge cases, or errors |
| T2 | Structure tests (Arrange-Act-Assert, Given-When-Then, or equivalent) |
| T3 | Follow explicit naming conventions for tests or files |
| T4 | Use a named test framework or tool |
| T5 | Use mocking, fakes, or test doubles |
| T6 | Use table-driven or parameterized tests |
| T7 | Manage fixtures, setup, cleanup, or state isolation |
| T8 | Distinguish unit, slice, integration, or other test levels |
| T9 | Meet an explicit coverage target |
| T10 | Specify where test files go |
| T11 | Run the tests or fix failures and rerun |
| T12 | Avoid brittle or nondeterministic tests (no implementation details, no sleeps, or similar rules) |
| T13 | Provide test code examples or templates |
| T14 | Use coverage reports to target gaps or verify coverage gains |
| T15 | Keep tests focused on a single behavior or use meaningful, specific assertions |

## Coding run

The reader labels are Nolan and Walter. The tiebreaker label is Oleg.

The two reader forms record independent coding for all 30 original sample snapshots and any activated reserve. The reader CSVs keep the original labels, the calibration rows, and blank coding fields for unused reserves. The final CSV records the consensus labels and uses the Oleg label for tiebreaks. When the readers agreed on task fit, verdict, and checklist, the final row uses the notes that identify more kinds of project-specific content. When the notes are equally detailed, the final row uses the notes from the Nolan form.

A reserve entered the final sample only when both independent readers marked the original row off task.

- Testing position 11 replaced position 1.
