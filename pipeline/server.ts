// Local control server for the pipeline: `npm run pipeline`.
// The SvelteKit dev server proxies the Control and Review pages to it. It listens on
// 127.0.0.1 only and is never deployed; the public site reads committed JSON instead.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { execFileSync } from 'node:child_process';
import { PIPELINE_PORT } from './lib/config.ts';
import { all, getMeta, one } from './lib/db.ts';
import { exportAll } from './lib/export.ts';
import { fetchGithub } from './lib/github.ts';
import { datasetStage, ingestFull, ingestMetadata, ingestSample } from './lib/ingest.ts';
import { cancelJob, listJobs, startJob } from './lib/jobs.ts';
import { createReviewSet, listReviewSets, nextReviewItem, saveReview, type ReviewInput } from './lib/review.ts';
import { cancelRun, createRun, hasApiKey, mergeRuns, resumeRuns, retryRun, runUsage, startFallback, type RunOptions, type RunRow } from './lib/runs.ts';

function ghUser(): string | null {
	try {
		return execFileSync('gh', ['api', 'user', '--jq', '.login'], { encoding: 'utf8', timeout: 10_000 }).trim() || null;
	} catch {
		return null;
	}
}
const githubUser = ghUser();

async function status() {
	const stage = await datasetStage();
	const counts = await one(`
		SELECT (SELECT count(*) FROM occurrences)::INTEGER files, (SELECT count(*) FROM skills)::INTEGER skills,
			(SELECT count(*) FROM skills WHERE content IS NOT NULL)::INTEGER "withText",
			(SELECT count(*) FROM skills WHERE in_sample)::INTEGER "sample", (SELECT count(*) FROM repos)::INTEGER repos,
			(SELECT count(*) FROM repo_github WHERE status IN ('ok', 'not_found'))::INTEGER "githubFetched",
			(SELECT count(DISTINCT o.repo_full_name) FROM occurrences o JOIN skills s USING (file_sha) WHERE s.in_sample)::INTEGER "sampleRepos",
			(SELECT count(*) FROM repo_github g WHERE g.status IN ('ok', 'not_found') AND g.full_name IN
				(SELECT o.repo_full_name FROM occurrences o JOIN skills s USING (file_sha) WHERE s.in_sample))::INTEGER "sampleReposFetched"`);
	const runs = await all<RunRow & { done: number; errors: number; submitted: number }>(`
		SELECT r.*, count(*) FILTER (WHERE i.status = 'done')::INTEGER done, count(*) FILTER (WHERE i.status = 'error')::INTEGER errors,
			count(*) FILTER (WHERE i.status = 'submitted')::INTEGER submitted
		FROM runs r LEFT JOIN run_items i ON i.run_id = r.id GROUP BY ALL ORDER BY r.created_at DESC LIMIT 30`);
	const withCost = await Promise.all(runs.map(async (r) => ({ ...r, costUsd: (await runUsage(r.id, r.model)).cost_usd })));
	return {
		stage,
		revision: (await getMeta('dataset_revision')) ?? null,
		counts,
		apiKey: hasApiKey(),
		githubUser,
		jobs: listJobs(),
		runs: withCost,
		reviewSets: await listReviewSets()
	};
}

async function labels(runId: string, params: URLSearchParams) {
	const code = params.get('code');
	const limit = Math.min(Number(params.get('limit') ?? 50), 200);
	const offset = Number(params.get('offset') ?? 0);
	const filter = code === 'errors' ? 'AND l.error IS NOT NULL' : code ? 'AND l.primary_code = $2' : '';
	return all(
		`SELECT l.item_id, coalesce(s.name, l.item_id) AS "name", l.primary_code, l.secondary_code, l.confidence, l.error,
			coalesce(json_extract_string(l.label, '$.task_summary'), json_extract_string(l.label, '$.repo_summary')) summary,
			json_extract_string(l.label, '$.justification') justification
		FROM labels l LEFT JOIN skills s ON s.file_sha = l.item_id
		WHERE l.run_id = $1 ${filter} ORDER BY l.item_id LIMIT ${limit} OFFSET ${offset}`,
		code && code !== 'errors' ? [runId, code] : [runId]
	);
}

const INGEST = { sample: ingestSample, metadata: ingestMetadata, full: ingestFull } as const;

type Handler = (body: Record<string, unknown>, url: URL, match: RegExpMatchArray) => Promise<unknown>;

const routes: [string, RegExp, Handler][] = [
	['GET', /^\/api\/status$/, () => status()],
	[
		'POST',
		/^\/api\/ingest$/,
		async (body) => {
			const step = body.step as keyof typeof INGEST;
			if (!INGEST[step]) throw new Error('Unknown ingest step');
			return startJob('ingest', 'ingest', `Load dataset (${step})`, INGEST[step]);
		}
	],
	['POST', /^\/api\/github$/, async (body) => startJob('github', 'github', 'Fetch GitHub signals', (ctx) => fetchGithub(body.scope === 'all' ? 'all' : 'sample', ctx))],
	['POST', /^\/api\/export$/, async () => startJob('export', 'export', 'Export JSON summaries', exportAll)],
	['POST', /^\/api\/runs$/, async (body) => createRun(body as unknown as RunOptions)],
	['POST', /^\/api\/runs\/([^/]+)\/cancel$/, async (_body, _url, match) => cancelRun(match[1]).then(() => cancelJob(`run:${match[1]}`))],
	['POST', /^\/api\/runs\/([^/]+)\/retry$/, async (_body, _url, match) => retryRun(match[1])],
	['POST', /^\/api\/runs\/merge$/, async (body) => mergeRuns(String(body.base), String(body.override))],
	['POST', /^\/api\/runs\/([^/]+)\/fallback$/, async (body, _url, match) => startFallback(match[1], String(body.model ?? 'claude-sonnet-5-5'))],
	['GET', /^\/api\/runs\/([^/]+)\/labels$/, (_body, url, match) => labels(match[1], url.searchParams)],
	['POST', /^\/api\/jobs\/([^/]+)\/cancel$/, async (_body, _url, match) => cancelJob(decodeURIComponent(match[1]))],
	['GET', /^\/api\/review-sets$/, () => listReviewSets()],
	['POST', /^\/api\/review-sets$/, (body) => createReviewSet(String(body.runId), Number(body.size ?? 100), Number(body.seed ?? 1))],
	['GET', /^\/api\/review\/next$/, (_body, url) => nextReviewItem(url.searchParams.get('set') ?? '', url.searchParams.get('reviewer') ?? '')],
	['POST', /^\/api\/review$/, (body) => saveReview(body as unknown as ReviewInput)]
];

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);
	const text = Buffer.concat(chunks).toString('utf8');
	return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

function send(res: ServerResponse, status: number, data: unknown) {
	res.writeHead(status, { 'Content-Type': 'application/json' });
	res.end(JSON.stringify(data ?? null));
}

const server = createServer(async (req, res) => {
	const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
	for (const [method, pattern, handler] of routes) {
		const match = url.pathname.match(pattern);
		if (!match || req.method !== method) continue;
		try {
			send(res, 200, await handler(req.method === 'POST' ? await readBody(req) : {}, url, match));
		} catch (error) {
			send(res, 400, { error: error instanceof Error ? error.message : String(error) });
		}
		return;
	}
	send(res, 404, { error: 'Not found' });
});

server.listen(PIPELINE_PORT, '127.0.0.1', async () => {
	console.log(`Pipeline server on http://127.0.0.1:${PIPELINE_PORT}`);
	await resumeRuns();
});
