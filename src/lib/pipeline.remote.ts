import { error } from '@sveltejs/kit';
import { dev } from '$app/env';
import { command, query } from '$app/server';
import * as v from 'valibot';
import type { PipelineStatus, ReviewItem, LabelRow } from './pipeline-types.ts';

// Proxies the Control and Review pages to the local pipeline server (`npm run pipeline`).
// Only active under `npm run dev`: the deployed site never talks to the pipeline.

const PIPELINE_URL = 'http://127.0.0.1:5174';

async function call<T>(path: string, body?: unknown): Promise<T> {
	if (!dev) error(404, 'The pipeline only runs locally.');
	let response: Response;
	try {
		response = await fetch(`${PIPELINE_URL}${path}`, {
			method: body === undefined ? 'GET' : 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: body === undefined ? undefined : JSON.stringify(body)
		});
	} catch {
		error(503, 'The pipeline server is not running. Start it with `npm run pipeline`.');
	}
	const data = (await response.json()) as T & { error?: string };
	if (!response.ok) error(response.status === 404 ? 404 : 400, data.error ?? 'Pipeline error');
	return data;
}

const offline = (reason: 'deployed' | 'not-running'): PipelineStatus => ({ online: false, reason });

async function status(): Promise<PipelineStatus> {
	if (!dev) return offline('deployed');
	try {
		return { online: true, ...(await call<Omit<Extract<PipelineStatus, { online: true }>, 'online'>>('/api/status')) };
	} catch {
		return offline('not-running');
	}
}

/** Live pipeline status, refreshed every 2 seconds while a page uses it. */
export const liveStatus = query.live(async function* () {
	while (true) {
		const current = await status();
		yield current;
		if (current.online === false && current.reason === 'deployed') return;
		await new Promise((resolve) => setTimeout(resolve, 2000));
	}
});

export const getLabels = query(
	v.object({ runId: v.string(), code: v.optional(v.string()), offset: v.optional(v.number()) }),
	({ runId, code, offset }) => {
		const params = new URLSearchParams({ limit: '50', offset: String(offset ?? 0) });
		if (code) params.set('code', code);
		return call<LabelRow[]>(`/api/runs/${encodeURIComponent(runId)}/labels?${params}`);
	}
);

export const startIngest = command(v.picklist(['sample', 'metadata', 'full']), (step) => call('/api/ingest', { step }));

export const startGithub = command(v.picklist(['sample', 'all']), (scope) => call('/api/github', { scope }));

export const startExport = command(() => call('/api/export', {}));

export const startRun = command(
	v.object({
		task: v.picklist(['purpose', 'context']),
		taxonomyId: v.optional(v.string()),
		scope: v.picklist(['sample', 'all', 'run']),
		fromRun: v.optional(v.string()),
		limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
		seed: v.optional(v.pipe(v.number(), v.integer())),
		mode: v.picklist(['auto', 'direct', 'batch']),
		effort: v.picklist(['low', 'medium', 'high']),
		thinking: v.picklist(['adaptive', 'disabled']),
		note: v.optional(v.string())
	}),
	(options) => call<{ id: string }>('/api/runs', options)
);

export const cancelRun = command(v.string(), (id) => call(`/api/runs/${encodeURIComponent(id)}/cancel`, {}));

export const retryRun = command(v.string(), (id) => call(`/api/runs/${encodeURIComponent(id)}/retry`, {}));

export const cancelJob = command(v.string(), (id) => call(`/api/jobs/${encodeURIComponent(id)}/cancel`, {}));

export const createReviewSet = command(
	v.object({ runId: v.string(), size: v.pipe(v.number(), v.integer(), v.minValue(1)), seed: v.pipe(v.number(), v.integer()) }),
	(input) => call<{ id: string; size: number }>('/api/review-sets', input)
);

export const getNextReview = query(v.object({ setId: v.string(), reviewer: v.string() }), ({ setId, reviewer }) =>
	call<ReviewItem>(`/api/review/next?${new URLSearchParams({ set: setId, reviewer })}`)
);

export const submitReview = command(
	v.object({
		setId: v.string(),
		itemId: v.string(),
		reviewer: v.pipe(v.string(), v.trim(), v.nonEmpty()),
		guessGroup: v.string(),
		guessCode: v.optional(v.string()),
		verdict: v.picklist(['correct', 'partial', 'wrong']),
		correctedCode: v.optional(v.string()),
		note: v.optional(v.string())
	}),
	(input) => call('/api/review', input)
);
