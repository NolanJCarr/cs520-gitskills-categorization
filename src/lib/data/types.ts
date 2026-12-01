// Shapes of the JSON summaries the local pipeline exports into this folder
// (`npm run pipeline:export`). These files are committed and are the only
// pipeline data the deployed site sees.

export interface Count {
	key: string;
	n: number;
}

export interface DatasetSummary {
	generatedAt: string;
	stage: 'none' | 'sample' | 'metadata' | 'full';
	revision: string | null;
	counts: { files: number; unique: number; withText: number; repos: number; owners: number; sample: number };
	copyBuckets: { bucket: string; contents: number; files: number }[];
	locationClasses: { key: string; files: number; unique: number }[];
	agentDirs: { key: string; files: number; unique: number }[];
	lengthPercentiles: Record<string, number>;
	github: { ok: number; notFound: number; errors: number; withReadme: number; templates: number };
}

export interface RunSummary {
	id: string;
	task: 'purpose' | 'context';
	taxonomyId: string;
	promptVersion: number;
	promptHash: string;
	model: string;
	effort: string;
	thinking: string;
	mode: 'direct' | 'batch';
	scope: string;
	limit: number | null;
	seed: number;
	note: string | null;
	status: string;
	itemCount: number;
	done: number;
	errors: number;
	createdAt: string;
	finishedAt: string | null;
	usage: { input: number; cacheWrite: number; cacheRead: number; output: number };
	costUsd: number;
}

export interface CodeCount {
	code: string;
	/** Unique skill contents (purpose) or repositories (context). */
	n: number;
	/** Skill files including every copy. */
	files: number;
	/** Distinct repository owners. */
	owners: number;
}

export interface SkillExample {
	sha: string;
	name: string | null;
	description: string | null;
	summary: string;
	task: string;
	confidence: string;
	repo: string;
	url: string;
	owners: number;
	secondary: string | null;
}

export interface RepoExample {
	repo: string;
	summary: string;
	confidence: string;
	stars: number;
	files: number;
	url: string;
}

export interface PurposeResults {
	runId: string;
	task: 'purpose';
	taxonomyId: string;
	generatedAt: string;
	labeled: number;
	errors: number;
	codes: CodeCount[];
	confidence: Count[];
	facets: Record<string, Count[]>;
	sideEffects: Count[];
	tasks: Count[];
	secondaryPairs: { primary: string; secondary: string; n: number }[];
	examples: Record<string, SkillExample[]>;
	crosstab: { contextRunId: string; contextTaxonomyId: string; cells: { group: string; context: string; files: number }[] } | null;
	/** Agreement with the most recent earlier purpose run that labeled at least 20 of the same skills. */
	comparison: RunComparison | null;
}

export interface RunComparison {
	previousRunId: string;
	previousTaxonomyId: string;
	overlap: number;
	sameCode: number;
	sameGroup: number;
	/** Cohen's kappa between the two runs, at code and top-level group level. */
	kappaCode: number;
	kappaGroup: number;
	/** Share of items that kept their code, by this run's confidence. */
	stabilityByConfidence: { key: string; n: number; same: number }[];
	/** Most frequent code changes, previous code first. */
	changes: { from: string; to: string; n: number }[];
	previousConfidence: Count[];
}

export interface ContextResults {
	runId: string;
	task: 'context';
	taxonomyId: string;
	generatedAt: string;
	labeled: number;
	errors: number;
	codes: CodeCount[];
	confidence: Count[];
	examples: Record<string, RepoExample[]>;
}

export type RunResults = PurposeResults | ContextResults;

export interface Rq1Association {
	scope: 'all-contexts' | 'projects-vs-catalogs';
	unit: 'files' | 'unique';
	chiSquare: number;
	df: number;
	n: number;
	/** Cramér's V, with a 95% interval from resampling owners where the unit allows it. */
	v: number;
	low: number | null;
	high: number | null;
	pBelow001: boolean;
}

export interface Rq2Counts {
	/** Unique contents in at least one repository that is not a fork. */
	unique: number;
	/** Of those, contents under two or more owners. */
	copied: number;
	/** Copied between two or more owners outside catalogs. */
	copiedOutsideCatalogs: number;
	/** Copied, but under fewer than two owners once catalogs are left out. */
	copiedWithCatalog: number;
}

export interface Rq2Row extends Rq2Counts {
	group: string;
	files: number;
	copiedFiles: number;
	/** Owners per copied content. */
	medianOwners: number | null;
	maxOwners: number;
}

/** The share of each purpose group that is copied, under one way of counting. */
export interface Rq2Scenario {
	key: string;
	label: string;
	total: number;
	share: number;
	/** Spearman correlation of the group ranking with the main way of counting. */
	rankCorrelation: number;
	rows: { group: string; share: number }[];
}

/** RQ2's results: exact copies only, so they say nothing about edited copies or reinvention. */
export interface Rq2Results {
	generatedAt: string;
	purposeRunId: string;
	purposeTaxonomyId: string;
	contextRunId: string;
	contextTaxonomyId: string;
	dataset: { contents: number; files: number; repositories: number; forkRepositories: number; forkFiles: number };
	overall: Rq2Counts & { onlyInCatalogs: number };
	buckets: { bucket: string; unique: number; files: number }[];
	groups: Rq2Row[];
	codes: (Omit<Rq2Row, 'group'> & { code: string })[];
	association: { chiSquare: number; df: number; n: number; v: number; pBelow001: boolean; vOutsideCatalogs: number };
	scenarios: Rq2Scenario[];
}

/** The project and catalog purpose mix under one way of counting. */
export interface Rq1Scenario {
	key: string;
	label: string;
	v: number;
	rows: { group: string; project: number; catalog: number }[];
}

/** RQ1 over the skill files that have both a purpose label and a repository label. */
export interface Rq1Results {
	generatedAt: string;
	purposeRunId: string;
	purposeTaxonomyId: string;
	contextRunId: string;
	contextTaxonomyId: string;
	totals: { files: number; unique: number; owners: number; repositories: number };
	/** Owner-resampling bootstrap replicates behind the intervals. */
	replicates: number;
	/** `owners` are distinct per group, so they don't sum across groups. `filesLow` and `filesHigh` bound the group's share of files. */
	groups: { group: string; unique: number; files: number; owners: number; filesLow: number; filesHigh: number }[];
	/** Spearman correlations of the ranking by unique contents with the rankings by files and by owners. */
	ranking: {
		groupsFiles: number;
		groupsOwners: number;
		codesFiles: number;
		codesOwners: number;
		moves: { code: string; uniqueRank: number; filesRank: number }[];
	};
	associations: Rq1Association[];
	/** Share of files per purpose group, with `low` and `high` bounding project minus catalog. */
	comparison: { group: string; project: number; catalog: number; low: number; high: number }[];
	scenarios: Rq1Scenario[];
}

export interface ReviewerAgreement {
	reviewers: [string, string];
	/** Items both reviewers have reviewed. */
	items: number;
	agree: number;
	/** Cohen's kappa with an approximate 95% interval. */
	kappa: number;
	low: number;
	high: number;
}

export interface ReviewSummary {
	setId: string;
	runId: string;
	task: 'purpose' | 'context';
	/** Uniformly at random, or with chance proportional to each repository's skill files. */
	sampling: 'random' | 'file-weighted';
	/** What the blind guess records: the top-level group or the exact code. */
	guessLevel: 'group' | 'code';
	size: number;
	/** This count, `guessAgreement`, `verdicts` and `confusion` are the first reviewer's, so each item counts once. */
	reviewed: number;
	/** First reviewer first. */
	reviewers: Count[];
	/** First reviewer's blind guess matched the model at `guessLevel`. */
	guessAgreement: number;
	verdicts: Count[];
	/** First reviewer's verdicts, split by the model's exact code. */
	verdictsByCode: { code: string; verdict: string; n: number }[];
	/** Rows: first reviewer's guess, columns: model, both at `guessLevel`. */
	confusion: { guess: string; model: string; n: number }[];
	/** Between each pair of reviewers, at `guessLevel`. */
	agreement: ReviewerAgreement[];
	/** Each reviewer's blind guess against the model, with 'model' as the second name. */
	modelAgreement: ReviewerAgreement[];
	/** Every reviewer's verdicts after seeing the label, first reviewer first. */
	verdictsByReviewer: { reviewer: string; verdicts: Count[] }[];
}

export type Rq3Verdict = 'as-is' | 'settings' | 'no';

/** Agreement between the two RQ3 readers before discussion, on the original sample rows. */
export interface Rq3Agreement {
	items: number;
	agree: number;
	kappa: number;
	low: number;
	high: number;
}

/** RQ3: a hand-read case study of three tasks (docs/rq3.md), from the readers' forms and the resolved final.csv. */
export interface Rq3Results {
	generatedAt: string;
	readers: [string, string];
	tasks: {
		key: string;
		name: string;
		expected: string;
		/** Versions in the final sample, after replacing off-task ones. */
		versions: number;
		replaced: number;
		verdicts: Record<Rq3Verdict, number>;
		/** Checklist items with the share of versions that contain them, most common first. `core` is at least half. */
		items: { id: string; label: string; share: number; core: boolean }[];
		/** Settings named for `settings` verdicts, one entry per version. */
		settings: string[];
		specificKinds: Count[];
		agreement: { verdict: Rq3Agreement; checklist: Rq3Agreement; onTask: { items: number; agree: number } };
	}[];
	agreement: { verdict: Rq3Agreement };
	/** The extension: Claude coding with the readers' rules, checked against them, then on 200 more versions per task. */
	model: Rq3ModelResults | null;
}

/** A share with its 95% Wilson interval. */
export interface Rq3Share {
	n: number;
	of: number;
	share: number;
	low: number;
	high: number;
}

export interface Rq3ModelResults {
	model: string;
	promptHash: string;
	/** Against the first reader form's calibration rows (the only set the prompt could be tuned on). */
	calibration: { verdict: Rq3Agreement; checklist: Rq3Agreement };
	/** Against the resolved final.csv on the 30 human-coded versions, with the pass rule fixed beforehand. */
	validation: {
		verdict: Rq3Agreement;
		checklist: Rq3Agreement;
		passed: boolean;
		/** Disagreements where the model was more general than the readers, and less. */
		lenient: number;
		strict: number;
		/** Versions called general (as is or with settings) by the readers' final answers and by the model. */
		humanGeneral: number;
		modelGeneral: number;
		/** Verdict agreement with each reader's own form, before discussion, next to the readers' agreement with each other on the same 30. */
		byReader: Rq3Agreement[];
		readersOnSame: Rq3Agreement;
	};
	scale: {
		tasks: {
			key: string;
			name: string;
			expected: string;
			/** Versions coded without error, and of those the ones the model called off task (left out of the shares). */
			coded: number;
			offTask: number;
			verdicts: Record<Rq3Verdict, number>;
			general: Rq3Share;
			asIs: Rq3Share;
			items: { id: string; label: string; share: number; core: boolean }[];
			specificKinds: Count[];
		}[];
		/** Task × general or not. */
		test: { chiSquare: number; df: number; p: number; v: number };
		errors: number;
	} | null;
}
