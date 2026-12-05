---
name: review
description: Review code changes and report findings ranked by severity. Use when the user asks for a code review of a diff, branch or pull request.
---

# Code review

<!-- RQ3 example, not tested: see docs/rq3/examples/README.md. -->

## Settings

Edit these for your project. Everything else in this skill stays the same.

| Setting | Default | Examples of other values |
|---|---|---|
| What to review | The current branch against the default branch, plus uncommitted changes | Staged changes only; a pull request number; given files |
| Project rules | Read `CONTRIBUTING.md`, `AGENTS.md` or `CLAUDE.md` if present | A rules folder; a style guide; a checklist file |
| Stack notes | None: infer from the code | "React + TypeScript; prefer hooks"; "Go: wrap errors with context" |
| Focus | Correctness first, then security, design, readability, performance, tests | Security only; UI and accessibility |
| Severity levels | `critical`, `major`, `minor`, `nit` | `blocker` / `should fix` / `optional` |
| Output format | One finding per item: severity, `file:line`, the problem, a suggested fix | A table; a pull-request comment |
| Validation | Don't run anything | A lint or test command to back up findings |
| Changes | Read-only: suggest fixes, don't apply them | Apply fixes after the review |

## Steps

1. **Get the changes** named in the settings. Read each changed file around the change, not just the diff lines.
2. **Read the project rules** in the settings, and note the ones that apply to these files.
3. **Check, in the order of the focus setting:**
   - **Correctness:** wrong conditions, unhandled errors and edge cases, broken callers, race conditions.
   - **Security:** untrusted input, secrets, injection, permissions.
   - **Design:** whether the change fits the existing structure, and duplication.
   - **Readability and style:** naming, clarity, and the project rules.
   - **Performance:** needless work in hot paths, N+1 queries, unbounded growth.
   - **Tests:** whether the change is tested, and whether the tests would catch a regression.
4. **Rank each finding** with the severity levels. Only report what you can point to in the code, with a concrete way it goes wrong.
5. **Write the report** in the output format, most severe first, each with a concrete fix.
6. **If you found nothing,** say so, and say what you checked and what you couldn't check.
