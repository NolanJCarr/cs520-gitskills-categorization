import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
	CodeCount,
	ContextResults,
	Count,
	DatasetSummary,
	PurposeResults,
	RepoExample,
	ReviewerAgreement,
	ReviewSummary,
	RunComparison,
	RunSummary,
	SkillExample
} from '../../src/lib/data/types.ts';
import { kappaInterval } from '../../src/lib/data/agreement.ts';
import { EXPORT_DIR, ensureDir } from './config.ts';
import { all, getMeta, one } from './db.ts';
import { datasetStage } from './ingest.ts';
import type { JobContext } from './jobs.ts';
import { guessesExactCode } from './review.ts';
import { buildRq1 } from './rq1.ts';
import { buildRq2 } from './rq2.ts';
import { runUsage, type RunRow } from './runs.ts';

// Writes the small JSON summaries that are committed and rendered by the web app.
// Only aggregates, metadata and short model-written summaries leave the local database:
// skill text stays local because many source repositories have no license.

function write(name: string, data: unknown) {
	writeFileSync(join(ensureDir(join(EXPORT_DIR, ...name.split('/').slice(0, -1))), name.split('/').pop()!), `${JSON.stringify(data, null, '\t')}\n`);
}

const fileUrl = (repo: string, path: string) => `https://github.com/${repo}/blob/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`;
const field = (name: string) => `json_extract_string(label, '$.${name}')`;

async function exportDataset(): Promise<DatasetSummary> {
	const counts = (await one<DatasetSummary['counts']>(`
		SELECT (SELECT count(*) FROM occurrences)::INTEGER files, (SELECT count(*) FROM skills)::INTEGER "unique",
			(SELECT count(*) FROM skills WHERE content IS NOT NULL)::INTEGER "withText", (SELECT count(*) FROM repos)::INTEGER repos,
			(SELECT count(DISTINCT owner) FROM repos)::INTEGER owners, (SELECT count(*) FROM skills WHERE in_sample)::INTEGER "sample"`))!;
	const order = ['1', '2', '3-5', '6-20', '21-100', '101-1000', '>1000'];
	const buckets = await all<{ bucket: string; contents: number; files: number }>(`
		WITH c AS (SELECT file_sha, count(*) n FROM occurrences GROUP BY 1)
		SELECT CASE WHEN n = 1 THEN '1' WHEN n = 2 THEN '2' WHEN n <= 5 THEN '3-5' WHEN n <= 20 THEN '6-20'
			WHEN n <= 100 THEN '21-100' WHEN n <= 1000 THEN '101-1000' ELSE '>1000' END bucket,
			count(*)::INTEGER contents, sum(n)::INTEGER files
		FROM c GROUP BY 1`);
	const percentiles = await one<{ p: number[] }>(`SELECT quantile_cont(body_chars, [0.1, 0.25, 0.5, 0.75, 0.9, 0.99]) p FROM skills`);
	const github = await one<DatasetSummary['github']>(`
		SELECT count(*) FILTER (WHERE status = 'ok')::INTEGER ok, count(*) FILTER (WHERE status = 'not_found')::INTEGER "notFound",
			count(*) FILTER (WHERE status NOT IN ('ok', 'not_found'))::INTEGER errors,
			count(*) FILTER (WHERE readme IS NOT NULL)::INTEGER "withReadme", count(*) FILTER (WHERE is_template)::INTEGER templates
		FROM repo_github`);
	const summary: DatasetSummary = {
		generatedAt: new Date().toISOString(),
		stage: await datasetStage(),
		revision: (await getMeta('dataset_revision')) ?? null,
		counts,
		copyBuckets: buckets.sort((a, b) => order.indexOf(a.bucket) - order.indexOf(b.bucket)),
		locationClasses: await all(`SELECT location_class "key", count(*)::INTEGER files, count(DISTINCT file_sha)::INTEGER "unique" FROM occurrences GROUP BY 1 ORDER BY 2 DESC`),
		agentDirs: await all(`SELECT coalesce(agent_dir, '(none)') "key", count(*)::INTEGER files, count(DISTINCT file_sha)::INTEGER "unique" FROM occurrences GROUP BY 1 ORDER BY 2 DESC LIMIT 14`),
		lengthPercentiles: Object.fromEntries(['p10', 'p25', 'p50', 'p75', 'p90', 'p99'].map((key, i) => [key, Math.round(percentiles?.p?.[i] ?? 0)])),
		github: github ?? { ok: 0, notFound: 0, errors: 0, withReadme: 0, templates: 0 }
	};
	write('dataset.json', summary);
	return summary;
}

async function exportRuns(): Promise<RunSummary[]> {
	const rows = await all<RunRow & { done: number; errors: number }>(`
		SELECT r.*, count(*) FILTER (WHERE i.status = 'done')::INTEGER done, count(*) FILTER (WHERE i.status = 'error')::INTEGER errors
		FROM runs r LEFT JOIN run_items i ON i.run_id = r.id GROUP BY ALL ORDER BY r.created_at DESC`);
	const runs: RunSummary[] = [];
	for (const row of rows) {
		const usage = await runUsage(row.id, row.model);
		runs.push({
			id: row.id, task: row.task, taxonomyId: row.taxonomy_id, promptVersion: row.prompt_version, promptHash: row.prompt_hash,
			model: row.model, effort: row.effort, thinking: row.thinking, mode: row.mode, scope: row.scope, limit: row.item_limit,
			seed: row.seed, note: row.note, status: row.status, itemCount: row.item_count, done: row.done, errors: row.errors,
			createdAt: row.created_at, finishedAt: row.finished_at,
			usage: { input: usage.input_tokens, cacheWrite: usage.cache_write_tokens, cacheRead: usage.cache_read_tokens, output: usage.output_tokens },
			costUsd: Math.round(usage.cost_usd * 10000) / 10000
		});
	}
	write('runs.json', runs);
	return runs;
}

async function counts(sql: string, params: string[]): Promise<Count[]> {
	return all<Count>(sql, params);
}

async function exportPurpose(run: RunSummary): Promise<void> {
	const id = [run.id];
	const ok = `FROM labels WHERE run_id = $1 AND error IS NULL`;
	const codes = await all<CodeCount>(`
		SELECT l.primary_code code, count(DISTINCT l.item_id)::INTEGER n, count(*)::INTEGER files,
			count(DISTINCT split_part(o.repo_full_name, '/', 1))::INTEGER owners
		FROM labels l JOIN occurrences o ON o.file_sha = l.item_id
		WHERE l.run_id = $1 AND l.error IS NULL GROUP BY 1 ORDER BY 2 DESC`, id);
	const facets: Record<string, Count[]> = {};
	for (const name of ['content_quality', 'skill_form', 'specificity', 'invocation', 'target_agent', 'language', 'task_verb']) {
		facets[name] = await counts(`SELECT ${field(name)} "key", count(*)::INTEGER n ${ok} GROUP BY 1 ORDER BY 2 DESC LIMIT 20`, id);
	}
	// Which model produced each label (fallback retries use a larger model).
	facets.model = await counts(`SELECT coalesce(model, $2) "key", count(*)::INTEGER n ${ok} GROUP BY 1 ORDER BY 2 DESC`, [run.id, run.model]);
	for (const name of ['tech_stack', 'tools_named']) {
		facets[name] = await counts(
			`SELECT lower(trim(v)) "key", count(*)::INTEGER n FROM (SELECT unnest(json_extract_string(label, '$.${name}[*]')) v ${ok}) GROUP BY 1 ORDER BY 2 DESC LIMIT 25`,
			id
		);
	}
	const sideEffects = await counts(`
		SELECT k "key", count(*)::INTEGER n FROM (
			SELECT unnest(['runs_shell', 'network', 'writes_files', 'external_actions']) k,
				unnest([${['runs_shell', 'network', 'writes_files', 'external_actions'].map((k) => `json_extract(label, '$.side_effects.${k}')::BOOLEAN`).join(', ')}]) v
			${ok}) WHERE v GROUP BY 1 ORDER BY 2 DESC`, id);
	const examples = await all<SkillExample & { code: string; path: string }>(`
		WITH spread AS (
			SELECT file_sha, count(DISTINCT split_part(repo_full_name, '/', 1))::INTEGER owners FROM occurrences
			WHERE file_sha IN (SELECT item_id ${ok}) GROUP BY 1
		)
		SELECT l.primary_code code, l.item_id sha, s.name, left(s.description, 200) description,
			${field('task_summary')} summary, ${field('task_verb')} || ' ' || ${field('task_object')} task,
			l.confidence, s.repo_full_name repo, s.path, spread.owners, l.secondary_code secondary
		FROM labels l JOIN skills s ON s.file_sha = l.item_id JOIN spread ON spread.file_sha = l.item_id
		WHERE l.run_id = $1 AND l.error IS NULL
		QUALIFY row_number() OVER (PARTITION BY l.primary_code ORDER BY (l.confidence = 'high') DESC, spread.owners DESC, l.item_id) <= 6`, id);
	const grouped: Record<string, SkillExample[]> = {};
	for (const { code, path, ...example } of examples) (grouped[code] ??= []).push({ ...example, url: fileUrl(example.repo, path) });

	// Cross with the finished context run that covers the most repositories holding these skills.
	const contextRun = await one<{ id: string; taxonomy_id: string }>(`
		SELECT c.run_id id, any_value(r.taxonomy_id) taxonomy_id FROM labels c
		JOIN runs r ON r.id = c.run_id AND r.task = 'context' AND r.status = 'done'
		WHERE c.error IS NULL AND c.item_id IN (
			SELECT o.repo_full_name FROM occurrences o JOIN labels l ON l.item_id = o.file_sha WHERE l.run_id = $1)
		GROUP BY 1 ORDER BY count(*) DESC, max(r.finished_at) DESC LIMIT 1`, id);
	const crosstab = contextRun
		? {
				contextRunId: contextRun.id,
				contextTaxonomyId: contextRun.taxonomy_id,
				cells: await all<{ group: string; context: string; files: number }>(`
					SELECT left(l.primary_code, 1) "group", c.primary_code context, count(*)::INTEGER files
					FROM labels l JOIN occurrences o ON o.file_sha = l.item_id
					JOIN labels c ON c.run_id = $2 AND c.item_id = o.repo_full_name AND c.error IS NULL
					WHERE l.run_id = $1 AND l.error IS NULL GROUP BY 1, 2 ORDER BY 1, 2`, [run.id, contextRun.id])
			}
		: null;

	const results: PurposeResults = {
		runId: run.id, task: 'purpose', taxonomyId: run.taxonomyId, generatedAt: new Date().toISOString(),
		labeled: run.done, errors: run.errors, codes,
		confidence: await counts(`SELECT confidence "key", count(*)::INTEGER n ${ok} GROUP BY 1 ORDER BY 2 DESC`, id),
		facets, sideEffects,
		tasks: await counts(`SELECT ${field('task_verb')} || ' ' || lower(${field('task_object')}) "key", count(*)::INTEGER n ${ok} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 40`, id),
		secondaryPairs: await all(`SELECT primary_code "primary", secondary_code secondary, count(*)::INTEGER n ${ok} AND secondary_code IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20`, id),
		examples: grouped,
		crosstab,
		comparison: await comparePurpose(run.id, run.scope.startsWith('merge:') ? run.scope.slice(6).split('+')[0] : '')
	};
	write(`results/${run.id}.json`, results);
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** Agreement corrected for chance. */
function cohensKappa(pairs: [string, string][]): number {
	return round3(kappaInterval(pairs.map(([a, b]) => ({ a, b, n: 1 }))).kappa);
}

/** How a purpose run's labels differ from the latest earlier purpose run on the same skills. */
// A merged final run is compared with its base run, so the page shows what the relabel changed.
async function comparePurpose(runId: string, preferred: string): Promise<RunComparison | null> {
	const previous = await one<{ id: string; taxonomy_id: string; overlap: number; same_code: number; same_group: number }>(`
		SELECT b.run_id id, any_value(rb.taxonomy_id) taxonomy_id, count(*)::INTEGER overlap,
			count(*) FILTER (WHERE a.primary_code = b.primary_code)::INTEGER same_code,
			count(*) FILTER (WHERE left(a.primary_code, 1) = left(b.primary_code, 1))::INTEGER same_group
		FROM labels a
		JOIN labels b ON b.item_id = a.item_id AND b.run_id <> a.run_id AND b.error IS NULL
		JOIN runs rb ON rb.id = b.run_id AND rb.task = 'purpose' AND rb.created_at < (SELECT created_at FROM runs WHERE id = $1)
		WHERE a.run_id = $1 AND a.error IS NULL
		GROUP BY 1 HAVING count(*) >= 20 ORDER BY (b.run_id = $2) DESC, max(rb.created_at) DESC LIMIT 1`, [runId, preferred]);
	if (!previous) return null;
	const pair = `FROM labels a JOIN labels b ON b.item_id = a.item_id AND b.run_id = $2 AND b.error IS NULL WHERE a.run_id = $1 AND a.error IS NULL`;
	const pairs = await all<{ a: string; b: string; confidence: string }>(`SELECT a.primary_code a, b.primary_code b, a.confidence ${pair}`, [runId, previous.id]);
	const byConfidence = new Map<string, { n: number; same: number }>();
	for (const p of pairs) {
		const entry = byConfidence.get(p.confidence) ?? { n: 0, same: 0 };
		entry.n++;
		if (p.a === p.b) entry.same++;
		byConfidence.set(p.confidence, entry);
	}
	return {
		previousRunId: previous.id,
		previousTaxonomyId: previous.taxonomy_id,
		overlap: previous.overlap,
		sameCode: previous.same_code,
		sameGroup: previous.same_group,
		kappaCode: cohensKappa(pairs.map((p) => [p.a, p.b])),
		kappaGroup: cohensKappa(pairs.map((p) => [p.a.slice(0, 1), p.b.slice(0, 1)])),
		stabilityByConfidence: ['high', 'medium', 'low'].filter((key) => byConfidence.has(key)).map((key) => ({ key, ...byConfidence.get(key)! })),
		changes: await all(`SELECT b.primary_code "from", a.primary_code "to", count(*)::INTEGER n ${pair} AND a.primary_code <> b.primary_code GROUP BY 1, 2 ORDER BY 3 DESC, 1 LIMIT 20`, [runId, previous.id]),
		previousConfidence: await counts(`SELECT b.confidence "key", count(*)::INTEGER n ${pair} GROUP BY 1 ORDER BY 2 DESC`, [runId, previous.id])
	};
}

async function exportContext(run: RunSummary): Promise<void> {
	const id = [run.id];
	const codes = await all<CodeCount>(`
		SELECT l.primary_code code, count(DISTINCT l.item_id)::INTEGER n, count(o.file_sha)::INTEGER files,
			count(DISTINCT split_part(l.item_id, '/', 1))::INTEGER owners
		FROM labels l LEFT JOIN occurrences o ON o.repo_full_name = l.item_id
		WHERE l.run_id = $1 AND l.error IS NULL GROUP BY 1 ORDER BY 2 DESC`, id);
	const examples = await all<RepoExample & { code: string }>(`
		WITH f AS (SELECT repo_full_name, count(*)::INTEGER files FROM occurrences GROUP BY 1)
		SELECT l.primary_code code, l.item_id repo, ${field('repo_summary')} summary, l.confidence,
			coalesce(r.stars, 0) stars, coalesce(f.files, 0) files, 'https://github.com/' || l.item_id url
		FROM labels l LEFT JOIN repos r ON r.full_name = l.item_id LEFT JOIN f ON f.repo_full_name = l.item_id
		WHERE l.run_id = $1 AND l.error IS NULL
		QUALIFY row_number() OVER (PARTITION BY l.primary_code ORDER BY (l.confidence = 'high') DESC, r.stars DESC NULLS LAST, l.item_id) <= 6`, id);
	const grouped: Record<string, RepoExample[]> = {};
	for (const { code, ...example } of examples) (grouped[code] ??= []).push(example);
	const results: ContextResults = {
		runId: run.id, task: 'context', taxonomyId: run.taxonomyId, generatedAt: new Date().toISOString(),
		labeled: run.done, errors: run.errors, codes,
		confidence: await counts(`SELECT confidence "key", count(*)::INTEGER n FROM labels WHERE run_id = $1 AND error IS NULL GROUP BY 1 ORDER BY 2 DESC`, id),
		examples: grouped
	};
	write(`results/${run.id}.json`, results);
}

/** Cohen's kappa between the blind guesses of each pair of reviewers, on the items both have reviewed. */
async function reviewerAgreement(setId: string, guess: string, reviewers: string[]): Promise<ReviewerAgreement[]> {
	const pairs = reviewers.flatMap((first, i) => reviewers.slice(i + 1).map((second) => [first, second]));
	const agreement: ReviewerAgreement[] = [];
	for (const [first, second] of pairs) {
		const cells = await all<{ a: string; b: string; n: number }>(`
			SELECT x.${guess} a, y.${guess} b, count(*)::INTEGER n
			FROM reviews x JOIN reviews y ON y.set_id = x.set_id AND y.item_id = x.item_id AND y.reviewer = $3
			WHERE x.set_id = $1 AND x.reviewer = $2 GROUP BY 1, 2`, [setId, first, second]);
		if (!cells.length) continue;
		const { kappa, low, high } = kappaInterval(cells);
		agreement.push({
			reviewers: [first, second],
			items: cells.reduce((sum, cell) => sum + cell.n, 0),
			agree: cells.reduce((sum, cell) => sum + (cell.a === cell.b ? cell.n : 0), 0),
			kappa: round3(kappa), low: round3(low), high: round3(high)
		});
	}
	return agreement;
}

/** Cohen's kappa between each reviewer's blind guess and the model's label. */
async function modelAgreement(setId: string, guess: string, model: string, reviewers: string[]): Promise<ReviewerAgreement[]> {
	const agreement: ReviewerAgreement[] = [];
	for (const reviewer of reviewers) {
		const cells = await all<{ a: string; b: string; n: number }>(`
			SELECT r.${guess} a, ${model} b, count(*)::INTEGER n
			FROM reviews r JOIN review_sets s ON s.id = r.set_id JOIN labels l ON l.run_id = s.run_id AND l.item_id = r.item_id
			WHERE r.set_id = $1 AND r.reviewer = $2 GROUP BY 1, 2`, [setId, reviewer]);
		if (!cells.length) continue;
		const { kappa, low, high } = kappaInterval(cells);
		agreement.push({
			reviewers: [reviewer, 'model'],
			items: cells.reduce((sum, cell) => sum + cell.n, 0),
			agree: cells.reduce((sum, cell) => sum + (cell.a === cell.b ? cell.n : 0), 0),
			kappa: round3(kappa), low: round3(low), high: round3(high)
		});
	}
	return agreement;
}

export async function exportReviews(): Promise<void> {
	const sets = await all<{ id: string; run_id: string; size: number; task: RunRow['task']; sampling: ReviewSummary['sampling'] }>(
		`SELECT s.id, s.run_id, s.size, r.task, coalesce(s.sampling, 'random') sampling FROM review_sets s JOIN runs r ON r.id = s.run_id ORDER BY s.created_at`);
	const summaries: ReviewSummary[] = [];
	for (const set of sets) {
		const reviewers = await counts(`SELECT reviewer "key", count(*)::INTEGER n FROM reviews WHERE set_id = $1 GROUP BY 1 ORDER BY min(created_at), 1`, [set.id]);
		if (!reviewers.length) continue;
		// The first reviewer's numbers stand for the set, so each item counts once and a second reviewer can't narrow the intervals.
		const params = [set.id, reviewers[0].key];
		const exact = guessesExactCode(set.task);
		const guess = exact ? 'guess_code' : 'guess_group';
		const model = exact ? 'l.primary_code' : 'left(l.primary_code, 1)';
		const joined = `FROM reviews r JOIN review_sets s ON s.id = r.set_id JOIN labels l ON l.run_id = s.run_id AND l.item_id = r.item_id WHERE r.set_id = $1 AND r.reviewer = $2`;
		const stats = await one<{ reviewed: number; agree: number }>(
			`SELECT count(*)::INTEGER reviewed, count(*) FILTER (WHERE r.${guess} = ${model})::INTEGER agree ${joined}`, params);
		summaries.push({
			setId: set.id, runId: set.run_id, task: set.task, sampling: set.sampling, guessLevel: exact ? 'code' : 'group', size: set.size, reviewed: stats?.reviewed ?? 0,
			reviewers,
			guessAgreement: stats?.reviewed ? stats.agree / stats.reviewed : 0,
			verdicts: await counts(`SELECT verdict "key", count(*)::INTEGER n FROM reviews WHERE set_id = $1 AND reviewer = $2 GROUP BY 1 ORDER BY 2 DESC`, params),
			verdictsByCode: await all(`SELECT l.primary_code code, r.verdict, count(*)::INTEGER n ${joined} GROUP BY 1, 2 ORDER BY 1, 2`, params),
			confusion: await all(`SELECT r.${guess} guess, ${model} model, count(*)::INTEGER n ${joined} GROUP BY 1, 2 ORDER BY 1, 2`, params),
			agreement: await reviewerAgreement(set.id, guess, reviewers.map((r) => r.key)),
			modelAgreement: await modelAgreement(set.id, guess, model, reviewers.map((r) => r.key)),
			verdictsByReviewer: await Promise.all(reviewers.map(async ({ key }) => ({
				reviewer: key,
				verdicts: await counts(`SELECT verdict "key", count(*)::INTEGER n FROM reviews WHERE set_id = $1 AND reviewer = $2 GROUP BY 1 ORDER BY 2 DESC`, [set.id, key])
			})))
		});
	}
	write('reviews.json', summaries);
}

/** The headline labels: the merged final purpose run if there is one, and the newest full context run. */
async function headlineRuns() {
	const purpose = await one<{ id: string; taxonomy_id: string }>(`
		SELECT id, taxonomy_id FROM runs WHERE task = 'purpose' AND status = 'done'
		ORDER BY starts_with(scope, 'merge:') DESC, (scope = 'all') DESC, created_at DESC LIMIT 1`);
	const context = await one<{ id: string; taxonomy_id: string }>(`
		SELECT id, taxonomy_id FROM runs WHERE task = 'context' AND status = 'done' ORDER BY (scope = 'all') DESC, created_at DESC LIMIT 1`);
	return purpose && context ? { purpose, context } : null;
}

export async function exportRq1(): Promise<void> {
	const headline = await headlineRuns();
	if (headline) write('rq1.json', await buildRq1(headline.purpose, headline.context));
}

export async function exportRq2(): Promise<void> {
	const headline = await headlineRuns();
	if (headline) write('rq2.json', await buildRq2(headline.purpose, headline.context));
}

export async function exportAll(ctx: JobContext): Promise<void> {
	ctx.log('Exporting dataset summary');
	await exportDataset();
	const runs = await exportRuns();
	for (const run of runs.filter((r) => r.done > 0)) {
		ctx.log(`Exporting results of ${run.id}`);
		await (run.task === 'purpose' ? exportPurpose(run) : exportContext(run));
	}
	await exportReviews();
	ctx.log('Exporting the RQ1 and RQ2 analyses');
	await exportRq1();
	await exportRq2();
	ctx.log(`Wrote JSON summaries to ${EXPORT_DIR}`);
}
