// Hand-maintained project narrative: research questions, their analysis plan, validation checks, milestones and the decision log.
// Update this file as the project moves; the Overview, Analysis and Process pages render it.

export type Status = 'done' | 'active' | 'next' | 'later';

export interface AnalysisPlan {
	count: string;
	measure: string;
	compare: string;
	read: string;
	trust: string;
	soFar: string;
	/** The terms this question's analysis relies on. */
	definitions?: { term: string; meaning: string }[];
}

export const project = {
	title: 'What do developers codify in agent skills?',
	course: 'CS 520, UMass Amherst, Fall 2026',
	track: 'MSR 2027 Mining Challenge: GitSkills dataset',
	team: ['Nolan Carreiro', 'Walter Lloyd', 'Oleg Polin', 'Grigory Shvechkov'],
	summary:
		'Agent skills (SKILL.md files) package instructions that coding agents load on demand. Developers copy them between repositories by hand, since there is no package manager. We build a taxonomy of what skills are for and where they live, measure how much each purpose appears as exact copies across GitHub owners, and compare versions of a few common tasks by hand to see whether one general skill could cover them.'
};

export const researchQuestions: { id: string; title: string; question: string; method: string; status: Status; analysis: AnalysisPlan }[] = [
	{
		id: 'RQ1',
		title: 'What do developers codify?',
		question: 'What purposes do skills serve, and in which repository contexts (operational projects, catalogs, templates, demos, personal setups) do they appear?',
		method: 'Two-level purpose taxonomy and a repository-context taxonomy, applied to every unique skill with Claude Haiku 5.5 and checked by human review.',
		status: 'done',
		analysis: {
			count: 'Each purpose three ways: unique skill contents, skill files (every copy) and distinct owners. Each repository once for its context.',
			measure: "The share of each purpose under all three counts, and the share of each purpose's files in each kind of repository.",
			compare: 'Operational projects against catalogs, and unique contents against files, which shows how much copying changes the ranking.',
			read: 'If purposes differ between projects and catalogs, catalogs show what people collect rather than what projects use. A purpose that ranks higher by files than by unique contents owes part of its rank to copying.',
			trust: 'Human review of the purpose labels by two people and repeat model runs so far. Repository labels have a random review of 50 (exact code κ 0.45) and a review of 40 picked by file count: catalog labels 85% exact, personal configuration labels 65%. Each repository review has one reviewer, and neither measures how many catalogs got another label, so the context comparisons stay provisional.',
			soFar: "Code construction is the largest purpose by every count: 16.6% of unique skills, 20.7% of files and 45% of owners. Non-software work is second by unique skills (12.5%) but sixth by owners, and copying barely changes the order of purposes (Spearman 0.98). Catalogs are 11% of repositories but hold 43% of skill files; operational projects are 58% and hold 29%. The purpose mix differs only modestly between them (Cramér's V 0.18). Catalogs lean toward non-software work (14.4% of files against 8.2%) and security, and projects toward testing, documentation and version control. Those leans hold under all six ways of counting; some others, such as agent engineering, do not."
		}
	},
	{
		id: 'RQ2',
		title: 'How much is copied exactly?',
		question: 'How much does each purpose appear as exact copies across GitHub owners?',
		method: 'The share of unique skills found under two or more GitHub owners by content hash, broken down by purpose, with and without catalogs.',
		status: 'done',
		analysis: {
			count: 'Unique skills by purpose. A skill counts as copied when the same file hash sits under two or more GitHub owners.',
			measure: 'For each purpose: the share of unique skills under two or more owners and under three or more, and the median number of owners when copied.',
			compare: 'Purposes against each other, with and without catalogs, since catalogs hold 43% of skill files and could dominate the copy counts.',
			read: 'A high share means a purpose is often copied unchanged. A low share does not mean its skills were written separately, because a different hash could still be an edited copy.',
			trust: "The hash test involves no judgment, so the copy counts need no human check. The purpose shares carry the labeling errors measured for RQ1, and three other ways of counting keep a similar order (rank correlations 0.87 to 0.95). There are no intervals, because a skill's copies do not split cleanly by owner.",
			soFar: "12.3% of unique skills sit under two or more owners, and those copies make up 48.5% of skill files. Purposes differ only slightly (Cramér's V 0.07). Code construction (15.4%) and security (14.8%) are among the most copied, and version control (8.8%) and documentation (9.5%) among the least. Outside catalogs the share is 8.7%. Edited copies count as not copied and forks are mostly missing from the dataset, so these shares are a lower bound on copying, and they do not measure reinvention.",
			definitions: [
				{ term: 'Exact copy', meaning: 'Byte-identical content (the same file hash) under two or more GitHub owners.' },
				{ term: 'Different content', meaning: 'A different hash only means different file content. It could be an edited copy or something written separately, so we do not classify it further.' },
				{ term: 'Owner', meaning: 'A GitHub account or organization, with repositories flagged as forks left out. Two accounts could still belong to one person or team.' }
			]
		}
	},
	{
		id: 'RQ3',
		title: 'Can it be generalized?',
		question: 'For selected common tasks, could the different versions be generalized?',
		method: 'A small case study of 3 common tasks: two people read about 10 variants per task from different owners and compare them.',
		status: 'next',
		analysis: {
			count: 'About 10 variants from different owners for each of 3 common tasks, such as writing commit messages, reviewing code and planning implementation. The existing labels find candidates, and reading the skills confirms they do the same task.',
			measure: 'For each task: what the variants share, what is project-specific, and whether one general skill could cover them.',
			compare: 'The selected tasks against each other, to see which generalize well and which do not.',
			read: 'A large shared part with small project-specific parts supports one general skill with project settings. Little in common means the variants only look alike from a distance, so separate skills may be reasonable. This is a case study, not a dataset-wide estimate of reinvention.',
			trust: 'Two people read the same examples, and we report where they agree and disagree.',
			soFar: 'Not started.'
		}
	}
];

/** What has not been checked about the model's output, and how it could be; the Analysis page shows the measured checks from the exported data. */
export const validationChecks: { title: string; gap: string; plan: string }[] = [
	{
		title: 'Catalogs the model missed',
		gap: 'The file-count review tests whether the catalog label is right, not how many catalogs got another label. In the random review, the reviewer guessed catalog for 4 of the 37 repositories labeled operational projects.',
		plan: 'Review large repositories with other labels, picked by file count.'
	},
	{
		title: 'Human vs human on repository labels',
		gap: 'Each repository review has one reviewer, so a human-vs-human number exists only for purpose labels.',
		plan: 'A second person reviews one of the existing repository sets, if the TA asks for agreement on every label type.'
	},
	{
		title: 'Human vs human on exact purpose codes',
		gap: 'Two reviewers have been compared only at the top-level group, because the existing review set does not record an exact code blind.',
		plan: "A later review set records the exact code blind from two reviewers, and we report Cohen's κ between them."
	},
	{
		title: 'Review of the final labels',
		gap: 'The accuracy figures come from the purpose-v3 labels. The final labels also include the purpose-v4 relabel, which changed the code of 4.3% of skills.',
		plan: 'A new random review of the final labels, large enough to narrow the interval.'
	},
	{
		title: 'Copying beyond exact copies',
		gap: 'RQ2 counts identical files only. An edited copy counts as not copied, and GitHub code search only indexes forks with more stars than their parent, so the shares are a lower bound on copying.',
		plan: 'Near-copy detection across all unique skills, which we decided not to run (see the decision log).'
	},
	{
		title: 'Intervals on the RQ2 shares',
		gap: "The copied shares have no intervals, because a skill's copies do not split cleanly by owner.",
		plan: 'A resampling method that handles skills shared between owners.'
	},
	{
		title: 'Facets',
		gap: 'Form, specificity, target agent, side effects and the other facets on the Results page have no human check.',
		plan: 'Add a facet to a review set before any finding relies on it.'
	}
];

export const milestones: { date: string; title: string; detail: string; status: Status }[] = [
	{ date: '2026-09-24', title: 'Team and project chosen', detail: 'MSR 2027 Mining Challenge, GitSkills dataset.', status: 'done' },
	{ date: '2026-10-13', title: 'Project plan submitted', detail: 'One-page plan with research questions, experiments and risks.', status: 'done' },
	{ date: '2026-10-17', title: 'Research and pipeline design', detail: 'Related work, dataset deep dive, method and architecture decisions (see the decision log).', status: 'done' },
	{ date: '2026-10-18', title: 'Pilot pipeline', detail: 'Sample, full metadata and full text loaded; GitHub signals for 281.6k repositories; four pilots (100 to 500 skills) with their repository contexts.', status: 'done' },
	{ date: '2026-10-18', title: 'Taxonomy iteration', detail: 'purpose-v1 → v2 → v3 over four pilots; v3 frozen for the full run (Other under 2%).', status: 'done' },
	{ date: '2026-10-19', title: 'Full classification run', detail: 'purpose-v3 on all 1,877,981 unique skills and context-v1 on all 282,200 repositories through the Batches API; 99.98% labeled for $519.', status: 'done' },
	{ date: '2026-10-19', title: 'Human review', detail: '50 random labels of the full purpose run: 76% exact code, 90% exact or partly right, 76% blind top-level agreement.', status: 'done' },
	{ date: '2026-11-03', title: 'Second purpose review', detail: 'A second person reviewed the same 50 skills: 70% blind top-level agreement between the two reviewers, Cohen\'s κ 0.67.', status: 'done' },
	{ date: '2026-11-03', title: 'Repository label review', detail: '50 random context-v1 labels: 68% blind exact-code agreement (κ 0.45), 78% exact code, none judged wrong.', status: 'done' },
	{ date: '2026-11-03', title: 'Catalog and personal label review', detail: '40 repositories picked by file count: catalog labels 85% exact code, personal configuration labels 65%.', status: 'done' },
	{ date: '2026-11-03', title: 'RQ1 analysis', detail: "Purposes counted by unique contents, files and owners; operational projects against catalogs, with Cramér's V 0.18 and owner-resampled intervals.", status: 'done' },
	{ date: '2026-11-04', title: 'RQ2 analysis', detail: 'Exact copies between owners, per purpose: 12.3% of unique skills are copied, and purposes differ only slightly (Cramér\'s V 0.07).', status: 'done' },
	{ date: '2026-11-05', title: 'Mid-point check-in', detail: 'RQ1 and RQ2 results from the full run, and the RQ3 plan.', status: 'next' },
	{ date: 'Nov–Dec', title: 'RQ3 case study', detail: 'Two people compare about 10 variants per task for 3 common tasks.', status: 'later' },
	{ date: '2026-12-15', title: 'Final report', detail: 'Course deadline. The MSR challenge deadline (4 pages, anonymized) is Dec 23.', status: 'later' }
];

export const decisions: { date: string; topic: string; decision: string; why: string; alternatives: string }[] = [
	{
		date: '2026-11-04',
		topic: 'RQ2 and RQ3 scope',
		decision: 'RQ2 reports only how much each purpose appears as exact copies across GitHub owners, with and without catalogs. Same-task comparison moves to RQ3, a small manual case study of about 10 variants from different owners for each of 3 common tasks. We drop the full near-copy run, similarity thresholds, families, automated label merging and estimates of writes versus adoptions. This replaces the draft RQ2 definitions and the earlier plan to pick RQ3 tasks from an RQ2 ranking of reinvention.',
		why: 'The exact-copy analysis already exists and answers a clear question. A different hash only means different file content: it could be an edited copy or something written separately, so we state that limit rather than classify every case. Dataset-wide reinvention numbers would depend on task labels and thresholds that are hard to defend, and reading a few tasks closely keeps the work small and the claims easier to support. RQ3 is a case study and does not estimate reinvention across the dataset.',
		alternatives: 'Near-copy detection across all skills, grouped into families, to report writes versus adoptions per purpose (proposed in issue #9); embedding similarity to match tasks; keeping the original RQ2 and its human check of skill pairs.'
	},
	{
		date: '2026-11-04',
		topic: 'RQ2 first result',
		decision: 'Report exact copies between owners per purpose as a first RQ2 result, and do not describe it as reuse against reinvention until near copies and rewrites are measured.',
		why: "Exact copies need no similarity threshold, so they can be measured before the team agrees the RQ2 definitions. 230,132 of 1,877,205 unique skills (12.3%) sit under two or more owners, and those make up 48.5% of files. 51.7% of copied skills reach exactly two owners, and 419 reach more than 100. Purposes differ only slightly (Cramér's V 0.07, 0.09 outside catalogs). Code construction and security stay near the top and version control and documentation near the bottom under each way of counting, but the full order moves (rank correlations 0.87 to 0.95), so the order of the middle groups should not be quoted. 655,452 unique skills (34.9%) appear only in catalogs. The dataset flags only 3 of 282,200 repositories as forks, so the draft test for unrelated owners barely filters anything, and two accounts may still belong to one person or team. There are no intervals yet, because a skill's copies do not split cleanly by owner, and the shares carry labeling errors.",
		alternatives: 'Waiting for near copies before reporting anything; counting repositories instead of owners; a stricter test for unrelated owners, such as excluding copies with the same commit history.'
	},
	{
		date: '2026-11-04',
		topic: 'BLEU and semantic scores dropped',
		decision: 'Do not score the model-written task summaries with BLEU or semantic similarity. This replaces that part of the 2026-11-01 validation decision.',
		why: 'These scores compare text, so they would measure the summaries and not the category labels, and the labels are what this project validates, using human review and Cohen\'s κ. If RQ2 matches tasks on the summaries, its planned check is people judging pairs of skills, which tests that matching directly. The TA mentioned these scores, and we did not confirm what they meant by them. Nothing had been built.',
		alternatives: 'Scoring only the consistency of summaries between two model runs on 499 skills, with no human work; reference summaries written by two people.'
	},
	{
		date: '2026-11-03',
		topic: 'RQ1 statistics',
		decision: "Lead with effect sizes: Cramér's V on purpose by repository type, Spearman correlations between rankings, and differences in file share with 95% intervals from resampling owners. Report chi-square but do not rely on it. Show shares with and without the residual group, and test the project and catalog comparison six ways.",
		why: "With 3.8M files almost any gap is significant, and copies of one skill are not independent, so chi-square p-values say little. Resampling owners respects that one owner's files move together and that a few huge repositories hold much of the data. The intervals cover this sampling only, not labeling errors, and are not adjusted for 14 comparisons. Non-software work, security, testing, documentation, version control, build and operations, and debugging have clear gaps that keep the same lean under all six counts. Agent engineering flips when each owner counts once (+2.2 points to −3.8) and in high-confidence labels (−2.0), so its lean toward projects is not a stable finding. Residual skills are shown both ways because mass-generated templates (53,129 unique skills from 528 owners) and stubs say little about what developers codify.",
		alternatives: 'Chi-square p-values alone; standardized residuals per cell; a mixed model with owner as a random effect; excluding residual skills outright.'
	},
	{
		date: '2026-11-03',
		topic: 'Catalog and personal review results',
		decision: 'Report the catalog file share with its review result, and treat the personal configuration file share as likely too high. Keep the labels as the model gave them.',
		why: "Greg judged the exact code correct for 17 of 20 catalog labels (85%, 95% Wilson interval 64–95%) and 13 of 20 personal configuration labels (65%, 43–82%), picked by file count; the blind guess matched on 17 and 12. All 3 catalog misses were guessed as operational projects: applications that also carry large skill folders. Of the 8 personal configuration misses, 5 were guessed as catalogs, 2 as operational projects and 1 as a template. One repository with 110,654 files, 16% of all personal configuration files, was labeled personal with low confidence and guessed as a catalog; moving that one repository would take catalogs from 42.9% to 45.8% of files and personal configuration from 18.5% to 15.6%. Errors run both ways for catalogs, so 43% looks about right, but 20 repositories cannot pin it closely. This review does not measure catalogs the model gave another label.",
		alternatives: 'Correcting individual labels by hand; estimating corrected shares from the review, which 20 items per label would leave very wide; checking the largest repositories one by one, since the top 10 of each label hold a quarter of its files.'
	},
	{
		date: '2026-11-03',
		topic: 'Review of catalog and personal labels',
		decision: 'One further repository review: 20 catalog and 20 personal configuration labels, with each repository picked in proportion to its skill files. No second reviewer on repository labels for now.',
		why: 'RQ1 reports files, and these two labels hold 61% of them, but a random sample of repositories mostly finds small ones: the median catalog has 4 files, while the top 100 catalogs hold half of all catalog files. Weighting by files makes the result speak for the file shares in RQ1. It tests whether these labels are right, not how many catalogs the model missed. A second reviewer was the alternative, but the catalog finding is a main result and rested on 3 reviewed repositories, while human agreement is already measured on purpose labels.',
		alternatives: 'A second reviewer on the 50 random repositories (still possible if the TA asks for agreement on repository labels); a uniform sample within each label; reviewing only the largest repositories.'
	},
	{
		date: '2026-11-03',
		topic: 'Repository review results',
		decision: "Report repository label accuracy from a 50-item review by one person, and keep the project and catalog comparison provisional: blind exact-code agreement 34 of 50 (68%), Cohen's κ 0.45, approx. 95% interval 0.22–0.67.",
		why: "Walter judged the model's exact code correct for 39 of 50 repositories (78%, 95% Wilson interval 65–87%) and partly right for the other 11, with none wrong. The blind guess matched the top-level group on 45 of 50 (κ 0.51), but most repositories are in group P, so that figure says little. Of the 37 repositories the model called operational projects, the guess agreed on 26, and was a demo or tutorial for 5 and a catalog for 4. Reviewer notes often describe a repository that does more than one thing, such as a working app that is also a course assignment, or a single packaged skill that has no exact category. All 3 repositories the model called catalogs were guessed as catalogs, but 3 is too few to measure, so the review cannot yet support the project and catalog comparison in RQ1.",
		alternatives: 'A further sample weighted toward catalogs (planned); a second reviewer of the same 50; treating the 78% as settled.'
	},
	{
		date: '2026-11-03',
		topic: 'Human-vs-human results',
		decision: "Report top-level agreement between two reviewers of the same 50 purpose-v3 skills: 35 of 50 (70%), Cohen's κ 0.67, approx. 95% interval 0.52–0.81. Accuracy headlines stay with the first reviewer.",
		why: "The reviewers agreed with the model about as often as with each other: Oleg's blind guess matched its group on 38 of 50 (κ 0.73) and Nolan's on 33 of 50 (κ 0.62). The intervals overlap, so 50 items cannot rank these three figures. After seeing the label, Oleg judged 38 of 50 exact codes correct and Nolan 43, so the 76% accuracy depends partly on who judges it, and the two gave the same verdict on 42 skills. In 5 of the 15 disagreements the model chose code construction, and in 4 of those neither reviewer guessed that group, which fits the earlier finding that the model over-assigns it. The agreement covers top-level groups only.",
		alternatives: 'Reporting the mean or pooled accuracy of both reviewers; a larger set before reporting anything.'
	},
	{
		date: '2026-11-03',
		topic: 'Second reviews',
		decision: "Blind guesses on repository labels record the exact code, while purpose guesses stay at the top-level group. Each review's accuracy figures come from its first reviewer alone, and a second reviewer adds Cohen's κ between the two.",
		why: 'RQ1 compares operational projects (P1) with catalogs (P2), and a top-level guess cannot tell them apart. The existing purpose set recorded only the group, so a second reviewer has to guess at that level to be comparable. Pooling two reviewers would count each item twice and make the intervals look narrower than they are.',
		alternatives: 'Exact-code guesses on purpose labels too (needs a new set, so it cannot be compared with the existing 50 reviews); pooling both reviewers; a per-set setting for the guess level.'
	},
	{
		date: '2026-11-01',
		topic: 'Validation after TA feedback',
		decision: 'Add human-vs-human agreement on a sample of each label type, BLEU and semantic similarity on the model-written task summaries, and an Analysis page that sets out the analysis for each research question and every check on the model.',
		why: 'At the mid-point meeting the TA asked for inter-annotator agreement on all labels, BLEU and semantic scores, and a review of what the model produces instead of blind trust. People cannot label 1.88M skills, so we read "all labels" as every label type, checked on a sample; this reading still needs confirming with the TA. BLEU compares text with reference text, so it fits the summaries and not the category codes. The existing review gives human-vs-model agreement but no human-vs-human number, and repository labels have no human check. The site also explained how skills get labeled better than how the labels answer the questions, and the RQ2 definitions on the new page are working drafts.',
		alternatives: 'A second full model run as the other annotator (about $486 at the purpose-v3 run\'s cost, and it measures consistency, not correctness); BLEU on the category labels; semantic similarity only.'
	},
	{
		date: '2026-10-17',
		topic: 'Research questions',
		decision: 'RQ1 and RQ2 in full, RQ3 as a focused case study.',
		why: 'Accepted challenge papers have 2 to 3 RQs (median 2 across 17 papers from 2024–2026). Purpose taxonomies of skills already exist for marketplaces; GitHub-wide data, repository context and copy-versus-reinvention are new.',
		alternatives: 'RQ1 only; all three in full depth.'
	},
	{
		date: '2026-10-17',
		topic: 'What to classify',
		decision: 'One label per unique content (file SHA), pushed to every copy; pilot on the authors\' 13,000-skill uniform sample, then all 1.88M unique contents.',
		why: '50.5% of the 3.8M files are byte-identical copies, so classifying unique contents avoids paying for copies. RQ2 needs every content labeled.',
		alternatives: 'A ~200k stratified sample; the 13k sample only.'
	},
	{
		date: '2026-10-17',
		topic: 'Where the pipeline runs',
		decision: 'Locally, in a DuckDB file that is never committed. Only small JSON summaries are committed and shown on this site.',
		why: 'The dataset is parquet and the analysis is mostly GROUP BY over millions of rows, which DuckDB does well with no server. The database is several GB and many skill texts come from unlicensed repositories, so they are not re-hosted.',
		alternatives: 'Cloudflare Workflows with D1 and R2 (needs a paid plan); SQLite; Postgres.'
	},
	{
		date: '2026-10-17',
		topic: 'Building the taxonomy',
		decision: 'Start from a seed taxonomy (13 groups with 55 codes, plus 2 residual codes) drafted from prior work, and revise it from pilot runs.',
		why: 'Faster than full open coding; prior taxonomies (SWEBOK, skill-marketplace studies, context-file studies) cover most of the space.',
		alternatives: 'Hybrid LLM induction plus team open coding; fully LLM-induced taxonomy.'
	},
	{
		date: '2026-10-17',
		topic: 'Repository context signals',
		decision: 'Dataset metadata plus README excerpt, topics and template flag fetched through the GitHub GraphQL API with the local gh login.',
		why: 'The dataset has no READMEs. GraphQL fetches 50 repositories per query: about 15 minutes for the pilot, 4 to 8 hours for all 282k repositories.',
		alternatives: 'Dataset metadata only; one REST call per repository (~56 hours).'
	},
	{
		date: '2026-10-17',
		topic: 'Validation',
		decision: 'Human review of ~100 random labels per final run: a blind one-click guess of the top-level group, then a verdict on the model\'s label.',
		why: 'Reviewers who see the model\'s label first tend to accept it (anchoring), which inflates accuracy. The blind guess gives an unbiased top-level agreement at almost no extra effort.',
		alternatives: 'Plain accept/correct review; reviewing only flagged items; fully blind labeling.'
	},
	{
		date: '2026-10-18',
		topic: 'Purpose codebook v2',
		decision: 'purpose-v2: justification written before the code, new M7 (professional domain practice), a content_quality facet for mass-generated boilerplate, narrower H3, broader A5/M2/F4/J3, stricter secondary codes. Context runs can now cover exactly the repositories of a purpose run.',
		why: 'In pilot 1 (100 skills) 19% of labels were low confidence, several justifications named a better code than the chosen one, H3 absorbed non-software planning, and legal or clinical skills were scattered. On the same 100 skills, v2 raised high-confidence labels from 17% to 33% and cut low-confidence ones to 7%.',
		alternatives: 'Raising model effort instead of changing the prompt; adding many more leaf codes.'
	},
	{
		date: '2026-10-18',
		topic: 'Run-to-run stability',
		decision: 'Measure noise by repeating a run with the same codebook, prompt and skills before reading anything into differences between codebook versions.',
		why: 'Two purpose-v2 runs on the same 100 skills agreed on 85% of codes (Cohen\'s κ 0.84) and 87% of groups (κ 0.85), while v1 and v2 agreed on only 47–56%, so the v1-to-v2 change is mostly systematic. Confidence predicts stability: high-confidence labels never changed, medium kept 79–80%, low only 57–67%, so low and medium labels are the ones to review and adjudicate.',
		alternatives: 'Majority vote over three runs for every skill (planned for the final run if budget allows).'
	},
	{
		date: '2026-10-18',
		topic: 'Pilot 3 (500 fresh skills)',
		decision: 'purpose-v2 holds up at 500 skills (31% high, 62% medium, 7% low confidence), with open questions for v3: the A5 boundary, mass-generated skill families, and rarely used codes.',
		why: 'A5 (framework/platform usage) is the largest code at 11% and the most contested, against A4, A1, A3 and I2: library guides land in A5 whatever layer they serve. 16% of skills are generic boilerplate, including families of templated skills ("u07958-…-for-eldercare-coordination") that fall into Z1 with low confidence. 15 codes have 3 or fewer of 500 skills. Repository context: 38% catalogs, 37% operational projects, 16% personal configuration; security (69%), non-software (66%) and agent-engineering (63%) skill files mostly sit in catalogs, while code construction and version control skills sit in operational projects.',
		alternatives: 'Freeze v2 as is; split A5 by layer; merge rare codes after the full run instead of before.'
	},
	{
		date: '2026-10-18',
		topic: 'Purpose codebook v3 (pilot 4)',
		decision: 'purpose-v3: A5 is a pure library and platform reference code (the layer goes in tech_stack), new Z3 for mass-generated template families, sharper J2, G1/B1, C4/B1 and L1/A4 edges. Pilot 4 ran through the Batches API to test the path the full run uses.',
		why: 'On 500 fresh skills, compared with v2 on another 500: A5 fell from 11% to 7%, and A5 conflicts with A4, A1 and A3 dropped from 53 to 31 mentions. Z3 caught 17 template-family skills (3.4%), Z1 fell from 7 to 5, and B1 high confidence rose from 18% to 56%. Remaining edges: Z2/Z3, B1/G1, B1/C4 and J1/J2. Confidence stayed at 28% high, 66% medium and 5% low. The batch run cost $0.00026 per skill, and 1 of 500 requests was refused by the safety classifier.',
		alternatives: 'Freeze v2; more codes for the remaining edges.'
	},
	{
		date: '2026-10-19',
		topic: 'purpose-v4 relabel and final labels',
		decision: 'Relabel the 256,243 code-construction skills that the v3 run labeled with medium or low confidence using purpose-v4 ("medium is not purpose"), and merge the result into one final run (purpose-final-20261019-183131). All other skills keep their v3 label.',
		why: 'In the human review, half of the top-level disagreements were technology-as-medium skills put in code construction. The relabel cost $71.04. 47,634 relabeled skills (19%) left code construction, which brings its share from 19.1% to 16.6%; across the whole corpus, 95.7% of skills keep their v3 code. Of the 8 reviewed skills in the relabel, v4 fixed 4 that the review had marked wrong or partly wrong (JSX slide deck → L3, motion graphics → L4, personal project folders → M5, a Salesforce pitfalls guide → B1), kept the 1 correct one, and left 3 unfixed (game art, an agent plan-execution loop, a mobile UI skill). 64 skills refused in the relabel keep their v3 label. A blind review of 15 random skills that v4 moved out of code construction supports the move: the reviewer\'s top-level guess matched v4\'s group for 9 of 15 (60%) and was code construction for only 2 (13%), so v3\'s A label would have been the worse answer for most of them. v4\'s exact code was correct for 8 of 15 and correct or partly right for 12 (80%), so the moved skills are still harder to code than average.',
		alternatives: 'Statistical correction of shares without relabeling; relabeling all A-coded skills, including high confidence (all 12 reviewed high-confidence labels were already correct).'
	},
	{
		date: '2026-10-19',
		topic: 'Human review results',
		decision: 'Report label accuracy from the 50-item review, and treat the code construction share as an upper bound until it is corrected.',
		why: 'The primary code was correct for 38 of 50 skills (76%, 95% Wilson interval 63–86%) and correct or partly right for 45 (90%, 79–96%). The blind top-level guess matched the model for 38 of 50 (76%). Confidence is informative: all 12 high-confidence labels were correct, against 24 of 35 medium (69%; 86% counting partly right). The errors are systematic: 6 of the 12 top-level disagreements are skills the model put in code construction (A) while the reviewer chose tool operation, non-software work, agent workflow or code quality. Examples are a slide deck written in JSX, motion graphics rendered with HTML, personal project folders and a game-art brief: the model reads technology mentions as building software. Corrected codes were taken from the reviewer\'s notes where the dropdown was left empty.',
		alternatives: 'A larger second review; prediction-powered correction of category shares from the review sample; a targeted rerun of A-coded skills with a sharper rule.'
	},
	{
		date: '2026-10-19',
		topic: 'Review size',
		decision: 'One reviewer (Oleg) reviews 50 random labels of the full purpose run (review set review-purpose-20261018-125507-1), down from ~100 with a second reviewer.',
		why: 'Keeps the review feasible for one person. The cost is precision: with 50 items, an observed accuracy of about 85% carries a 95% margin of roughly ±10 points, and there is no reviewer-agreement (kappa) number. Both limits go in the threats to validity; the set can be extended later with the same seed order.',
		alternatives: '~100 items with 50 double-reviewed; 384 items for ±5%.'
	},
	{
		date: '2026-10-19',
		topic: 'Full classification run',
		decision: 'Ran purpose-v3 on all 1,877,981 unique skills and context-v1 on all 282,200 repositories through the Message Batches API, then retried safety refusals on Sonnet 5.5 and Opus 5.5.',
		why: 'Labeled 1,877,622 skills (99.98%; Haiku labeled all but 343, which went to Sonnet (309) and Opus (34)) and 282,184 repositories, for $519 in total ($485.84 purpose, $33.23 context). 359 skills and 16 repositories were refused by all three models, mostly security and GPU-kernel tooling. On the 499 skills it shares with pilot 4, the full run gives the same code 81% of the time, in line with the 85% run-to-run noise floor. Headline: code construction 19% of unique skills, non-software work 12%, agent engineering 10%, tool operation 10%; 15% generic boilerplate and 2.8% template families. Operational projects are 57.5% of repositories but hold only 29% of skill files, while catalogs are 11% of repositories and hold 43%. The first attempt crashed after 25 minutes because row-by-row result writes let the download connection drop; bulk ingestion fixed it. Raising requests in flight from 100k to 200k did not help, since batches then took 45–55 minutes instead of 20.',
		alternatives: 'Direct API calls (twice the price); a stratified sample of about 200k skills.'
	},
	{
		date: '2026-10-18',
		topic: 'Model settings',
		decision: 'Claude Haiku 5.5 with structured JSON output, low effort, cached codebook system prompt; Message Batches API for large runs.',
		why: 'Classification does not need deep reasoning; batches halve the price. A full pass over 1.88M skills is estimated at $150–300.',
		alternatives: 'Larger models for adjudication only, if pilots show low agreement.'
	}
];

export const statusLabel: Record<Status, string> = { done: 'Done', active: 'In progress', next: 'Next', later: 'Later' };
