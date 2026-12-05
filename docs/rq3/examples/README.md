# Example general skills

**These are illustrations, not results. Nobody has tested them.** RQ3 found that most versions of these three tasks could be replaced by one general skill with a few settings. These files show what such a skill could look like, built from what the coded versions have in common. Whether they actually work as well as the versions they would replace is an open question; testing that would mean running coding agents on real tasks with each skill, a separate study.

| Task | Example | Versions it is built from |
|---|---|---|
| Write commit messages | [commit/SKILL.md](commit/SKILL.md) | 199 coded by Claude, 89% judged general |
| Review code changes | [review/SKILL.md](review/SKILL.md) | 199 coded by Claude, 73% judged general |
| Write unit and integration tests | [tests/SKILL.md](tests/SKILL.md) | 199 coded by Claude, 71% judged general |

## How they were built

Each example has two parts: the steps, which any project would keep, and a settings table, which a project edits.

- **Steps from the shared core.** The checklist items found in at least half the coded versions (`src/lib/data/rq3.json`, `model.scale`) became the steps:
  - **Commit messages:** look at the changes first (81%), Conventional Commits types (74%), subject rules (70%), a body that explains why (62%), examples (62%), a scope (59%) and atomic commits (57%).
  - **Code review:**
    - output with file and line (89%), severity (83%), correctness (81%), getting the changes (76%) and readability (75%)
    - suggested fixes (71%), project rules (66%), design (62%), security (61%), performance (52%) and tests (51%)
  - **Tests:**
    - a named framework (90%), what to test (85%), fixtures and isolation (79%), examples (73%), mocking (72%) and naming (71%)
    - file location (64%), avoiding brittle tests (56%), test levels (56%), running them (53%) and focused assertions (51%)
- **Settings from what versions needed configured.** Items in fewer versions became settings with a default, rather than fixed steps. Examples: the push and attribution rules for commits (39% and 37%), and the coverage target for tests (15%). The settings that Claude named most often for versions judged "with settings" became the other rows:
  - **Commit messages (135 versions):** types (79), subject rules (56), scope (49), body (47), co-author or attribution lines (53), push rules (38) and language (25).
  - **Code review (119):** files and paths in scope (73), project rules (39), severity (38), the stack (36) and the output format (29).
  - **Tests (119):**
    - the mocking policy (64) and the framework (52, often Vitest, pytest or Jest)
    - naming (38), integration tests (29), assertions (29) and coverage (25)
- **A few steps added by us.** Some less common items are fixed steps rather than settings, because they are cheap safeguards:
  - **Commit messages:** don't stage unintended files or secrets (36% of versions), and report the commit afterwards (40%).
  - **Code review:** say what was checked when nothing is found (40%).
  - **Tests:** arrange, act, assert (42%).
- **Defaults chosen by us.** Each setting's default is a common, cautious choice: never push, read-only reviews, and infer the test framework from the project. These defaults are our judgment, not a finding.

The counts come from simple keyword matches on the model's short notes, so they're approximate.

## What these examples do not show

- **They are untested.** They have not been run against the versions they would replace.
- **They don't cover the versions judged not general:** 11%, 27% and 29% of the coded versions. Those bundle the task with one project's own workflow, such as release gates, tracker updates or one app's test fixtures.
- **Some versions need many settings.** About a quarter of the commit-message versions judged "with settings" listed five or more.
