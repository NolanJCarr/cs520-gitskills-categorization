# Process

How the categorization works, step by step, and the project timeline. The site's "How it works" page has the short version. The codebooks and prompts are versioned in `src/lib/taxonomy/`, and every run records its model, settings, prompt hash and selected items. How the labels answer the research questions is in [analysis.md](analysis.md), and why things are done this way is in [decisions.md](decisions.md).

## Pipeline

1. **Load the dataset.** GitSkills is loaded into a local DuckDB file in three stages: the authors' uniform sample of 13,000 unique skill contents (with every copy and repository they appear in), then the metadata of all 3.8M files and 282k repositories, then the text of all 1.88M unique contents. The sample flag is kept, so pilot runs stay comparable.
2. **Fetch repository signals.** The dataset has no READMEs. For each repository we fetch the README (first 8,000 characters), topics, and the template and archived flags from the GitHub GraphQL API, 50 repositories per query, with the local gh login.
3. **Classify skill purpose.** Claude Haiku 5.5 reads each unique skill (long files are cut to the first 12,000 and last 2,000 characters plus the headings in between) with the purpose codebook as a cached system prompt. It writes a short justification first, then a primary and optional secondary code, a one-line task summary, a normalized verb and object, and facets such as form, specificity, target agent, tools, side effects and language.
4. **Classify repository context.** Each repository is classified once from a profile of its metadata, skill files and README excerpt: operational project, catalog, template, demo, product companion or personal configuration. Every skill copy inherits its repository's context, which gives the purpose-by-context table for RQ1.
5. **Iterate the codebook.** Pilots on the 13k sample show where the codebook fails: a high share of "Other", low-confidence labels, frequent secondary pairs and justifications that argue for another code. Each revision becomes a new version; old runs keep the version they used, and a repeat run measures run-to-run noise.
6. **Run everything, then review.** The frozen codebook runs on all unique contents and repositories through the Message Batches API; Haiku's safety refusals are retried on Sonnet 5.5 and Opus 5.5. A reviewer then checks random labels, guessing before seeing the model's answer (the top-level group for skills, the exact code for repositories) so the agreement isn't inflated by anchoring. Systematic errors found there are fixed by relabeling the affected subset and merging it into the final labels.
7. **Analyze.** Labels are joined to every copy for counts by unique content, by file and by owner. RQ2 reports how much each purpose appears as exact copies across owners; RQ3 compares versions of a few common tasks by hand.

## Timeline

| Date | Milestone | Detail |
|---|---|---|
| 2026-09-24 | Team and project chosen | MSR 2027 Mining Challenge, GitSkills dataset. |
| 2026-10-13 | Project plan submitted | One-page plan with research questions, experiments and risks. |
| 2026-10-17 | Research and pipeline design | Related work, dataset deep dive, method and architecture decisions (see the decision log). |
| 2026-10-18 | Pilot pipeline | Sample, full metadata and full text loaded; GitHub signals for 281.6k repositories; four pilots (100 to 500 skills) with their repository contexts. |
| 2026-10-18 | Taxonomy iteration | purpose-v1 → v2 → v3 over four pilots; v3 frozen for the full run (Other under 2%). |
| 2026-10-19 | Full classification run | purpose-v3 on all 1,877,981 unique skills and context-v1 on all 282,200 repositories through the Batches API; 99.98% labeled for $519. |
| 2026-10-19 | Human review | 50 random labels of the full purpose run: 76% exact code, 90% exact or partly right, 76% blind top-level agreement. |
| 2026-11-03 | Second purpose review | A second person reviewed the same 50 skills: 70% blind top-level agreement between the two reviewers, Cohen's κ 0.67. |
| 2026-11-03 | Repository label review | 50 random context-v1 labels: 68% blind exact-code agreement (κ 0.45), 78% exact code, none judged wrong. |
| 2026-11-03 | Catalog and personal label review | 40 repositories picked by file count: catalog labels 85% exact code, personal configuration labels 65%. |
| 2026-11-03 | RQ1 analysis | Purposes counted by unique contents, files and owners; operational projects against catalogs, with Cramér's V 0.18 and owner-resampled intervals. |
| 2026-11-04 | RQ2 analysis | Exact copies between owners, per purpose: 12.3% of unique skills are copied, and purposes differ only slightly (Cramér's V 0.07). |
| 2026-12-01 | RQ3 coded at scale | Claude (claude-opus-5-5) coded with the readers' checklists after passing the fixed check on the 30 read versions (27 of 30 verdicts, κ 0.83), then coded 600 more: general shares 89%, 73% and 71% for commit messages, code review and tests (χ² p < 0.001, V 0.19). About $17 at list price. |
| 2026-12-01 | RQ3 reading and results | Nolan and Walter calibrated the checklists on 9 versions, then coded the 30 sample versions independently; Oleg settled disagreements. 23 of 30 versions could be one general skill; verdict agreement 24 of 30 (κ 0.68). |
| 2026-12-01 | RQ3 plan and sample | Protocol fixed before reading (docs/rq3.md); a seeded draw of 10 versions, 2 reserves and 3 calibration versions for each of commit messages, code review and tests, one per owner, from working repositories. |
| 2026-11-05 | Second repository review | A second person blind-guessed the same 50 repositories: the two reviewers agree with each other (κ 0.67) more than with the model (κ 0.45 and 0.29). |

What comes next is on the site's Overview page.

## Reproducibility

- **Dataset:** GitSkills, Destefanis et al., MSR 2027 (arXiv 2608.10906), Zenodo 10.5281/zenodo.21875637. The loaded revision is in `src/lib/data/dataset.json`.
- **Runs:** every run's model, codebook, prompt hash, seed and cost is on the site's Runs page and in `src/lib/data/runs.json`.
- **Running it:** see the README.
- **AI use:** Claude models label the data. The pipeline and the site were built with help from Claude Code, disclosed per the course policy.
