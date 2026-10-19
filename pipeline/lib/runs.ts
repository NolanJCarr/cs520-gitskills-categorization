import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { getTaxonomy, latestTaxonomy, outputSchema, systemPrompt, type Taxonomy } from '../../src/lib/taxonomy/index.ts';
import { DEFAULT_MODEL } from './config.ts';
import type { DuckDBAppender } from '@duckdb/node-api';
import { all, now, one, run, withConnection } from './db.ts';
import { datasetStage } from './ingest.ts';
import { sleep, startJob, type JobContext } from './jobs.ts';
import { contextMessages, purposeMessages, quote } from './messages.ts';

// A run classifies a fixed, recorded set of items (skills or repositories) with one
// taxonomy version, prompt and model. Small runs call the Messages API directly;
// large runs go through the Message Batches API (50% cheaper, results within 24 h).

export interface RunOptions {
	task: Taxonomy['task'];
	taxonomyId?: string;
	model?: string;
	effort?: 'low' | 'medium' | 'high';
	thinking?: 'adaptive' | 'disabled';
	mode?: 'auto' | 'direct' | 'batch';
	/**
	 * 'run' classifies the repositories that contain the skills labeled in `fromRun` (context task only).
	 * 'rerun' relabels a subset of `fromRun`'s skills, filtered by code prefix and confidence (purpose only).
	 */
	scope: 'sample' | 'all' | 'run' | 'rerun';
	fromRun?: string;
	/** For 'rerun': only labels whose primary code starts with this, e.g. "A". */
	codePrefix?: string;
	/** For 'rerun': only labels with these confidences. */
	confidences?: ('high' | 'medium' | 'low')[];
	limit?: number;
	seed?: number;
	note?: string;
}

export interface RunRow {
	id: string;
	task: Taxonomy['task'];
	taxonomy_id: string;
	prompt_version: number;
	prompt_hash: string;
	model: string;
	effort: string;
	thinking: string;
	mode: 'direct' | 'batch';
	scope: string;
	item_limit: number | null;
	seed: number;
	note: string | null;
	status: 'running' | 'done' | 'cancelled' | 'failed';
	item_count: number;
	created_at: string;
	started_at: string | null;
	finished_at: string | null;
	error: string | null;
}

const DIRECT_LIMIT = 500;
const DIRECT_CONCURRENCY = 8;
const BATCH_MAX_REQUESTS = 5000;
const BATCH_MAX_BYTES = 150e6;
// Requests waiting at Anthropic per run. Batches take ~20 min, so this caps throughput; a full
// queue for the account tier is handled by deferring submission (see submitBatches).
const MAX_IN_FLIGHT = 200_000;
const POLL_MS = 60_000;

// USD per million tokens (standard rates; the Batches API charges half).
const PRICES: Record<string, { input: number; output: number }> = {
	'claude-haiku-5-5': { input: 0.1, output: 0.5 },
	'claude-sonnet-5-5': { input: 2, output: 10 },
	'claude-opus-5-5': { input: 4, output: 20 }
};

export interface Usage {
	input_tokens: number;
	cache_write_tokens: number;
	cache_read_tokens: number;
	output_tokens: number;
}

/** Cache writes cost 1.25x (5 min TTL, direct) or 2x (1 h TTL, batch); cache reads 0.1x. */
export function costUsd(model: string, usage: Usage, batch: boolean): number {
	const price = PRICES[model] ?? Object.entries(PRICES).find(([id]) => model.startsWith(id))?.[1] ?? PRICES[DEFAULT_MODEL];
	const write = batch ? 2 : 1.25;
	const total =
		usage.input_tokens * price.input +
		usage.cache_write_tokens * price.input * write +
		usage.cache_read_tokens * price.input * 0.1 +
		usage.output_tokens * price.output;
	return (total / 1e6) * (batch ? 0.5 : 1);
}

let client: Anthropic | undefined;
function anthropic(): Anthropic {
	if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set. Add it to .env in the repository root.');
	client ??= new Anthropic({ maxRetries: 4 });
	return client;
}

export function hasApiKey(): boolean {
	return Boolean(process.env.ANTHROPIC_API_KEY);
}

function promptHash(taxonomy: Taxonomy): string {
	return createHash('sha256').update(systemPrompt(taxonomy)).update(JSON.stringify(outputSchema(taxonomy))).digest('hex').slice(0, 12);
}

function customId(task: Taxonomy['task'], item: string): string {
	// custom_id must match ^[a-zA-Z0-9_-]{1,64}$; file SHAs already do, repository names do not.
	return task === 'purpose' ? item : createHash('md5').update(item).digest('hex');
}

export async function createRun(options: RunOptions): Promise<RunRow> {
	if (!hasApiKey()) throw new Error('ANTHROPIC_API_KEY is not set. Add it to .env in the repository root and restart the pipeline server.');
	const stage = await datasetStage();
	if (stage === 'none') throw new Error('Load the dataset sample first.');
	if (options.scope === 'all' && options.task === 'purpose' && stage !== 'full') throw new Error('Scope "all" needs the full dataset text loaded.');
	const taxonomy = options.taxonomyId ? getTaxonomy(options.taxonomyId) : latestTaxonomy(options.task);
	if (taxonomy.task !== options.task) throw new Error(`${taxonomy.id} is not a ${options.task} taxonomy`);

	const seed = options.seed ?? 1;
	const limit = options.limit && options.limit > 0 ? Math.floor(options.limit) : null;
	if (options.scope === 'run') {
		if (options.task !== 'context') throw new Error('Only context runs can take the repositories of another run.');
		const source = options.fromRun ? await getRun(options.fromRun) : undefined;
		if (source?.task !== 'purpose') throw new Error('Pick a purpose run whose repositories to classify.');
	}
	const confidences = (options.confidences?.length ? options.confidences : ['high', 'medium', 'low']).filter((c) => ['high', 'medium', 'low'].includes(c));
	if (options.scope === 'rerun') {
		if (options.task !== 'purpose') throw new Error('Only purpose runs can relabel a subset of another run.');
		const source = options.fromRun ? await getRun(options.fromRun) : undefined;
		if (source?.task !== 'purpose' || source.status !== 'done') throw new Error('Pick a finished purpose run to relabel.');
	}
	const pool =
		options.task === 'purpose'
			? options.scope === 'rerun'
				? `SELECT item_id AS item FROM labels WHERE run_id = ${quote(options.fromRun!)} AND error IS NULL
					AND primary_code LIKE ${quote(`${options.codePrefix ?? ''}%`)} AND confidence IN (${confidences.map(quote).join(',')})`
				: `SELECT file_sha AS item FROM skills WHERE content IS NOT NULL ${options.scope === 'sample' ? 'AND in_sample' : ''}`
			: options.scope === 'run'
				? // Every repository holding a copy of a labeled skill, so purpose and context can be crossed.
					`SELECT DISTINCT o.repo_full_name AS item FROM occurrences o JOIN labels l ON l.item_id = o.file_sha
					WHERE l.run_id = ${quote(options.fromRun!)} AND l.error IS NULL`
				: options.scope === 'sample'
					? `SELECT DISTINCT o.repo_full_name AS item FROM occurrences o JOIN skills s USING (file_sha) WHERE s.in_sample`
					: `SELECT full_name AS item FROM repos`;
	const scope =
		options.scope === 'run'
			? `run:${options.fromRun}`
			: options.scope === 'rerun'
				? `rerun:${options.fromRun}:${options.codePrefix ?? ''}*:${confidences.join('+')}`
				: options.scope;
	const count = (await one<{ n: number }>(`SELECT count(*)::INTEGER n FROM (${pool})`))?.n ?? 0;
	const itemCount = limit ? Math.min(limit, count) : count;
	if (itemCount === 0) throw new Error('No items match this scope.');

	const mode = options.mode && options.mode !== 'auto' ? options.mode : itemCount <= DIRECT_LIMIT ? 'direct' : 'batch';
	const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
	let id = `${options.task}-${stamp}`;
	for (let n = 2; await getRun(id); n++) id = `${options.task}-${stamp}-${n}`;
	const createdAt = now();

	await withConnection(async (db) => {
		await db.run(
			`INSERT INTO runs VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'running', $14, $15, $15, NULL, NULL)`,
			[
				id, options.task, taxonomy.id, taxonomy.promptVersion, promptHash(taxonomy), options.model ?? DEFAULT_MODEL,
				options.effort ?? 'low', options.thinking ?? 'adaptive', mode, scope, limit, seed,
				options.note ?? null, itemCount, createdAt
			]
		);
		// A seeded hash order makes the random selection reproducible.
		await db.run(
			`INSERT INTO run_items
			SELECT $1, item, 'pending', NULL FROM (${pool}) ORDER BY md5(item || $2) ${limit ? `LIMIT ${limit}` : ''}`,
			[id, String(seed)]
		);
	});
	const created = (await getRun(id))!;
	startRunJob(created);
	return created;
}

export function getRun(id: string): Promise<RunRow | undefined> {
	return one<RunRow>('SELECT * FROM runs WHERE id = $1', [id]);
}

export function startRunJob(row: RunRow) {
	return startJob(`run:${row.id}`, 'run', `${row.task} run ${row.id}`, async (ctx) => {
		try {
			await (row.mode === 'direct' ? runDirect(row, ctx) : runBatch(row, ctx));
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			await run(`UPDATE runs SET status = 'failed', error = $2, finished_at = $3 WHERE id = $1 AND status = 'running'`, [row.id, message, now()]);
			throw error;
		}
	});
}

/** Restarts the job loop for runs that were still active when the server stopped. */
export async function resumeRuns(): Promise<void> {
	for (const row of await all<RunRow>(`SELECT * FROM runs WHERE status = 'running'`)) startRunJob(row);
}

/** Puts errored items back in the queue and restarts the run (e.g. after rate limits or refusals). */
export async function retryRun(id: string): Promise<RunRow> {
	const row = await getRun(id);
	if (!row) throw new Error(`No run ${id}`);
	await withConnection(async (db) => {
		await db.run(`DELETE FROM labels WHERE run_id = $1 AND error IS NOT NULL`, [id]);
		await db.run(`UPDATE run_items SET status = 'pending', batch_id = NULL WHERE run_id = $1 AND status = 'error'`, [id]);
		await db.run(`UPDATE runs SET status = 'running', finished_at = NULL, error = NULL WHERE id = $1`, [id]);
	});
	const updated = (await getRun(id))!;
	startRunJob(updated);
	return updated;
}

/**
 * Re-runs a finished run's failed items on another model, directly (they are few). Haiku's
 * safety classifier declines some skills (security tooling, for example) and has no server-side
 * fallback, so these go to a larger model. Successful labels replace the errors and record the
 * model that produced them; items that fail again keep their original error.
 */
export function startFallback(runId: string, model: string) {
	return startJob(`fallback:${runId}`, 'fallback', `Retry errors of ${runId} with ${model}`, async (ctx) => {
		const row = await getRun(runId);
		if (!row) throw new Error(`No run ${runId}`);
		if (row.status === 'running') throw new Error('Wait for the run to finish first.');
		const taxonomy = getTaxonomy(row.taxonomy_id);
		const items = (await all<{ item_id: string }>(`SELECT item_id FROM labels WHERE run_id = $1 AND error IS NOT NULL`, [runId])).map((r) => r.item_id);
		ctx.log(`${items.length} failed items to retry with ${model}`);
		let next = 0;
		let fixed = 0;
		const worker = async () => {
			while (true) {
				const item = items[next++];
				if (item === undefined || ctx.signal.aborted) return;
				const message = (await buildMessages(row.task, [item])).get(item);
				if (message) {
					try {
						const response = await anthropic().messages.create(requestParams({ ...row, model }, taxonomy, message, false), { signal: ctx.signal });
						const parsed = parseMessage(response);
						if (parsed.error) ctx.log(`${item}: ${parsed.error}`);
						else {
							await saveLabel(row.id, row.task, item, parsed, false);
							fixed++;
						}
					} catch (error) {
						if (ctx.signal.aborted) return;
						ctx.log(`${item}: ${error instanceof Error ? error.message.slice(0, 200) : String(error)}`);
					}
				}
				ctx.progress(Math.min(next, items.length), items.length, 'items');
			}
		};
		await Promise.all(Array.from({ length: 4 }, worker));
		ctx.log(`Fixed ${fixed} of ${items.length} with ${model}`);
	});
}

/**
 * Builds a final run from a base run and a later 'rerun' of part of it: every label comes from
 * the base, except items the rerun labeled, which take the rerun's label. Token counts are zeroed
 * so the merged run adds no cost; the run record names both sources.
 */
export async function mergeRuns(baseId: string, overrideId: string): Promise<RunRow> {
	const [base, override] = [await getRun(baseId), await getRun(overrideId)];
	if (!base || !override || base.task !== 'purpose' || override.task !== 'purpose') throw new Error('Merge needs two purpose runs.');
	if (base.status !== 'done' || override.status !== 'done') throw new Error('Both runs must be finished.');
	const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
	const id = `purpose-final-${stamp}`;
	const createdAt = now();
	await withConnection(async (db) => {
		await db.run('BEGIN TRANSACTION');
		try {
			await db.run(
				`INSERT INTO runs VALUES ($1, 'purpose', $2, $3, $4, $5, $6, $7, 'merge', $8, NULL, $9, $10, 'done', $11, $12, $12, $12, NULL)`,
				[
					id, override.taxonomy_id, override.prompt_version, override.prompt_hash, base.model, base.effort, base.thinking,
					`merge:${baseId}+${overrideId}`, base.seed,
					`Final labels: ${baseId} (${base.taxonomy_id}) with the items relabeled by ${overrideId} (${override.taxonomy_id})`,
					base.item_count, createdAt
				]
			);
			await db.run(`INSERT INTO run_items SELECT $1, item_id, status, NULL FROM run_items WHERE run_id = $2`, [id, baseId]);
			await db.run(
				`INSERT INTO labels
				SELECT $1, b.item_id,
					CASE WHEN o.item_id IS NULL THEN b.label ELSE o.label END,
					CASE WHEN o.item_id IS NULL THEN b.primary_code ELSE o.primary_code END,
					CASE WHEN o.item_id IS NULL THEN b.secondary_code ELSE o.secondary_code END,
					CASE WHEN o.item_id IS NULL THEN b.confidence ELSE o.confidence END,
					CASE WHEN o.item_id IS NULL THEN b.stop_reason ELSE o.stop_reason END,
					0, 0, 0, 0, b.batch, b.error, $4,
					CASE WHEN o.item_id IS NULL THEN coalesce(b.model, $5) ELSE coalesce(o.model, $6) END
				FROM labels b LEFT JOIN labels o ON o.run_id = $3 AND o.item_id = b.item_id AND o.error IS NULL
				WHERE b.run_id = $2`,
				[id, baseId, overrideId, createdAt, base.model, override.model]
			);
			await db.run('COMMIT');
		} catch (error) {
			await db.run('ROLLBACK');
			throw error;
		}
	});
	return (await getRun(id))!;
}

export async function cancelRun(id: string): Promise<void> {
	const row = await getRun(id);
	if (!row) throw new Error(`No run ${id}`);
	if (row.mode === 'batch') {
		const open = await all<{ id: string }>(`SELECT id FROM batches WHERE run_id = $1 AND status <> 'ended'`, [id]);
		for (const batch of open) await anthropic().messages.batches.cancel(batch.id);
	}
	await run(`UPDATE runs SET status = 'cancelled', finished_at = $2 WHERE id = $1`, [id, now()]);
}

function requestParams(row: RunRow, taxonomy: Taxonomy, message: string, batch: boolean): Anthropic.MessageCreateParamsNonStreaming {
	return {
		model: row.model,
		max_tokens: 4000,
		system: [{ type: 'text', text: systemPrompt(taxonomy), cache_control: { type: 'ephemeral', ttl: batch ? '1h' : '5m' } }],
		messages: [{ role: 'user', content: message }],
		thinking: row.thinking === 'disabled' ? { type: 'disabled' } : { type: 'adaptive' },
		output_config: {
			effort: row.effort as 'low' | 'medium' | 'high',
			format: { type: 'json_schema', schema: outputSchema(taxonomy) }
		}
	};
}

function buildMessages(task: Taxonomy['task'], ids: string[]) {
	return task === 'purpose' ? purposeMessages(ids) : contextMessages(ids);
}

interface Parsed {
	label: Record<string, unknown> | null;
	stopReason: string | null;
	error: string | null;
	usage: Usage;
	/** Model that answered, recorded for fallback retries. */
	model?: string;
}

function parseMessage(message: Anthropic.Message): Parsed {
	const usage: Usage = {
		input_tokens: message.usage.input_tokens,
		cache_write_tokens: message.usage.cache_creation_input_tokens ?? 0,
		cache_read_tokens: message.usage.cache_read_input_tokens ?? 0,
		output_tokens: message.usage.output_tokens
	};
	if (message.stop_reason !== 'end_turn') return { label: null, stopReason: message.stop_reason, error: `stop_reason ${message.stop_reason}`, usage, model: message.model };
	const text = message.content.find((block) => block.type === 'text');
	if (!text || text.type !== 'text') return { label: null, stopReason: message.stop_reason, error: 'no text block', usage, model: message.model };
	try {
		return { label: JSON.parse(text.text) as Record<string, unknown>, stopReason: message.stop_reason, error: null, usage, model: message.model };
	} catch {
		return { label: null, stopReason: message.stop_reason, error: 'invalid JSON', usage, model: message.model };
	}
}

const EMPTY_USAGE: Usage = { input_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0, output_tokens: 0 };

function saveLabel(runId: string, task: Taxonomy['task'], item: string, parsed: Parsed, batch: boolean) {
	return saveLabels(runId, task, [{ item, parsed }], batch);
}

/**
 * Writes many labels at once. Rows go through an appender into a temporary staging table and
 * are merged with set-based statements: row-by-row upserts manage only a few hundred per minute
 * once the tables hold millions of rows, far too slow for batch results.
 */
async function saveLabels(runId: string, task: Taxonomy['task'], results: { item: string; parsed: Parsed }[], batch: boolean) {
	if (results.length === 0) return;
	const text = (value: string | null, appender: DuckDBAppender) => (value === null ? appender.appendNull() : appender.appendVarchar(value));
	await withConnection(async (db) => {
		await db.run(`CREATE OR REPLACE TEMP TABLE staged_labels AS SELECT * FROM labels LIMIT 0`);
		const appender = await db.createAppender('staged_labels', 'main', 'temp');
		const createdAt = now();
		for (const { item, parsed } of results) {
			const label = parsed.label;
			text(runId, appender);
			text(item, appender);
			text(label ? JSON.stringify(label) : null, appender);
			text(label ? String(task === 'purpose' ? label.primary : label.context) : null, appender);
			text(label && task === 'purpose' && label.secondary !== 'none' ? String(label.secondary) : null, appender);
			text(label ? String(label.confidence) : null, appender);
			text(parsed.stopReason, appender);
			appender.appendInteger(parsed.usage.input_tokens);
			appender.appendInteger(parsed.usage.cache_write_tokens);
			appender.appendInteger(parsed.usage.cache_read_tokens);
			appender.appendInteger(parsed.usage.output_tokens);
			appender.appendBoolean(batch);
			text(parsed.error, appender);
			text(createdAt, appender);
			text(parsed.model ?? null, appender);
			appender.endRow();
		}
		appender.closeSync();
		await db.run('BEGIN TRANSACTION');
		try {
			await db.run(`DELETE FROM labels WHERE run_id = $1 AND item_id IN (SELECT item_id FROM staged_labels)`, [runId]);
			await db.run(`INSERT INTO labels SELECT * FROM staged_labels`);
			await db.run(`
				UPDATE run_items SET status = CASE WHEN s.error IS NULL THEN 'done' ELSE 'error' END
				FROM staged_labels s WHERE run_items.run_id = s.run_id AND run_items.item_id = s.item_id`);
			await db.run('COMMIT');
		} catch (error) {
			await db.run('ROLLBACK');
			throw error;
		}
	});
}

async function finishRun(row: RunRow, ctx: JobContext) {
	const current = await getRun(row.id);
	if (current?.status !== 'running') return;
	await run(`UPDATE runs SET status = 'done', finished_at = $2 WHERE id = $1`, [row.id, now()]);
	ctx.log('Run finished');
}

async function progress(row: RunRow, ctx: JobContext) {
	const counts = await one<{ finished: number }>(`SELECT count(*) FILTER (WHERE status IN ('done', 'error'))::INTEGER finished FROM run_items WHERE run_id = $1`, [row.id]);
	ctx.progress(counts?.finished ?? 0, row.item_count, row.task === 'purpose' ? 'skills' : 'repos');
}

async function isCancelled(row: RunRow, ctx: JobContext) {
	return ctx.signal.aborted || (await getRun(row.id))?.status === 'cancelled';
}

async function runDirect(row: RunRow, ctx: JobContext): Promise<void> {
	const taxonomy = getTaxonomy(row.taxonomy_id);
	const pending = (await all<{ item_id: string }>(`SELECT item_id FROM run_items WHERE run_id = $1 AND status <> 'done'`, [row.id])).map((r) => r.item_id);
	ctx.log(`Direct run: ${pending.length} items, ${DIRECT_CONCURRENCY} at a time`);
	await progress(row, ctx);

	let next = 0;
	const worker = async (limit = Infinity) => {
		for (let handled = 0; handled < limit; handled++) {
			// Claim the next item before any await, so workers never share or overrun an index.
			const item = pending[next++];
			if (item === undefined || (await isCancelled(row, ctx))) return;
			const message = (await buildMessages(row.task, [item])).get(item);
			if (!message) {
				await saveLabel(row.id, row.task, item, { label: null, stopReason: null, error: 'item not found', usage: EMPTY_USAGE }, false);
				continue;
			}
			try {
				const response = await anthropic().messages.create(requestParams(row, taxonomy, message, false), { signal: ctx.signal });
				await saveLabel(row.id, row.task, item, parseMessage(response), false);
			} catch (error) {
				if (ctx.signal.aborted) return;
				const text = error instanceof Anthropic.APIError ? `${error.status ?? ''} ${error.message}` : String(error);
				await saveLabel(row.id, row.task, item, { label: null, stopReason: null, error: text.slice(0, 500), usage: EMPTY_USAGE }, false);
				if (error instanceof Anthropic.AuthenticationError) throw error;
			}
			await progress(row, ctx);
		}
	};
	// One worker first writes the cached system prompt; parallel first requests would each pay to write it.
	await worker(1);
	await Promise.all(Array.from({ length: DIRECT_CONCURRENCY }, () => worker()));
	if (!(await isCancelled(row, ctx))) await finishRun(row, ctx);
}

async function submitBatches(row: RunRow, taxonomy: Taxonomy, ctx: JobContext) {
	while (!(await isCancelled(row, ctx))) {
		const inFlight = (await one<{ n: number }>(`SELECT count(*)::INTEGER n FROM run_items WHERE run_id = $1 AND status = 'submitted'`, [row.id]))?.n ?? 0;
		if (inFlight >= MAX_IN_FLIGHT) return;
		const pending = (
			await all<{ item_id: string }>(`SELECT item_id FROM run_items WHERE run_id = $1 AND status = 'pending' ORDER BY item_id LIMIT ${BATCH_MAX_REQUESTS}`, [row.id])
		).map((r) => r.item_id);
		if (pending.length === 0) return;

		const messages = await buildMessages(row.task, pending);
		const requests: Anthropic.Messages.Batches.BatchCreateParams.Request[] = [];
		const included: string[] = [];
		let bytes = 0;
		for (const item of pending) {
			const message = messages.get(item);
			if (!message) {
				await saveLabel(row.id, row.task, item, { label: null, stopReason: null, error: 'item not found', usage: EMPTY_USAGE }, true);
				continue;
			}
			const request = { custom_id: customId(row.task, item), params: requestParams(row, taxonomy, message, true) };
			bytes += JSON.stringify(request).length;
			if (bytes > BATCH_MAX_BYTES && requests.length > 0) break;
			requests.push(request);
			included.push(item);
		}
		if (requests.length === 0) continue;

		let batch: Anthropic.Messages.Batches.MessageBatch;
		try {
			batch = await anthropic().messages.batches.create({ requests });
		} catch (error) {
			// The batch queue has a per-tier limit; wait for running batches to drain and try at the next poll.
			if (
				error instanceof Anthropic.RateLimitError ||
				error instanceof Anthropic.APIConnectionError ||
				(error instanceof Anthropic.APIError && (error.status ?? 0) >= 500)
			) {
				ctx.log(`Batch submission deferred: ${error.message.slice(0, 200)}`);
				return;
			}
			throw error;
		}
		await withConnection(async (db) => {
			await db.run(`INSERT INTO batches VALUES ($1, $2, $3, $4, 0, 0, 0, 0, $5, NULL, false)`, [batch.id, row.id, requests.length, batch.processing_status, now()]);
			await db.run(
				`UPDATE run_items SET status = 'submitted', batch_id = $2 WHERE run_id = $1 AND item_id IN (${included.map(quote).join(',')})`,
				[row.id, batch.id]
			);
		});
		ctx.log(`Submitted batch ${batch.id} with ${requests.length} requests`);
	}
}

async function ingestBatch(row: RunRow, batchId: string, ctx: JobContext) {
	const items = await all<{ item_id: string }>(`SELECT item_id FROM run_items WHERE run_id = $1 AND batch_id = $2`, [row.id, batchId]);
	const byCustomId = new Map(items.map((r) => [customId(row.task, r.item_id), r.item_id]));
	// Read the whole result stream before touching the database: a slow consumer leaves the
	// download idle long enough for the connection to be dropped ("terminated").
	const parsed: { item: string; parsed: Parsed }[] = [];
	const expired: string[] = [];
	for await (const result of await anthropic().messages.batches.results(batchId)) {
		const item = byCustomId.get(result.custom_id);
		if (!item) continue;
		if (result.result.type === 'succeeded') {
			parsed.push({ item, parsed: parseMessage(result.result.message) });
		} else if (result.result.type === 'expired') {
			expired.push(item);
		} else {
			const error = result.result.type === 'errored' ? `errored: ${result.result.error.error.type}` : result.result.type;
			parsed.push({ item, parsed: { label: null, stopReason: null, error, usage: EMPTY_USAGE } });
		}
	}
	await saveLabels(row.id, row.task, parsed, true);
	if (expired.length) {
		// Expired requests go back to pending so the next submission retries them.
		await run(`UPDATE run_items SET status = 'pending', batch_id = NULL WHERE run_id = $1 AND item_id IN (${expired.map(quote).join(',')})`, [row.id]);
	}
	await run(`UPDATE batches SET ingested = true WHERE id = $1`, [batchId]);
	await progress(row, ctx);
	ctx.log(`Ingested ${parsed.length + expired.length} results from ${batchId}`);
}

async function runBatch(row: RunRow, ctx: JobContext): Promise<void> {
	const taxonomy = getTaxonomy(row.taxonomy_id);
	while (!(await isCancelled(row, ctx))) {
		await submitBatches(row, taxonomy, ctx);
		const open = await all<{ id: string; status: string; ingested: boolean }>(`SELECT id, status, ingested FROM batches WHERE run_id = $1 AND NOT ingested`, [row.id]);
		for (const batch of open) {
			try {
				const remote = await anthropic().messages.batches.retrieve(batch.id);
				const counts = remote.request_counts;
				await run(`UPDATE batches SET status = $2, succeeded = $3, errored = $4, expired = $5, canceled = $6, ended_at = $7 WHERE id = $1`, [
					batch.id, remote.processing_status, counts.succeeded, counts.errored, counts.expired, counts.canceled, remote.ended_at ?? null
				]);
				if (remote.processing_status === 'ended') await ingestBatch(row, batch.id, ctx);
			} catch (error) {
				if (ctx.signal.aborted || error instanceof Anthropic.AuthenticationError) throw error;
				// Dropped connections while streaming results are common on long runs. Labels are
				// upserted, so the next poll simply downloads the batch's results again.
				ctx.log(`Batch ${batch.id} will be retried: ${error instanceof Error ? error.message : String(error)}`);
			}
		}
		await progress(row, ctx);
		const remaining = await one<{ n: number }>(`SELECT count(*)::INTEGER n FROM run_items WHERE run_id = $1 AND status IN ('pending', 'submitted')`, [row.id]);
		if (!remaining?.n) break;
		await sleep(POLL_MS, ctx.signal);
	}
	if (!(await isCancelled(row, ctx))) await finishRun(row, ctx);
}

/** Per-run token use and cost, from the stored usage of every label. */
export async function runUsage(runId: string, model: string) {
	const rows = await all<Usage & { batch: boolean; model: string }>(
		`SELECT batch, coalesce(model, $2) model, sum(input_tokens)::DOUBLE input_tokens, sum(cache_write_tokens)::DOUBLE cache_write_tokens,
			sum(cache_read_tokens)::DOUBLE cache_read_tokens, sum(output_tokens)::DOUBLE output_tokens
		FROM labels WHERE run_id = $1 GROUP BY ALL`,
		[runId, model]
	);
	const total = { ...EMPTY_USAGE, cost_usd: 0 };
	for (const row of rows) {
		total.input_tokens += row.input_tokens;
		total.cache_write_tokens += row.cache_write_tokens;
		total.cache_read_tokens += row.cache_read_tokens;
		total.output_tokens += row.output_tokens;
		total.cost_usd += costUsd(row.model, row, row.batch);
	}
	return total;
}
