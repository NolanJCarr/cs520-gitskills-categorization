---
name: commit
description: Write a clear commit message and create the commit. Use when the user asks to commit changes or to write a commit message.
---

# Commit

<!-- RQ3 example, not tested: see docs/rq3/examples/README.md. -->

## Settings

Edit these for your project. Everything else in this skill stays the same.

| Setting | Default | Examples of other values |
|---|---|---|
| Commit types | `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` | Your own list, or `infer`: use the types already in `git log` |
| Scope | Optional, in parentheses: `feat(parser): …` | Required, from a fixed list; or never |
| Subject | Imperative mood, lower case after the colon, no final period, at most 72 characters | 50 characters; capitalized |
| Body | Only when the change isn't obvious from the subject; wrap at 72 | Always; a bullet list |
| Footers | `BREAKING CHANGE:` when behaviour breaks | A ticket reference such as `Refs: ABC-123` |
| Language | English | The language of the project |
| Attribution | No AI attribution or co-author lines | A fixed `Co-authored-by:` line |
| Checks before committing | None | A lint or test command; keep or skip hooks |
| Pushing | Never push | Push after committing; ask first |
| Branches | Don't commit to the default branch; never amend a pushed commit | No restriction |

## Steps

1. **Look at the changes first.** Run `git status` and `git diff` (and `git diff --staged` if files are staged). Don't write a message for changes you haven't read.
2. **Keep each commit to one logical change.** If the diff mixes unrelated changes, stage them separately and make one commit each. Don't stage files that look unintended, such as build output or anything that looks like a secret; ask the user about them.
3. **Run the checks** in the settings, if any. Stop and report if they fail.
4. **Write the message:**
   - Subject: `type(scope): summary`, following the subject rules in the settings.
   - Body, when needed: what changed and why, not how. The diff already shows how.
   - Footers, when they apply.
5. **Commit**, following the attribution, branch and pushing settings.
6. **Report** the commit hash and subject, and anything you left unstaged.

## Examples

```
fix(auth): reject expired refresh tokens

Expired tokens were accepted until the next restart because the
expiry was only checked when the cache was built.
```

```
docs: explain how to run the pipeline on Windows
```

```
feat(api)!: return paged results from /items

BREAKING CHANGE: /items now returns { items, next } instead of an array.
```
