# RQ3 protocol: can the versions of a common task be one general skill?

Written and committed on 2026-12-01, before anyone read the sampled skills. Changes after reading go in `docs/decisions.md` with the reason, and this file keeps the original rules.

**Question:** For three common tasks, what do versions written by different GitHub owners share, what is specific to their project, and could one general skill (with a few settings) replace them?

This is a case study of 30 skills. It describes these three tasks closely and does not estimate reinvention across the dataset.

## Tasks and expectations

The three tasks are among the most common in the final purpose labels and come from three different purpose groups. They were picked to span how well a task should generalize, and we record what we expect before reading so the result can contradict it:

| Task | Purpose code | Labeled versions (high confidence) | Eligible versions | Eligible owners | We expect |
|---|---|---|---|---|---|
| Write commit messages | E1 | 10,291 | 7,265 | 6,850 | Generalizes well: mostly one shared convention (Conventional Commits) with a few settings. |
| Review code changes | B1 | 22,801 | 13,624 | 13,164 | In between: a common review process, plus each team's own standards. |
| Write unit and integration tests | C1 | 11,734 | 6,639 | 6,476 | Generalizes poorly: depends on the language, framework and project layout. |

"Eligible" means after the filters below, counted as unique skill texts and as distinct owners.

## Sample

The command `npm run pipeline:cli -- rq3-sample 1` draws the sample (seed 1). The rules are in `pipeline/lib/rq3.ts`:

1. **Labels:** the final purpose run (`purpose-final-20261019-183131`), high confidence only, with the task's purpose code:
   - **Commit messages:** any E1 label.
   - **Code review:** B1 labels whose task object names code, a pull or merge request, a diff or changes, and not a plan or an audit.
   - **Tests:** C1 labels whose task verb is write, generate, create or add.
2. **Where it lives:** at least one copy is in a repository that isn't a fork and that the repository labels (`context-20261018-144151`) call an operational project (P1) or a personal configuration (U1). Catalogs, templates and demos are left out because their skills are written for others and are often general already. We want what developers wrote or adopted for their own work.
3. **Length:** a body of 500 to 15,000 characters, to skip stubs and keep each read to a few minutes.
4. **One version per owner:** a version counts for one owner only.
5. **Order:** a seeded hash of the content gives a fixed random order.
6. **No edited copies:** a version is skipped if it overlaps an already chosen one by Jaccard ≥ 0.5 or containment ≥ 0.8 on word 5-shingles. Seed 1 skipped none.
7. **Fifteen per task:**
   - Positions 1–10 are the **sample** that both readers code on their own.
   - Positions 11–12 are **reserves**: if a reader marks a sample version off task, the next reserve replaces it.
   - Positions 13–15 are for **calibration**: read together first to settle the checklist, and kept out of the agreement numbers.

`docs/rq3/sample.csv` lists the picks with their owner, repository, path and a GitHub link. It holds no skill text.

**Read the snapshot, not GitHub.** The dataset's file IDs are git blob hashes. On 2026-12-01, the GitHub copies of 15 of the 30 sample versions no longer matched the labeled text: 5 had been edited, 8 had moved or been deleted, and 2 repositories were gone. Readers therefore read the text the model labeled, which `rq3-sample` writes to `data/rq3/<task>/<position>-<sha>.md`. That folder is gitignored because many skills have no license. It is shared with the readers privately and never published. The GitHub link is only for context, such as the rest of the repository.

## Reading

Two readers code every sample version. A third team member settles disagreements.

1. **Calibration (together, about 1 hour):** read the 9 calibration versions and turn `docs/rq3/checklists.md` into one final checklist per task: the instructions a version of that task can contain. After this step the checklists don't change, unless a reader adds an "other" note.
2. **Independent reading (about 2–3 hours each):** each reader fills their own copy of `docs/rq3/form.csv`, named `form-<reader>.csv`, for the 30 sample versions without talking about them. If a version gets replaced, add its reserve too.
3. **Agreement:** compute agreement before any discussion (see Analysis).
4. **Resolving:** the readers discuss each disagreement. The third member decides any that are left, and the final values go in `docs/rq3/final.csv`.

### Form fields

| Field | Values | Meaning |
|---|---|---|
| `reader` | name | Who filled the row. |
| `on_task` | `yes` / `no` | Does the skill do the task? `no` brings in the next reserve. |
| `checklist` | item ids, `;`-separated, e.g. `C1;C3;C5` | Checklist items the version contains. |
| `project_specific` | free text | What only makes sense in this project: names, paths, commands, rules. |
| `specific_kinds` | any of `names;paths;stack;team-rules;commands;domain` | The kinds of project-specific content. |
| `verdict` | `as-is` / `settings` / `no` | Could one general skill for the task replace this version? |
| `settings` | free text | For `settings`: what the general skill would need to be told, such as the commit types, the ticket pattern or the test framework. |
| `reason` | one sentence | Why this verdict. |

**Verdicts:**
- **`as-is`:** a general skill for the task, with no project input, would do the same job. Nothing in the version would be missed.
- **`settings`:** a general skill plus a few named settings would do the same job. List them under `settings`.
- **`no`:** the version depends on project knowledge too large or too specific for settings, such as architecture, domain rules or internal APIs, or it combines the task with other jobs a general skill wouldn't do.

## Analysis

Agreement is computed on the 30 sample versions, before resolving:
- **Verdict:** Cohen's κ with an approximate 95% interval, across the three tasks together and per task.
- **Checklist:** for each version and item, whether both readers marked it the same way, reported as percent agreement and κ per task.

The results use the resolved values (`final.csv`). For each task:
- **The shared core:** checklist items that at least half the versions contain.
- **The settings:** the settings named for `settings` verdicts, grouped and counted.
- **The verdict split:** how many of the 10 versions are `as-is`, `settings` or `no`, compared with what we expected above.

We read the answer from the verdict split and the core. A large core with a few settings supports one general skill per task with project settings. A small core, or many `no` verdicts, means the versions only look alike from a distance.

## Limits

- **Small:** 10 versions per task describe these tasks and these owners, not every task.
- **Judged by people:** the verdict is a judgment. Two independent readers and their agreement show how much it depends on who reads.
- **Not every version:** the sample only covers working repositories and high-confidence labels. Catalog versions, which are often general already, are left out on purpose.
