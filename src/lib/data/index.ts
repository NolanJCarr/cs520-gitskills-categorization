import type { DatasetSummary, ReviewSummary, RunResults, RunSummary } from './types.ts';

export type * from './types.ts';

// The pipeline writes these files with `npm run pipeline:export`; until then they don't exist,
// so they are loaded through globs that simply come back empty.
const datasetFile = import.meta.glob<DatasetSummary>('./dataset.json', { eager: true, import: 'default' });
const runsFile = import.meta.glob<RunSummary[]>('./runs.json', { eager: true, import: 'default' });
const reviewsFile = import.meta.glob<ReviewSummary[]>('./reviews.json', { eager: true, import: 'default' });
const resultFiles = import.meta.glob<RunResults>('./results/*.json', { import: 'default' });

export const dataset: DatasetSummary | null = datasetFile['./dataset.json'] ?? null;
export const runs: RunSummary[] = runsFile['./runs.json'] ?? [];
export const reviews: ReviewSummary[] = reviewsFile['./reviews.json'] ?? [];

/** Runs that have exported results, newest first. */
export const runsWithResults = runs.filter((run) => `./results/${run.id}.json` in resultFiles);

export async function loadResults(runId: string): Promise<RunResults | null> {
	const load = resultFiles[`./results/${runId}.json`];
	return load ? await load() : null;
}

export const totalCostUsd = runs.reduce((sum, run) => sum + run.costUsd, 0);
