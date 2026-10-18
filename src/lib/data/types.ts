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

export interface ReviewSummary {
	setId: string;
	runId: string;
	size: number;
	reviewed: number;
	reviewers: Count[];
	/** Reviewer's blind top-level guess matched the model's top-level group. */
	guessAgreement: number;
	verdicts: Count[];
	/** Rows: reviewer guess group, columns: model group. */
	confusion: { guess: string; model: string; n: number }[];
}
