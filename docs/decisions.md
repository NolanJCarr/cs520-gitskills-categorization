# Decision log

Every project decision, newest first, with why we made it and what else we considered. Add new entries at the top.

## RQ3 coded at scale with the model

*2026-12-01*

**Decision:** Extend RQ3 with Claude (`claude-opus-5-5`, effort high) coding 200 more versions per task with the readers' checklists, rules and verdict definitions, and report its shares as the main RQ3 estimate. The human reading stays as the case study and as the check on the model. This changes the scope set on 2026-11-04 ("a case study, not a dataset-wide estimate"). The rules and pass mark were committed before any model output (docs/rq3.md, "Extension").

**Why:** With 10 versions per task, the general shares had 95% intervals of 40–94%, too wide to compare the tasks, and two people couldn't read hundreds of skills before the deadline. The prompt quotes the readers' rules verbatim. It was checked on the 9 calibration versions (8 of 9 verdicts, 96.5% of checklist items) and not changed. On the 30 human-coded versions it reached 27 of 30 verdicts (κ 0.83) and 94.8% of checklist items, above the fixed pass mark of κ 0.60 and 90%, Against each reader's own form, before discussion, it agreed about as well as the readers agreed with each other (κ 0.89 and 0.66, against 0.67 on the same 30). It called 25 of the 30 general where the readers called 23 (both of its general-or-not disagreements said general where the readers said no), so the shares may run about 7 points high; even 7 points lower, each task stays mostly general. At scale, commit messages generalize in 89% of versions (84–93%), code review in 73% (66–79%) and tests in 71% (65–77%); χ² 21.8, df 2, p < 0.001, Cramér's V 0.19. The human sample's apparent tie between tests and commit messages didn't hold. No refusal fallback was set, so every coding comes from the same model; there were no errors or refusals. The cost was about $17 at list price.

**Considered:** Reading more versions by hand (20 per task would still leave intervals of about ±17 points); Claude Haiku 5.5, which labeled RQ1 (cheaper, but this is a judgment task and the model must stand in for the readers); tuning the prompt on the one calibration disagreement (one example would overfit); keeping RQ3 as a case study only.

## RQ3 results

*2026-12-01*

> Partly superseded by "RQ3 coded at scale with the model" above: with 200 versions per task, tests (71%) and code review (73%) generalize less than commit messages (89%). The apparent tie between tests and commit messages below came from 10 versions per task and didn't hold.

**Decision:** Report RQ3 from the resolved `docs/rq3/final.csv`: 23 of 30 versions could be one general skill for their task (8 as is, 15 with settings), and 7 could not. Agreement is reported from the two forms as handed in, over the 30 original sample rows: same verdict for 24 of 30, Cohen's κ 0.68 (approx. 95% interval 0.45–0.91; by task 0.51, 0.64 and 0.85), and 93–96% agreement on checklist items (κ 0.86–0.92).

**Why:** The result contradicts one of the expectations written before reading. Tests were expected to generalize poorly, but 8 of 10 test versions could be one general skill with settings such as the framework profile, about the same as commit messages (7 of 10). Every task has a shared core: 8, 11 and 12 checklist items appear in at least half the versions of commit messages, code review and tests. The 7 versions that were not general bundle the task with a project's own workflow, such as release gates, tracker updates, history rewriting or one app's fixtures and contracts. Calibration added checklist items (C13–C16, R14–R17, T14–T15) and fixed the rules before independent reading. A sampled version was replaced only when both readers marked it off task, which happened once (tests #1, replaced by reserve #11).

**Considered:** Percentile bootstrap intervals for κ, which the readers' own summary used (0.44–0.89 overall); the site uses the same approximate interval as every other κ in the project.

## RQ3 tasks and sample

*2026-12-01*

**Decision:** RQ3 reads three tasks: writing commit messages (E1), reviewing code changes (B1) and writing unit and integration tests (C1). For each task, a seeded draw (seed 1) gives 10 versions to read, 2 reserves and 3 calibration versions. Each comes from high-confidence final labels, is a body of 500 to 15,000 characters, sits in a non-fork operational project or personal configuration, and has one version per owner, with edited copies skipped. Two readers code each version against a per-task checklist and give a verdict: replaceable by a general skill as is, with settings, or not. Readers read the labeled snapshot, not GitHub. The protocol is in docs/rq3.md.

**Why:** The three tasks are among the most common in the labels (thousands of owners each) and come from three purpose groups. They span the range from a shared convention (commits) to stack-specific work (tests), and we wrote the expected result for each before reading, so the result can contradict it. Catalogs, templates and demos are left out because their skills are written to be general for others. Calibration versions are separate from the sample, so agreement is measured on versions nobody discussed. On 2026-12-01, 15 of the 30 GitHub copies no longer matched the labeled text, so the snapshot is the only stable thing to read.

**Considered:** Implementation planning instead of tests (a narrower spread of expected results); picking the most copied version of each task (it would favour general versions); reading live GitHub pages; letting the readers pick versions.

## Second repository review

*2026-11-05*

**Decision:** Report the second review of the 50 random repository labels as it came out: the two reviewers agree with each other more than with the model. Keep the repository labels as they are, show every reviewer's numbers on the site, and state that the model undercounts small catalogs, demos and templates.

**Why:** The TA asked for agreement between people on every label type, and repository labels had only one reviewer. Nolan blind-guessed the exact kind of the same 50 repositories Walter had reviewed. Walter and Nolan agreed on 38 of 50 (κ 0.67, approx. 95% interval 0.50–0.83). Walter's guess matched the model on 34 (κ 0.45) and Nolan's on 26 (κ 0.29, 0.09–0.50). After seeing the labels, Walter judged 39 right, 11 partly right and none wrong, and Nolan 27 right, 13 partly right and 10 wrong, so the accuracy depends a lot on who judges it. Both reviewers gave the same different label on 12 repositories: 5 catalogs, 4 demos or tutorials, 2 templates and 1 product companion, 10 of them labeled operational projects by the model. All 12 hold 6 skill files or fewer. The purpose labels pass the same test (each reviewer agrees with the model about as well as with the other reviewer), and the repository labels do not.

**Considered:** Relabeling repositories that the model called operational projects with a sharper rule for single-skill, teaching and starter repositories; reporting only the first reviewer's numbers, as before.

## RQ2 and RQ3 scope

*2026-11-04*

**Decision:** RQ2 reports only how much each purpose appears as exact copies across GitHub owners, with and without catalogs. Same-task comparison moves to RQ3, a small manual case study of about 10 variants from different owners for each of 3 common tasks. We drop the full near-copy run, similarity thresholds, families, automated label merging and estimates of writes versus adoptions. This replaces the draft RQ2 definitions and the earlier plan to pick RQ3 tasks from an RQ2 ranking of reinvention.

**Why:** The exact-copy analysis already exists and answers a clear question. A different hash only means different file content: it could be an edited copy or something written separately, so we state that limit rather than classify every case. Dataset-wide reinvention numbers would depend on task labels and thresholds that are hard to defend, and reading a few tasks closely keeps the work small and the claims easier to support. RQ3 is a case study and does not estimate reinvention across the dataset.

**Considered:** Near-copy detection across all skills, grouped into families, to report writes versus adoptions per purpose (proposed in issue #9); embedding similarity to match tasks; keeping the original RQ2 and its human check of skill pairs.

## RQ2 first result

*2026-11-04*

**Decision:** Report exact copies between owners per purpose as a first RQ2 result, and do not describe it as reuse against reinvention until near copies and rewrites are measured.

**Why:** Exact copies need no similarity threshold, so they can be measured before the team agrees the RQ2 definitions. 230,132 of 1,877,205 unique skills (12.3%) sit under two or more owners, and those make up 48.5% of files. 51.7% of copied skills reach exactly two owners, and 419 reach more than 100. Purposes differ only slightly (Cramér's V 0.07, 0.09 outside catalogs). Code construction and security stay near the top and version control and documentation near the bottom under each way of counting, but the full order moves (rank correlations 0.87 to 0.95), so the order of the middle groups should not be quoted. 655,452 unique skills (34.9%) appear only in catalogs. The dataset flags only 3 of 282,200 repositories as forks, so the draft test for unrelated owners barely filters anything, and two accounts may still belong to one person or team. There are no intervals yet, because a skill's copies do not split cleanly by owner, and the shares carry labeling errors.

**Considered:** Waiting for near copies before reporting anything; counting repositories instead of owners; a stricter test for unrelated owners, such as excluding copies with the same commit history.

## BLEU and semantic scores dropped

*2026-11-04*

**Decision:** Do not score the model-written task summaries with BLEU or semantic similarity. This replaces that part of the 2026-11-01 validation decision.

**Why:** These scores compare text, so they would measure the summaries and not the category labels, and the labels are what this project validates, using human review and Cohen's κ. If RQ2 matches tasks on the summaries, its planned check is people judging pairs of skills, which tests that matching directly. The TA mentioned these scores, and we did not confirm what they meant by them. Nothing had been built.

**Considered:** Scoring only the consistency of summaries between two model runs on 499 skills, with no human work; reference summaries written by two people.

## RQ1 statistics

*2026-11-03*

**Decision:** Lead with effect sizes: Cramér's V on purpose by repository type, Spearman correlations between rankings, and differences in file share with 95% intervals from resampling owners. Report chi-square but do not rely on it. Show shares with and without the residual group, and test the project and catalog comparison six ways.

**Why:** With 3.8M files almost any gap is significant, and copies of one skill are not independent, so chi-square p-values say little. Resampling owners respects that one owner's files move together and that a few huge repositories hold much of the data. The intervals cover this sampling only, not labeling errors, and are not adjusted for 14 comparisons. Non-software work, security, testing, documentation, version control, build and operations, and debugging have clear gaps that keep the same lean under all six counts. Agent engineering flips when each owner counts once (+2.2 points to −3.8) and in high-confidence labels (−2.0), so its lean toward projects is not a stable finding. Residual skills are shown both ways because mass-generated templates (53,129 unique skills from 528 owners) and stubs say little about what developers codify.

**Considered:** Chi-square p-values alone; standardized residuals per cell; a mixed model with owner as a random effect; excluding residual skills outright.

## Catalog and personal review results

*2026-11-03*

**Decision:** Report the catalog file share with its review result, and treat the personal configuration file share as likely too high. Keep the labels as the model gave them.

**Why:** Greg judged the exact code correct for 17 of 20 catalog labels (85%, 95% Wilson interval 64–95%) and 13 of 20 personal configuration labels (65%, 43–82%), picked by file count; the blind guess matched on 17 and 12. All 3 catalog misses were guessed as operational projects: applications that also carry large skill folders. Of the 8 personal configuration misses, 5 were guessed as catalogs, 2 as operational projects and 1 as a template. One repository with 110,654 files, 16% of all personal configuration files, was labeled personal with low confidence and guessed as a catalog; moving that one repository would take catalogs from 42.9% to 45.8% of files and personal configuration from 18.5% to 15.6%. Errors run both ways for catalogs, so 43% looks about right, but 20 repositories cannot pin it closely. This review does not measure catalogs the model gave another label.

**Considered:** Correcting individual labels by hand; estimating corrected shares from the review, which 20 items per label would leave very wide; checking the largest repositories one by one, since the top 10 of each label hold a quarter of its files.

## Review of catalog and personal labels

*2026-11-03*

**Decision:** One further repository review: 20 catalog and 20 personal configuration labels, with each repository picked in proportion to its skill files. No second reviewer on repository labels for now.

**Why:** RQ1 reports files, and these two labels hold 61% of them, but a random sample of repositories mostly finds small ones: the median catalog has 4 files, while the top 100 catalogs hold half of all catalog files. Weighting by files makes the result speak for the file shares in RQ1. It tests whether these labels are right, not how many catalogs the model missed. A second reviewer was the alternative, but the catalog finding is a main result and rested on 3 reviewed repositories, while human agreement is already measured on purpose labels.

**Considered:** A second reviewer on the 50 random repositories (still possible if the TA asks for agreement on repository labels); a uniform sample within each label; reviewing only the largest repositories.

## Repository review results

*2026-11-03*

**Decision:** Report repository label accuracy from a 50-item review by one person, and keep the project and catalog comparison provisional: blind exact-code agreement 34 of 50 (68%), Cohen's κ 0.45, approx. 95% interval 0.22–0.67.

**Why:** Walter judged the model's exact code correct for 39 of 50 repositories (78%, 95% Wilson interval 65–87%) and partly right for the other 11, with none wrong. The blind guess matched the top-level group on 45 of 50 (κ 0.51), but most repositories are in group P, so that figure says little. Of the 37 repositories the model called operational projects, the guess agreed on 26, and was a demo or tutorial for 5 and a catalog for 4. Reviewer notes often describe a repository that does more than one thing, such as a working app that is also a course assignment, or a single packaged skill that has no exact category. All 3 repositories the model called catalogs were guessed as catalogs, but 3 is too few to measure, so the review cannot yet support the project and catalog comparison in RQ1.

**Considered:** A further sample weighted toward catalogs (planned); a second reviewer of the same 50; treating the 78% as settled.

## Human-vs-human results

*2026-11-03*

**Decision:** Report top-level agreement between two reviewers of the same 50 purpose-v3 skills: 35 of 50 (70%), Cohen's κ 0.67, approx. 95% interval 0.52–0.81. Accuracy headlines stay with the first reviewer.

**Why:** The reviewers agreed with the model about as often as with each other: Oleg's blind guess matched its group on 38 of 50 (κ 0.73) and Nolan's on 33 of 50 (κ 0.62). The intervals overlap, so 50 items cannot rank these three figures. After seeing the label, Oleg judged 38 of 50 exact codes correct and Nolan 43, so the 76% accuracy depends partly on who judges it, and the two gave the same verdict on 42 skills. In 5 of the 15 disagreements the model chose code construction, and in 4 of those neither reviewer guessed that group, which fits the earlier finding that the model over-assigns it. The agreement covers top-level groups only.

**Considered:** Reporting the mean or pooled accuracy of both reviewers; a larger set before reporting anything.

## Second reviews

*2026-11-03*

**Decision:** Blind guesses on repository labels record the exact code, while purpose guesses stay at the top-level group. Each review's accuracy figures come from its first reviewer alone, and a second reviewer adds Cohen's κ between the two.

**Why:** RQ1 compares operational projects (P1) with catalogs (P2), and a top-level guess cannot tell them apart. The existing purpose set recorded only the group, so a second reviewer has to guess at that level to be comparable. Pooling two reviewers would count each item twice and make the intervals look narrower than they are.

**Considered:** Exact-code guesses on purpose labels too (needs a new set, so it cannot be compared with the existing 50 reviews); pooling both reviewers; a per-set setting for the guess level.

## Validation after TA feedback

*2026-11-01*

**Decision:** Add human-vs-human agreement on a sample of each label type, BLEU and semantic similarity on the model-written task summaries, and an Analysis page that sets out the analysis for each research question and every check on the model.

**Why:** At the mid-point meeting the TA asked for inter-annotator agreement on all labels, BLEU and semantic scores, and a review of what the model produces instead of blind trust. People cannot label 1.88M skills, so we read "all labels" as every label type, checked on a sample; this reading still needs confirming with the TA. BLEU compares text with reference text, so it fits the summaries and not the category codes. The existing review gives human-vs-model agreement but no human-vs-human number, and repository labels have no human check. The site also explained how skills get labeled better than how the labels answer the questions, and the RQ2 definitions on the new page are working drafts.

**Considered:** A second full model run as the other annotator (about $486 at the purpose-v3 run's cost, and it measures consistency, not correctness); BLEU on the category labels; semantic similarity only.

## purpose-v4 relabel and final labels

*2026-10-19*

**Decision:** Relabel the 256,243 code-construction skills that the v3 run labeled with medium or low confidence using purpose-v4 ("medium is not purpose"), and merge the result into one final run (purpose-final-20261019-183131). All other skills keep their v3 label.

**Why:** In the human review, half of the top-level disagreements were technology-as-medium skills put in code construction. The relabel cost $71.04. 47,634 relabeled skills (19%) left code construction, which brings its share from 19.1% to 16.6%; across the whole corpus, 95.7% of skills keep their v3 code. Of the 8 reviewed skills in the relabel, v4 fixed 4 that the review had marked wrong or partly wrong (JSX slide deck → L3, motion graphics → L4, personal project folders → M5, a Salesforce pitfalls guide → B1), kept the 1 correct one, and left 3 unfixed (game art, an agent plan-execution loop, a mobile UI skill). 64 skills refused in the relabel keep their v3 label. A blind review of 15 random skills that v4 moved out of code construction supports the move: the reviewer's top-level guess matched v4's group for 9 of 15 (60%) and was code construction for only 2 (13%), so v3's A label would have been the worse answer for most of them. v4's exact code was correct for 8 of 15 and correct or partly right for 12 (80%), so the moved skills are still harder to code than average.

**Considered:** Statistical correction of shares without relabeling; relabeling all A-coded skills, including high confidence (all 12 reviewed high-confidence labels were already correct).

## Human review results

*2026-10-19*

**Decision:** Report label accuracy from the 50-item review, and treat the code construction share as an upper bound until it is corrected.

**Why:** The primary code was correct for 38 of 50 skills (76%, 95% Wilson interval 63–86%) and correct or partly right for 45 (90%, 79–96%). The blind top-level guess matched the model for 38 of 50 (76%). Confidence is informative: all 12 high-confidence labels were correct, against 24 of 35 medium (69%; 86% counting partly right). The errors are systematic: 6 of the 12 top-level disagreements are skills the model put in code construction (A) while the reviewer chose tool operation, non-software work, agent workflow or code quality. Examples are a slide deck written in JSX, motion graphics rendered with HTML, personal project folders and a game-art brief: the model reads technology mentions as building software. Corrected codes were taken from the reviewer's notes where the dropdown was left empty.

**Considered:** A larger second review; prediction-powered correction of category shares from the review sample; a targeted rerun of A-coded skills with a sharper rule.

## Review size

*2026-10-19*

**Decision:** One reviewer (Oleg) reviews 50 random labels of the full purpose run (review set review-purpose-20261018-125507-1), down from ~100 with a second reviewer.

**Why:** Keeps the review feasible for one person. The cost is precision: with 50 items, an observed accuracy of about 85% carries a 95% margin of roughly ±10 points, and there is no reviewer-agreement (kappa) number. Both limits go in the threats to validity; the set can be extended later with the same seed order.

**Considered:** ~100 items with 50 double-reviewed; 384 items for ±5%.

## Full classification run

*2026-10-19*

**Decision:** Ran purpose-v3 on all 1,877,981 unique skills and context-v1 on all 282,200 repositories through the Message Batches API, then retried safety refusals on Sonnet 5.5 and Opus 5.5.

**Why:** Labeled 1,877,622 skills (99.98%; Haiku labeled all but 343, which went to Sonnet (309) and Opus (34)) and 282,184 repositories, for $519 in total ($485.84 purpose, $33.23 context). 359 skills and 16 repositories were refused by all three models, mostly security and GPU-kernel tooling. On the 499 skills it shares with pilot 4, the full run gives the same code 81% of the time, in line with the 85% run-to-run noise floor. Headline: code construction 19% of unique skills, non-software work 12%, agent engineering 10%, tool operation 10%; 15% generic boilerplate and 2.8% template families. Operational projects are 57.5% of repositories but hold only 29% of skill files, while catalogs are 11% of repositories and hold 43%. The first attempt crashed after 25 minutes because row-by-row result writes let the download connection drop; bulk ingestion fixed it. Raising requests in flight from 100k to 200k did not help, since batches then took 45–55 minutes instead of 20.

**Considered:** Direct API calls (twice the price); a stratified sample of about 200k skills.

## Purpose codebook v2

*2026-10-18*

**Decision:** purpose-v2: justification written before the code, new M7 (professional domain practice), a content_quality facet for mass-generated boilerplate, narrower H3, broader A5/M2/F4/J3, stricter secondary codes. Context runs can now cover exactly the repositories of a purpose run.

**Why:** In pilot 1 (100 skills) 19% of labels were low confidence, several justifications named a better code than the chosen one, H3 absorbed non-software planning, and legal or clinical skills were scattered. On the same 100 skills, v2 raised high-confidence labels from 17% to 33% and cut low-confidence ones to 7%.

**Considered:** Raising model effort instead of changing the prompt; adding many more leaf codes.

## Run-to-run stability

*2026-10-18*

**Decision:** Measure noise by repeating a run with the same codebook, prompt and skills before reading anything into differences between codebook versions.

**Why:** Two purpose-v2 runs on the same 100 skills agreed on 85% of codes (Cohen's κ 0.84) and 87% of groups (κ 0.85), while v1 and v2 agreed on only 47–56%, so the v1-to-v2 change is mostly systematic. Confidence predicts stability: high-confidence labels never changed, medium kept 79–80%, low only 57–67%, so low and medium labels are the ones to review and adjudicate.

**Considered:** Majority vote over three runs for every skill (planned for the final run if budget allows).

## Pilot 3 (500 fresh skills)

*2026-10-18*

**Decision:** purpose-v2 holds up at 500 skills (31% high, 62% medium, 7% low confidence), with open questions for v3: the A5 boundary, mass-generated skill families, and rarely used codes.

**Why:** A5 (framework/platform usage) is the largest code at 11% and the most contested, against A4, A1, A3 and I2: library guides land in A5 whatever layer they serve. 16% of skills are generic boilerplate, including families of templated skills ("u07958-…-for-eldercare-coordination") that fall into Z1 with low confidence. 15 codes have 3 or fewer of 500 skills. Repository context: 38% catalogs, 37% operational projects, 16% personal configuration; security (69%), non-software (66%) and agent-engineering (63%) skill files mostly sit in catalogs, while code construction and version control skills sit in operational projects.

**Considered:** Freeze v2 as is; split A5 by layer; merge rare codes after the full run instead of before.

## Purpose codebook v3 (pilot 4)

*2026-10-18*

**Decision:** purpose-v3: A5 is a pure library and platform reference code (the layer goes in tech_stack), new Z3 for mass-generated template families, sharper J2, G1/B1, C4/B1 and L1/A4 edges. Pilot 4 ran through the Batches API to test the path the full run uses.

**Why:** On 500 fresh skills, compared with v2 on another 500: A5 fell from 11% to 7%, and A5 conflicts with A4, A1 and A3 dropped from 53 to 31 mentions. Z3 caught 17 template-family skills (3.4%), Z1 fell from 7 to 5, and B1 high confidence rose from 18% to 56%. Remaining edges: Z2/Z3, B1/G1, B1/C4 and J1/J2. Confidence stayed at 28% high, 66% medium and 5% low. The batch run cost $0.00026 per skill, and 1 of 500 requests was refused by the safety classifier.

**Considered:** Freeze v2; more codes for the remaining edges.

## Model settings

*2026-10-18*

**Decision:** Claude Haiku 5.5 with structured JSON output, low effort, cached codebook system prompt; Message Batches API for large runs.

**Why:** Classification does not need deep reasoning; batches halve the price. A full pass over 1.88M skills is estimated at $150–300.

**Considered:** Larger models for adjudication only, if pilots show low agreement.

## Research questions

*2026-10-17*

**Decision:** RQ1 and RQ2 in full, RQ3 as a focused case study.

**Why:** Accepted challenge papers have 2 to 3 RQs (median 2 across 17 papers from 2024–2026). Purpose taxonomies of skills already exist for marketplaces; GitHub-wide data, repository context and copy-versus-reinvention are new.

**Considered:** RQ1 only; all three in full depth.

## What to classify

*2026-10-17*

**Decision:** One label per unique content (file SHA), pushed to every copy; pilot on the authors' 13,000-skill uniform sample, then all 1.88M unique contents.

**Why:** 50.5% of the 3.8M files are byte-identical copies, so classifying unique contents avoids paying for copies. RQ2 needs every content labeled.

**Considered:** A ~200k stratified sample; the 13k sample only.

## Where the pipeline runs

*2026-10-17*

**Decision:** Locally, in a DuckDB file that is never committed. Only small JSON summaries are committed and shown on this site.

**Why:** The dataset is parquet and the analysis is mostly GROUP BY over millions of rows, which DuckDB does well with no server. The database is several GB and many skill texts come from unlicensed repositories, so they are not re-hosted.

**Considered:** Cloudflare Workflows with D1 and R2 (needs a paid plan); SQLite; Postgres.

## Building the taxonomy

*2026-10-17*

**Decision:** Start from a seed taxonomy (13 groups with 55 codes, plus 2 residual codes) drafted from prior work, and revise it from pilot runs.

**Why:** Faster than full open coding; prior taxonomies (SWEBOK, skill-marketplace studies, context-file studies) cover most of the space.

**Considered:** Hybrid LLM induction plus team open coding; fully LLM-induced taxonomy.

## Repository context signals

*2026-10-17*

**Decision:** Dataset metadata plus README excerpt, topics and template flag fetched through the GitHub GraphQL API with the local gh login.

**Why:** The dataset has no READMEs. GraphQL fetches 50 repositories per query: about 15 minutes for the pilot, 4 to 8 hours for all 282k repositories.

**Considered:** Dataset metadata only; one REST call per repository (~56 hours).

## Validation

*2026-10-17*

**Decision:** Human review of ~100 random labels per final run: a blind one-click guess of the top-level group, then a verdict on the model's label.

**Why:** Reviewers who see the model's label first tend to accept it (anchoring), which inflates accuracy. The blind guess gives an unbiased top-level agreement at almost no extra effort.

**Considered:** Plain accept/correct review; reviewing only flagged items; fully blind labeling.
