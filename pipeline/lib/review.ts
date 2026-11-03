import { all, now, one, run } from './db.ts';
import { contextMessages, purposeMessages, quote } from './messages.ts';
import type { RunRow } from './runs.ts';

// Human review of model labels. Each reviewer first makes a blind one-click guess, then sees
// the model's label and judges it. The blind guess gives an accuracy number that is not
// inflated by anchoring on the model's answer.

/**
 * Repository guesses are the exact code, because RQ1 compares P1 with P2 and both are in group P.
 * Purpose guesses stay at the top-level group so a second reviewer of an existing set can be compared with the first.
 */
export const guessesExactCode = (task: RunRow['task']) => task === 'context';

export async function createReviewSet(runId: string, size: number, seed = 1) {
	const target = await one<RunRow>('SELECT * FROM runs WHERE id = $1', [runId]);
	if (!target) throw new Error(`No run ${runId}`);
	const id = `review-${runId}-${seed}`;
	if (await one('SELECT id FROM review_sets WHERE id = $1', [id])) throw new Error(`Review set ${id} already exists; pick another seed.`);
	const labeled = await one<{ n: number }>(`SELECT count(*)::INTEGER n FROM labels WHERE run_id = $1 AND error IS NULL`, [runId]);
	if (!labeled?.n) throw new Error('This run has no labels yet.');
	const n = Math.min(Math.floor(size), labeled.n);
	await run(`INSERT INTO review_sets (id, run_id, size, seed, created_at) VALUES ($1, $2, $3, $4, $5)`, [id, runId, n, seed, now()]);
	await run(
		`INSERT INTO review_items
		SELECT $1, item_id, row_number() OVER (ORDER BY md5(item_id || $3))::INTEGER
		FROM labels WHERE run_id = $2 AND error IS NULL ORDER BY md5(item_id || $3) LIMIT ${n}`,
		[id, runId, `review${seed}`]
	);
	return { id, size: n };
}

/**
 * Reviews the repository labels that hold the most skill files. A few repositories hold most of the
 * files, so each one's chance of being picked is proportional to its file count (weighted sampling
 * without replacement, using exponential keys), which makes the result speak for files, not repositories.
 * Repositories already in a set of this run are skipped. The id and the shuffled order don't reveal the
 * codes, because a reviewer who knows them is no longer guessing blind.
 */
export async function createFileWeightedReviewSet(runId: string, perCode: number, codes: string[], seed = 1) {
	const target = await one<RunRow>('SELECT * FROM runs WHERE id = $1', [runId]);
	if (!target) throw new Error(`No run ${runId}`);
	if (target.task !== 'context') throw new Error('File-weighted review sets are for repository context runs.');
	if (!codes.length || !(perCode >= 1)) throw new Error('Give a size per code and at least one code.');
	const id = `review-${runId}-weighted-${seed}`;
	if (await one('SELECT id FROM review_sets WHERE id = $1', [id])) throw new Error(`Review set ${id} already exists; pick another seed.`);
	await run(
		`INSERT INTO review_items
		WITH files AS (SELECT repo_full_name item_id, count(*)::DOUBLE n FROM occurrences GROUP BY 1),
		picked AS (
			SELECT l.item_id FROM labels l JOIN files f ON f.item_id = l.item_id
			WHERE l.run_id = $2 AND l.error IS NULL AND l.primary_code IN (${codes.map(quote).join(', ')})
				AND l.item_id NOT IN (SELECT i.item_id FROM review_items i JOIN review_sets s ON s.id = i.set_id WHERE s.run_id = $2)
			QUALIFY row_number() OVER (PARTITION BY l.primary_code ORDER BY -ln((hash(l.item_id || $3)::DOUBLE + 1) / pow(2, 64)) / f.n) <= ${Math.floor(perCode)}
		)
		SELECT $1, item_id, row_number() OVER (ORDER BY hash(item_id || $4))::INTEGER FROM picked`,
		[id, runId, `weighted${seed}`, `order${seed}`]
	);
	const size = (await one<{ n: number }>(`SELECT count(*)::INTEGER n FROM review_items WHERE set_id = $1`, [id]))?.n ?? 0;
	if (!size) throw new Error('No repositories with those codes.');
	await run(`INSERT INTO review_sets (id, run_id, size, seed, created_at, sampling) VALUES ($1, $2, $3, $4, $5, 'file-weighted')`, [id, runId, size, seed, now()]);
	return { id, size };
}

export function listReviewSets() {
	return all(`
		SELECT s.id, s.run_id, s.size, s.created_at, r.task,
			count(v.item_id)::INTEGER reviews, count(DISTINCT v.reviewer)::INTEGER reviewers
		FROM review_sets s JOIN runs r ON r.id = s.run_id LEFT JOIN reviews v ON v.set_id = s.id
		GROUP BY ALL ORDER BY s.created_at DESC`);
}

export async function nextReviewItem(setId: string, reviewer: string) {
	const set = await one<{ run_id: string; size: number; task: RunRow['task']; taxonomy_id: string }>(
		`SELECT s.run_id, s.size, r.task, r.taxonomy_id FROM review_sets s JOIN runs r ON r.id = s.run_id WHERE s.id = $1`,
		[setId]
	);
	if (!set) throw new Error(`No review set ${setId}`);
	const done = await one<{ n: number }>(`SELECT count(*)::INTEGER n FROM reviews WHERE set_id = $1 AND reviewer = $2`, [setId, reviewer]);
	const item = await one<{ item_id: string; position: number }>(
		`SELECT item_id, position FROM review_items WHERE set_id = $1
		AND item_id NOT IN (SELECT item_id FROM reviews WHERE set_id = $1 AND reviewer = $2)
		ORDER BY position LIMIT 1`,
		[setId, reviewer]
	);
	const progress = { done: done?.n ?? 0, total: set.size };
	if (!item) return { done: true as const, progress, task: set.task, taxonomyId: set.taxonomy_id };

	const label = await one<{ label: string }>(`SELECT label FROM labels WHERE run_id = $1 AND item_id = $2`, [set.run_id, item.item_id]);
	const messages = set.task === 'purpose' ? await purposeMessages([item.item_id]) : await contextMessages([item.item_id]);
	const meta =
		set.task === 'purpose'
			? await one<{ name: string | null; repo: string; path: string }>(`SELECT name, repo_full_name repo, path FROM skills WHERE file_sha = $1`, [item.item_id])
			: { name: item.item_id, repo: item.item_id, path: '' };
	return {
		done: false as const,
		progress,
		task: set.task,
		taxonomyId: set.taxonomy_id,
		itemId: item.item_id,
		position: item.position,
		name: meta?.name ?? null,
		url: meta ? `https://github.com/${meta.repo}${meta.path ? `/blob/HEAD/${meta.path}` : ''}` : null,
		input: messages.get(item.item_id) ?? '',
		label: label ? (JSON.parse(label.label) as Record<string, unknown>) : null
	};
}

export interface ReviewInput {
	setId: string;
	itemId: string;
	reviewer: string;
	guessGroup: string;
	guessCode?: string | null;
	verdict: 'correct' | 'partial' | 'wrong';
	correctedCode?: string | null;
	note?: string | null;
}

export async function saveReview(input: ReviewInput) {
	await run(`INSERT OR REPLACE INTO reviews (set_id, item_id, reviewer, guess_group, guess_code, verdict, corrected_code, note, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [
		input.setId, input.itemId, input.reviewer.trim(), input.guessGroup, input.guessCode || null, input.verdict,
		input.correctedCode || null, input.note || null, now()
	]);
}
