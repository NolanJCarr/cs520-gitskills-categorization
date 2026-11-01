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

const done = runsWithResults.filter((run) => run.status === 'done');

/** The headline purpose labels: a merged final run if there is one, else the newest full run. */
export const headlinePurpose =
	done.find((run) => run.task === 'purpose' && run.scope.startsWith('merge:')) ??
	done.find((run) => run.task === 'purpose' && run.scope === 'all') ??
	done.find((run) => run.task === 'purpose');

/** The headline repository-context labels: the newest run over every repository, else any. */
export const headlineContext =
	done.find((run) => run.task === 'context' && run.scope === 'all') ?? done.find((run) => run.task === 'context');

/** The largest human review, used for the accuracy headline. */
export const mainReview = [...reviews].sort((a, b) => b.reviewed - a.reviewed)[0];

/** The codebook of the run a review judged, which can differ from the headline labels. */
export const reviewedTaxonomy = (review: ReviewSummary) => runs.find((run) => run.id === review.runId)?.taxonomyId ?? review.runId;

/** Cohen's kappa between the reviewer's blind guess and the model's top-level group, with an approximate 95% interval. */
export function reviewKappa({ confusion }: ReviewSummary) {
	const n = confusion.reduce((sum, cell) => sum + cell.n, 0);
	const guesses = new Map<string, number>();
	const models = new Map<string, number>();
	let agree = 0;
	for (const { guess, model, n: count } of confusion) {
		if (guess === model) agree += count;
		guesses.set(guess, (guesses.get(guess) ?? 0) + count);
		models.set(model, (models.get(model) ?? 0) + count);
	}
	const observed = agree / n;
	let expected = 0;
	for (const [group, count] of guesses) expected += (count / n) * ((models.get(group) ?? 0) / n);
	const kappa = (observed - expected) / (1 - expected);
	const margin = 1.96 * Math.sqrt((observed * (1 - observed)) / n) / (1 - expected);
	return { kappa, low: kappa - margin, high: Math.min(kappa + margin, 1) };
}

/** 95% Wilson interval of a proportion. */
export function wilsonInterval(successes: number, n: number) {
	const z = 1.96;
	const p = successes / n;
	const scale = 1 + (z * z) / n;
	const center = (p + (z * z) / (2 * n)) / scale;
	const margin = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / scale;
	return { low: center - margin, high: center + margin };
}
