import { kappaInterval } from './agreement.ts';
import type { DatasetSummary, ReviewSummary, Rq1Results, Rq2Results, RunResults, RunSummary } from './types.ts';

export type * from './types.ts';

// The pipeline writes these files with `npm run pipeline:export`; until then they don't exist,
// so they are loaded through globs that simply come back empty.
const datasetFile = import.meta.glob<DatasetSummary>('./dataset.json', { eager: true, import: 'default' });
const runsFile = import.meta.glob<RunSummary[]>('./runs.json', { eager: true, import: 'default' });
const reviewsFile = import.meta.glob<ReviewSummary[]>('./reviews.json', { eager: true, import: 'default' });
const rq1File = import.meta.glob<Rq1Results>('./rq1.json', { eager: true, import: 'default' });
const rq2File = import.meta.glob<Rq2Results>('./rq2.json', { eager: true, import: 'default' });
const resultFiles = import.meta.glob<RunResults>('./results/*.json', { import: 'default' });

export const dataset: DatasetSummary | null = datasetFile['./dataset.json'] ?? null;
export const runs: RunSummary[] = runsFile['./runs.json'] ?? [];
export const reviews: ReviewSummary[] = reviewsFile['./reviews.json'] ?? [];
export const rq1: Rq1Results | null = rq1File['./rq1.json'] ?? null;
export const rq2: Rq2Results | null = rq2File['./rq2.json'] ?? null;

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

const largestReview = (task: ReviewSummary['task']) => reviews.filter((review) => review.task === task && review.sampling === 'random').sort((a, b) => b.reviewed - a.reviewed)[0];

/** The largest human review of purpose labels, used for the accuracy headline. */
export const mainReview = largestReview('purpose');

/** The largest random human review of repository labels. */
export const contextReview = largestReview('context');

/** The review of the repository labels that hold the most files, sampled by file count. */
export const weightedReview = reviews.find((review) => review.sampling === 'file-weighted');

/** The codebook of the run a review judged, which can differ from the headline labels. */
export const reviewedTaxonomy = (review: ReviewSummary) => runs.find((run) => run.id === review.runId)?.taxonomyId ?? review.runId;

/** Cohen's kappa between the first reviewer's blind guess and the model, with an approximate 95% interval. */
export function reviewKappa({ confusion }: ReviewSummary) {
	return kappaInterval(confusion.map(({ guess, model, n }) => ({ a: guess, b: model, n })));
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

/** Share of each reviewer's verdicts that were right or close (the reviewer's "partial" verdict), in reviewer order. */
export const shareRightOrClose = (review: ReviewSummary) =>
	review.verdictsByReviewer.map(({ verdicts }) => {
		const n = (key: string) => verdicts.find((v) => v.key === key)?.n ?? 0;
		const total = n('correct') + n('partial') + n('wrong');
		return total ? (n('correct') + n('partial')) / total : 0;
	});

/**
 * The one-glance accuracy of a review: the spread of "right or close" across reviewers, the spread of each
 * reviewer's blind agreement with the model, and the agreement between the reviewers themselves.
 */
export function accuracySummary(review: ReviewSummary) {
	const right = shareRightOrClose(review);
	const model = review.modelAgreement.map((a) => a.kappa);
	return {
		right: { low: Math.min(...right), high: Math.max(...right) },
		model: model.length ? { low: Math.min(...model), high: Math.max(...model) } : null,
		people: review.agreement[0]?.kappa ?? null,
		level: review.guessLevel
	};
}

/**
 * The repository card's one-line verdict. Results count skill files, so it leads with the review sampled by
 * file count, where the labels that carry the results were checked.
 */
export const repositoryTakeaway = (() => {
	const share = weightedReview ? shareRightOrClose(weightedReview)[0] : undefined;
	return share === undefined
		? 'Misses are mostly small repositories.'
		: `${Math.round(share * 100)}% right or close when picked by skill files, which is what the results count.`;
})();
