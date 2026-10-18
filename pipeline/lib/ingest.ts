import { createWriteStream, existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { unzipSync } from 'fflate';
import { DATASET, RAW_DIR, ensureDir } from './config.ts';
import { getMeta, now, setMeta, withConnection } from './db.ts';
import type { JobContext } from './jobs.ts';

// Loads GitSkills into the local DuckDB file in three steps, each one adding to the last:
//  1. sample   the authors' uniform sample of 13,000 unique contents with text (87 MB zip of SQLite)
//  2. metadata every file, skill and repository of the full dataset, without skill text
//              (DuckDB reads only the needed parquet columns from Hugging Face, ~0.6 GB)
//  3. full     skill text for all 1.88M unique contents (~6.5 GB parquet download)
// The sample flag survives steps 2 and 3, so pilot runs stay comparable.

export type DatasetStage = 'none' | 'sample' | 'metadata' | 'full';

export async function datasetStage(): Promise<DatasetStage> {
	return ((await getMeta('dataset_stage')) as DatasetStage | undefined) ?? 'none';
}

async function download(url: string, target: string, ctx: JobContext, expectedSize?: number): Promise<void> {
	if (existsSync(target) && (!expectedSize || statSync(target).size === expectedSize)) {
		ctx.log(`Already downloaded ${target}`);
		return;
	}
	const response = await fetch(url, { signal: ctx.signal });
	if (!response.ok || !response.body) throw new Error(`Download failed (${response.status}) ${url}`);
	const total = expectedSize ?? Number(response.headers.get('content-length') ?? 0);
	let done = 0;
	const counter = new Transform({
		transform(chunk: Buffer, _encoding, callback) {
			done += chunk.length;
			ctx.progress(Math.round(done / 1e6), Math.round(total / 1e6), 'MB');
			callback(null, chunk);
		}
	});
	const part = `${target}.part`;
	await pipeline(Readable.fromWeb(response.body as NodeReadableStream), counter, createWriteStream(part), { signal: ctx.signal });
	renameSync(part, target);
}

const AGENT_DIR = `nullif(regexp_extract(a.path, '(^|/)(\\.[A-Za-z0-9_-]+)/', 2), '')`;

/**
 * Replaces the dataset tables from relations with the GitSkills columns.
 * `content` says where skill text comes from: the source, or text already loaded earlier.
 */
async function replaceTables(artifacts: string, repos: string, content: 'source' | 'keep', ctx: JobContext, setup: string[] = []) {
	await withConnection(async (db) => {
		for (const sql of setup) await db.run(sql);
		ctx.log('Copying existing text and sample flags');
		await db.run(`CREATE OR REPLACE TEMP TABLE old_skills AS SELECT file_sha, content, in_sample FROM skills WHERE content IS NOT NULL OR in_sample`);
		await db.run('BEGIN TRANSACTION');
		try {
			ctx.log('Loading unique skill contents');
			await db.run('DELETE FROM skills');
			const text = content === 'source' ? 'a.content' : 'o.content';
			await db.run(`
				INSERT INTO skills
				SELECT a.file_sha, a.repo_full_name, a.path, a.location_class, a.name, a.description, ${text},
					length(${text})::INTEGER, a.body_chars::INTEGER, coalesce(a.frontmatter_valid, 0) = 1,
					a.sibling_count::INTEGER, coalesce(a.has_scripts, 0) = 1, coalesce(a.has_references, 0) = 1,
					coalesce(o.in_sample, false)
				FROM ${artifacts} a LEFT JOIN old_skills o USING (file_sha)
				WHERE a.dedup_primary = 1`);

			ctx.log('Loading file occurrences');
			await db.run('DELETE FROM occurrences');
			await db.run(`
				INSERT INTO occurrences
				SELECT a.repo_full_name, a.path, a.file_sha, a.location_class, ${AGENT_DIR}, a.dedup_primary = 1,
					a.commit_count::INTEGER, a.first_commit_at, a.last_commit_at, a.first_commit_author_type,
					a.first_commit_message, a.last_commit_message
				FROM ${artifacts} a`);

			ctx.log('Loading repositories');
			await db.run('DELETE FROM repos');
			await db.run(`
				INSERT INTO repos
				SELECT full_name, owner, stars::INTEGER, forks::INTEGER, coalesce(is_fork, 0) = 1, language,
					license, description, created_at, pushed_at
				FROM ${repos}`);
			await db.run('COMMIT');
		} catch (error) {
			await db.run('ROLLBACK');
			throw error;
		}
	});
}

export async function ingestSample(ctx: JobContext): Promise<void> {
	const dir = ensureDir(join(RAW_DIR, 'sample'));
	const zip = join(dir, 'agent_skills_sample.zip');
	const dbFile = join(dir, 'agent_skills_sample.db');

	ctx.log(`Downloading ${DATASET.sampleZipUrl}`);
	await download(DATASET.sampleZipUrl, zip, ctx);
	if (!existsSync(dbFile)) {
		ctx.log('Unzipping');
		const files = unzipSync(readFileSync(zip), { filter: (file) => file.name.endsWith('.db') });
		const [name, bytes] = Object.entries(files)[0] ?? [];
		if (!name || !bytes) throw new Error('No .db file in the sample zip');
		writeFileSync(dbFile, bytes);
	}

	const setup = ['INSTALL sqlite', 'LOAD sqlite', `ATTACH IF NOT EXISTS '${dbFile.replaceAll('\\', '/')}' AS sample_src (TYPE sqlite, READ_ONLY)`];
	const stage = await datasetStage();
	if (stage === 'none' || stage === 'sample') {
		await replaceTables('sample_src.artifacts', 'sample_src.repos', 'source', ctx, setup);
		await withConnection((db) => db.run('UPDATE skills SET in_sample = true').then(() => undefined));
		await setMeta('dataset_stage', 'sample');
	} else {
		// Metadata is already loaded: only mark the sample and add its text.
		await withConnection(async (db) => {
			for (const sql of setup) await db.run(sql);
			await db.run(`
				UPDATE skills SET in_sample = true, content = coalesce(skills.content, s.content), content_chars = length(coalesce(skills.content, s.content))::INTEGER
				FROM sample_src.artifacts s WHERE s.dedup_primary = 1 AND s.file_sha = skills.file_sha`);
		});
	}
	await setMeta('sample_loaded_at', now());
	ctx.log('Sample loaded');
}

async function hfRevision(signal: AbortSignal): Promise<string> {
	const info = (await (await fetch(`https://huggingface.co/api/datasets/${DATASET.hfRepo}`, { signal })).json()) as { sha: string };
	return info.sha;
}

export async function ingestMetadata(ctx: JobContext): Promise<void> {
	if ((await datasetStage()) === 'none') throw new Error('Load the sample first, so pilot runs keep their sample flag.');
	const revision = await hfRevision(ctx.signal);
	ctx.log(`Hugging Face revision ${revision}; reading metadata columns remotely`);
	const base = `hf://datasets/${DATASET.hfRepo}@${revision}/data`;
	// Selecting columns explicitly makes DuckDB skip the 5.9 GB content column.
	const columns = `repo_full_name, path, location_class, file_sha, dedup_primary, name, description, body_chars,
		frontmatter_valid, sibling_count, has_scripts, has_references, commit_count, first_commit_at, last_commit_at,
		first_commit_author_type, first_commit_message, last_commit_message`;
	await replaceTables(
		`(SELECT ${columns} FROM read_parquet('${base}/artifacts/*.parquet'))`,
		`read_parquet('${base}/repos/*.parquet')`,
		'keep',
		ctx,
		['INSTALL httpfs', 'LOAD httpfs']
	);
	await setMeta('dataset_stage', 'metadata');
	await setMeta('dataset_revision', `${DATASET.hfRepo}@${revision}`);
	await setMeta('metadata_loaded_at', now());
	ctx.log('Metadata loaded');
}

interface HfTreeEntry {
	type: string;
	path: string;
	size: number;
}

export async function ingestFull(ctx: JobContext): Promise<void> {
	if ((await datasetStage()) === 'none') throw new Error('Load the sample first, so pilot runs keep their sample flag.');
	const revision = await hfRevision(ctx.signal);
	ctx.log(`Hugging Face revision ${revision}`);
	const dir = ensureDir(join(RAW_DIR, 'hf', revision));
	const api = `https://huggingface.co/api/datasets/${DATASET.hfRepo}`;

	const files: HfTreeEntry[] = [];
	for (const table of ['artifacts', 'repos']) {
		const tree = (await (await fetch(`${api}/tree/${revision}/data/${table}`, { signal: ctx.signal })).json()) as HfTreeEntry[];
		files.push(...tree.filter((entry) => entry.type === 'file' && entry.path.endsWith('.parquet')));
	}
	ctx.log(`${files.length} parquet files, ${(files.reduce((sum, f) => sum + f.size, 0) / 1e9).toFixed(2)} GB`);
	for (const [index, file] of files.entries()) {
		if (ctx.signal.aborted) return;
		const target = join(ensureDir(join(dir, file.path, '..')), file.path.split('/').pop()!);
		ctx.log(`(${index + 1}/${files.length}) ${file.path}`);
		await download(`https://huggingface.co/datasets/${DATASET.hfRepo}/resolve/${revision}/${file.path}`, target, ctx, file.size);
	}

	const base = dir.replaceAll('\\', '/');
	await replaceTables(`read_parquet('${base}/data/artifacts/*.parquet')`, `read_parquet('${base}/data/repos/*.parquet')`, 'source', ctx);
	await setMeta('dataset_stage', 'full');
	await setMeta('dataset_revision', `${DATASET.hfRepo}@${revision}`);
	await setMeta('full_loaded_at', now());
	ctx.log('Full dataset loaded');
}
