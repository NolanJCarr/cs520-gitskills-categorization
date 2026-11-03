import { DuckDBInstance, type DuckDBConnection, type DuckDBValue } from '@duckdb/node-api';
import { DATA_DIR, DB_PATH, ensureDir } from './config.ts';

// One DuckDB file holds the dataset copy, run state, labels and reviews.
// Only one process may open it for writing, so the pipeline server owns it while running.

let instance: Promise<DuckDBInstance> | undefined;

function getInstance(): Promise<DuckDBInstance> {
	instance ??= (async () => {
		ensureDir(DATA_DIR);
		const db = await DuckDBInstance.create(DB_PATH);
		const connection = await db.connect();
		try {
			await connection.run(SCHEMA);
		} finally {
			connection.closeSync();
		}
		return db;
	})();
	return instance;
}

export async function withConnection<T>(fn: (connection: DuckDBConnection) => Promise<T>): Promise<T> {
	const connection = await (await getInstance()).connect();
	try {
		return await fn(connection);
	} finally {
		connection.closeSync();
	}
}

type Params = DuckDBValue[] | Record<string, DuckDBValue>;

export function run(sql: string, params?: Params): Promise<void> {
	return withConnection(async (connection) => {
		await connection.run(sql, params);
	});
}

/** Rows as plain JSON. Cast BIGINT results (e.g. count(*)) to INTEGER or DOUBLE in SQL to get numbers. */
export function all<T = Record<string, unknown>>(sql: string, params?: Params): Promise<T[]> {
	return withConnection(async (connection) => {
		const reader = await connection.runAndReadAll(sql, params);
		return reader.getRowObjectsJson() as T[];
	});
}

export async function one<T = Record<string, unknown>>(sql: string, params?: Params): Promise<T | undefined> {
	return (await all<T>(sql, params))[0];
}

export async function getMeta(key: string): Promise<string | undefined> {
	return (await one<{ value: string }>('SELECT value FROM meta WHERE key = $1', [key]))?.value;
}

export function setMeta(key: string, value: string): Promise<void> {
	return run('INSERT OR REPLACE INTO meta VALUES ($1, $2)', [key, value]);
}

export function now(): string {
	return new Date().toISOString();
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key VARCHAR PRIMARY KEY, value VARCHAR);

-- One row per unique SKILL.md content (the dataset's dedup_primary row of each file_sha).
CREATE TABLE IF NOT EXISTS skills (
	file_sha VARCHAR PRIMARY KEY,
	repo_full_name VARCHAR,
	path VARCHAR,
	location_class VARCHAR,
	name VARCHAR,
	description VARCHAR,
	content VARCHAR,
	content_chars INTEGER,
	body_chars INTEGER,
	frontmatter_valid BOOLEAN,
	sibling_count INTEGER,
	has_scripts BOOLEAN,
	has_references BOOLEAN,
	in_sample BOOLEAN
);

-- One row per file occurrence (every copy), without content.
CREATE TABLE IF NOT EXISTS occurrences (
	repo_full_name VARCHAR,
	path VARCHAR,
	file_sha VARCHAR,
	location_class VARCHAR,
	agent_dir VARCHAR,
	dedup_primary BOOLEAN,
	commit_count INTEGER,
	first_commit_at VARCHAR,
	last_commit_at VARCHAR,
	first_commit_author_type VARCHAR,
	first_commit_message VARCHAR,
	last_commit_message VARCHAR,
	PRIMARY KEY (repo_full_name, path)
);

CREATE TABLE IF NOT EXISTS repos (
	full_name VARCHAR PRIMARY KEY,
	owner VARCHAR,
	stars INTEGER,
	forks INTEGER,
	is_fork BOOLEAN,
	language VARCHAR,
	license VARCHAR,
	description VARCHAR,
	created_at VARCHAR,
	pushed_at VARCHAR
);

-- Extra repository signals fetched from the GitHub GraphQL API (README, topics, template flag).
CREATE TABLE IF NOT EXISTS repo_github (
	full_name VARCHAR PRIMARY KEY,
	status VARCHAR,
	readme VARCHAR,
	readme_bytes INTEGER,
	topics VARCHAR,
	is_template BOOLEAN,
	is_archived BOOLEAN,
	homepage VARCHAR,
	gh_description VARCHAR,
	fetched_at VARCHAR
);

CREATE TABLE IF NOT EXISTS runs (
	id VARCHAR PRIMARY KEY,
	task VARCHAR,
	taxonomy_id VARCHAR,
	prompt_version INTEGER,
	prompt_hash VARCHAR,
	model VARCHAR,
	effort VARCHAR,
	thinking VARCHAR,
	mode VARCHAR,
	scope VARCHAR,
	item_limit INTEGER,
	seed INTEGER,
	note VARCHAR,
	status VARCHAR,
	item_count INTEGER,
	created_at VARCHAR,
	started_at VARCHAR,
	finished_at VARCHAR,
	error VARCHAR
);

CREATE TABLE IF NOT EXISTS run_items (
	run_id VARCHAR,
	item_id VARCHAR,
	status VARCHAR,
	batch_id VARCHAR,
	PRIMARY KEY (run_id, item_id)
);

CREATE TABLE IF NOT EXISTS batches (
	id VARCHAR PRIMARY KEY,
	run_id VARCHAR,
	request_count INTEGER,
	status VARCHAR,
	succeeded INTEGER,
	errored INTEGER,
	expired INTEGER,
	canceled INTEGER,
	submitted_at VARCHAR,
	ended_at VARCHAR,
	ingested BOOLEAN
);

CREATE TABLE IF NOT EXISTS labels (
	run_id VARCHAR,
	item_id VARCHAR,
	label VARCHAR,
	primary_code VARCHAR,
	secondary_code VARCHAR,
	confidence VARCHAR,
	stop_reason VARCHAR,
	input_tokens INTEGER,
	cache_write_tokens INTEGER,
	cache_read_tokens INTEGER,
	output_tokens INTEGER,
	batch BOOLEAN,
	error VARCHAR,
	created_at VARCHAR,
	PRIMARY KEY (run_id, item_id)
);
-- Model that produced the label when it differs from the run's (fallback retries); NULL means the run's model.
ALTER TABLE labels ADD COLUMN IF NOT EXISTS model VARCHAR;

CREATE TABLE IF NOT EXISTS review_sets (
	id VARCHAR PRIMARY KEY,
	run_id VARCHAR,
	size INTEGER,
	seed INTEGER,
	created_at VARCHAR
);
-- How the items were picked; NULL means uniformly at random.
ALTER TABLE review_sets ADD COLUMN IF NOT EXISTS sampling VARCHAR;

CREATE TABLE IF NOT EXISTS review_items (
	set_id VARCHAR,
	item_id VARCHAR,
	position INTEGER,
	PRIMARY KEY (set_id, item_id)
);

CREATE TABLE IF NOT EXISTS reviews (
	set_id VARCHAR,
	item_id VARCHAR,
	reviewer VARCHAR,
	guess_group VARCHAR,
	verdict VARCHAR,
	corrected_code VARCHAR,
	note VARCHAR,
	created_at VARCHAR,
	PRIMARY KEY (set_id, item_id, reviewer)
);
-- Exact code of the blind guess, where the guess records one (see guessesExactCode in review.ts).
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS guess_code VARCHAR;
`;
