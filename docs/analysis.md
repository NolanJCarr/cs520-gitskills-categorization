# Analysis plan

How the labels answer each research question, and what about them is still unchecked. The site shows a short version on its Results and Checks pages. Keep this file in step with `src/lib/project.ts`.

## RQ1: What do developers codify?

**Question:** What purposes do skills serve, and in which repository contexts (operational projects, catalogs, templates, demos, personal setups) do they appear?

**Method:** Two-level purpose taxonomy and a repository-context taxonomy, applied to every unique skill with Claude Haiku 5.5 and checked by human review.

- **What we count:** Each purpose three ways: unique skill contents, skill files (every copy) and distinct owners. Each repository once for its context.
- **What we measure:** The share of each purpose under all three counts, and the share of each purpose's files in each kind of repository.
- **What we compare:** Operational projects against catalogs, and unique contents against files, which shows how much copying changes the ranking.
- **How we read it:** If purposes differ between projects and catalogs, catalogs show what people collect rather than what projects use. A purpose that ranks higher by files than by unique contents owes part of its rank to copying.
- **How we check it:** Human review of the purpose labels by two people and repeat model runs so far. Repository labels have a random review of 50 by two people and a review of 40 picked by file count: catalog labels 85% exact, personal configuration labels 65%. On the random 50, the two reviewers agree with each other on the exact kind (κ 0.67) more than with the model (κ 0.45 and 0.29). Every repository where both reviewers agreed with each other but not the model holds 6 skill files or fewer, so file counts barely move, but the model undercounts small catalogs, demos and templates, and the share of repositories that are catalogs is probably too low.
- **So far:** Code construction is the largest purpose by every count: 16.6% of unique skills, 20.7% of files and 45% of owners. Non-software work is second by unique skills (12.5%) but sixth by owners, and copying barely changes the order of purposes (Spearman 0.98). Catalogs are 11% of repositories but hold 43% of skill files; operational projects are 58% and hold 29%. The purpose mix differs only modestly between them (Cramér's V 0.18). Catalogs lean toward non-software work (14.4% of files against 8.2%) and security, and projects toward testing, documentation and version control. Those leans hold under all six ways of counting; some others, such as agent engineering, do not.

## RQ2: How much is copied exactly?

**Question:** How much does each purpose appear as exact copies across GitHub owners?

**Method:** The share of unique skills found under two or more GitHub owners by content hash, broken down by purpose, with and without catalogs.

- **What we count:** Unique skills by purpose. A skill counts as copied when the same file hash sits under two or more GitHub owners.
- **What we measure:** For each purpose: the share of unique skills under two or more owners and under three or more, and the median number of owners when copied.
- **What we compare:** Purposes against each other, with and without catalogs, since catalogs hold 43% of skill files and could dominate the copy counts.
- **How we read it:** A high share means a purpose is often copied unchanged. A low share does not mean its skills were written separately, because a different hash could still be an edited copy.
- **How we check it:** The hash test involves no judgment, so the copy counts need no human check. The purpose shares carry the labeling errors measured for RQ1, and three other ways of counting keep a similar order (rank correlations 0.87 to 0.95). There are no intervals, because a skill's copies do not split cleanly by owner.
- **So far:** 12.3% of unique skills sit under two or more owners, and those copies make up 48.5% of skill files. Purposes differ only slightly (Cramér's V 0.07). Code construction (15.4%) and security (14.8%) are among the most copied, and version control (8.8%) and documentation (9.5%) among the least. Outside catalogs the share is 8.7%. Edited copies count as not copied and forks are mostly missing from the dataset, so these shares are a lower bound on copying, and they do not measure reinvention.

**Definitions**

- **Exact copy:** Byte-identical content (the same file hash) under two or more GitHub owners.
- **Different content:** A different hash only means different file content. It could be an edited copy or something written separately, so we do not classify it further.
- **Owner:** A GitHub account or organization, with repositories flagged as forks left out. Two accounts could still belong to one person or team.

## RQ3: Can it be generalized?

**Question:** For selected common tasks, could the different versions be generalized?

**Method:** A small case study of 3 common tasks: two people read 10 versions per task from different owners and compare them. The full protocol is in [rq3.md](rq3.md).

- **What we count:** 3 tasks picked to span how well a task should generalize: writing commit messages (expected to generalize well), reviewing code changes (in between) and writing unit and integration tests (expected to generalize poorly). Seeded draws from high-confidence labels in working repositories, one version per owner, give 10 versions per task that two people read, and 200 more per task that Claude codes with the same rules.
- **What we measure:** For each task: what the variants share, what is project-specific, and whether one general skill could cover them.
- **What we compare:** The selected tasks against each other, to see which generalize well and which do not.
- **How we read it:** A large shared part with small project-specific parts supports one general skill with project settings. Little in common means the variants only look alike from a distance, so separate skills may be reasonable. The human reading is a case study. The model extension estimates shares for the eligible versions of these three tasks, not for other tasks or for reinvention across the dataset.
- **How we check it:** Two people read the same examples, and we report where they agree and disagree.
- **So far:** Done (2026-12-01), in two parts.
  - **Coded by Claude (the main estimate):** after passing the check fixed in [rq3.md](rq3.md) (27 of 30 verdicts matched `final.csv`, κ 0.83, approx. 95% interval 0.65–1.00; 94.8% of checklist items), Claude coded 200 more versions per task. Of the 597 on task, these could be one general skill: commit messages 177 of 199 (89%, 95% Wilson interval 84–93%), code review 145 of 199 (73%, 66–79%), tests 142 of 199 (71%, 65–77%). The tasks differ (χ² 21.8, df 2, p < 0.001, Cramér's V 0.19): commit messages generalize more than the other two, which are about the same. Few versions work as is (21%, 13% and 12%); most need settings. In the validation the model called 25 of the 30 general where the readers called 23 (both of its general-or-not disagreements went that way), so these shares may run about 7 points high. Even 7 points lower, each task would still be mostly general (82%, 66% and 65%).
  - **Read by two people:** 23 of 30 versions could be one general skill: commit messages 3 as is, 4 with settings and 3 not general; code review 2, 6 and 2; tests 3, 5 and 2. With 10 per task the intervals are 40–94%, so this reading can't rank the tasks. Its apparent result that tests generalize as well as commit messages didn't hold at scale.
  - **Reader agreement:** before discussion the readers gave the same verdict for 24 of 30 (Cohen's κ 0.68, approx. 95% interval 0.45–0.91) and agreed on 93–96% of checklist items (κ 0.86–0.92). Every task has a shared core of 7 to 11 checklist items found in at least half of the versions Claude coded.
  - **Examples:** [rq3/examples/](rq3/examples/README.md) has one example general skill per task, built from the shared core and the most common settings. They are untested illustrations, not results.
  - **Reproduce:** `rq3-sample 1`, `rq3-scale-sample 2`, `rq3-code calibration|validation|scale`, then `rq3-analyze`, which writes `src/lib/data/rq3.json`.

## Known limits

What has not been checked about the model's output, and how it could be.

### Small catalogs and demos the model missed

The file-count review tests whether the catalog label is right, not how many catalogs got another label. In the random review of 50 repositories, both reviewers independently called 4 of the model's 37 operational projects catalogs and 4 demos or tutorials, and 12 repositories in all got a different label from both reviewers. All 12 hold 6 skill files or fewer, so file counts barely move, but the share of repositories that are catalogs, demos or templates is probably too low.

How it could be checked: Relabel small repositories that the model called operational projects with a sharper rule for single-skill and teaching repositories, or review large repositories with other labels, picked by file count.

### Human vs human on exact purpose codes

Two reviewers have been compared only at the top-level group, because the existing review set does not record an exact code blind.

How it could be checked: A later review set records the exact code blind from two reviewers, and we report Cohen's κ between them.

### Review of the final labels

The main accuracy figures come from the purpose-v3 labels. The final labels also include the purpose-v4 relabel, which changed the code of 4.3% of skills. A blind review of 15 skills it moved out of code construction found 8 right, 4 partly right and 3 wrong, and the guess matched the model's group on 9 (κ 0.53, approx. 95% interval 0.25–0.82). These skills were relabeled because their first label was unsure, so they are harder than average, and 15 is too few to say much.

How it could be checked: A new random review of the final labels, large enough to narrow the interval.

### Copying beyond exact copies

RQ2 counts identical files only. An edited copy counts as not copied, and GitHub code search only indexes forks with more stars than their parent, so the shares are a lower bound on copying.

How it could be checked: Near-copy detection across all unique skills, which we decided not to run (see the decision log).

### Intervals on the RQ2 shares

The copied shares have no intervals, because a skill's copies do not split cleanly by owner.

How it could be checked: A resampling method that handles skills shared between owners.

### Facets

Form, specificity, target agent, side effects and the other facets on the Results page have no human check.

How it could be checked: Add a facet to a review set before any finding relies on it.
