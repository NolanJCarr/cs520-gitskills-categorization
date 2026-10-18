import { execFileSync } from 'node:child_process';
import { all, now, withConnection } from './db.ts';
import { sleep, type JobContext } from './jobs.ts';

// Fetches repository signals the dataset lacks (README excerpt, topics, template/archived flags)
// through the GitHub GraphQL API, 50 repositories per query (1 rate-limit point each).
// Authenticates with the token of the local `gh` login, so no extra secret is needed.

const PER_QUERY = 50;
const CONCURRENCY = 2;
const README_CHARS = 8000;
const README_NAMES = ['README.md', 'readme.md', 'Readme.md', 'README.MD', 'README.rst', 'README', 'README.txt', 'README.markdown'];

interface Blob {
	byteSize: number;
	text: string | null;
}

interface RepoNode {
	nameWithOwner: string;
	description: string | null;
	isArchived: boolean;
	isTemplate: boolean;
	homepageUrl: string | null;
	repositoryTopics: { nodes: { topic: { name: string } }[] };
	[readme: `f${number}`]: Blob | null;
}

interface GraphQLResponse {
	data?: Record<string, RepoNode | null> & { rateLimit?: { remaining: number; resetAt: string } };
	errors?: { type?: string; message: string; path?: string[] }[];
}

function ghToken(): string {
	try {
		return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
	} catch {
		throw new Error('GitHub CLI is not logged in. Run `gh auth login` first.');
	}
}

function buildQuery(repos: string[]): string {
	const blobs = README_NAMES.map((name, i) => `f${i}: object(expression: "HEAD:${name}") { ... on Blob { byteSize text } }`).join(' ');
	const parts = repos.map((full, i) => {
		const [owner, name] = full.split('/');
		return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { nameWithOwner description isArchived isTemplate homepageUrl repositoryTopics(first: 20) { nodes { topic { name } } } ${blobs} }`;
	});
	return `query { rateLimit { remaining resetAt } ${parts.join(' ')} }`;
}

async function queryRepos(repos: string[], token: string, signal: AbortSignal): Promise<GraphQLResponse> {
	const response = await fetch('https://api.github.com/graphql', {
		method: 'POST',
		headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ query: buildQuery(repos) }),
		signal
	});
	if (!response.ok) throw Object.assign(new Error(`GitHub GraphQL ${response.status}`), { status: response.status });
	try {
		return JSON.parse(await response.text()) as GraphQLResponse;
	} catch {
		// Very large responses are sometimes cut off; treat like a server error so the chunk is split.
		throw Object.assign(new Error('GitHub GraphQL returned a truncated response'), { status: 599 });
	}
}

interface Row {
	full_name: string;
	status: string;
	readme: string | null;
	readme_bytes: number | null;
	topics: string;
	is_template: boolean | null;
	is_archived: boolean | null;
	homepage: string | null;
	gh_description: string | null;
}

/** Large READMEs can make GitHub time out (502); split the chunk and retry. */
async function fetchChunk(repos: string[], token: string, ctx: JobContext): Promise<{ rows: Row[]; remaining?: number; resetAt?: string }> {
	let result: GraphQLResponse;
	try {
		result = await queryRepos(repos, token, ctx.signal);
	} catch (error) {
		const status = (error as { status?: number }).status;
		if (status && status >= 500 && repos.length > 1) {
			const half = Math.ceil(repos.length / 2);
			const [a, b] = [await fetchChunk(repos.slice(0, half), token, ctx), await fetchChunk(repos.slice(half), token, ctx)];
			return { rows: [...a.rows, ...b.rows], remaining: b.remaining, resetAt: b.resetAt };
		}
		if (status && status >= 500) return { rows: [errorRow(repos[0], `http_${status}`)] };
		throw error;
	}
	const data = result.data ?? {};
	const rows = repos.map((full, i) => {
		const node = data[`r${i}`] as RepoNode | null | undefined;
		if (!node) return errorRow(full, 'not_found');
		const readme = README_NAMES.map((_, j) => node[`f${j}`]).find((blob) => blob?.text != null) ?? null;
		return {
			full_name: full,
			status: 'ok',
			readme: readme?.text?.slice(0, README_CHARS) ?? null,
			readme_bytes: readme?.byteSize ?? null,
			topics: JSON.stringify(node.repositoryTopics.nodes.map((n) => n.topic.name)),
			is_template: node.isTemplate,
			is_archived: node.isArchived,
			homepage: node.homepageUrl || null,
			gh_description: node.description
		};
	});
	return { rows, remaining: data.rateLimit?.remaining, resetAt: data.rateLimit?.resetAt };
}

function errorRow(full_name: string, status: string): Row {
	return { full_name, status, readme: null, readme_bytes: null, topics: '[]', is_template: null, is_archived: null, homepage: null, gh_description: null };
}

async function save(rows: Row[]) {
	await withConnection(async (db) => {
		const fetchedAt = now();
		for (const row of rows) {
			await db.run('INSERT OR REPLACE INTO repo_github VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [
				row.full_name, row.status, row.readme, row.readme_bytes, row.topics, row.is_template, row.is_archived,
				row.homepage, row.gh_description, fetchedAt
			]);
		}
	});
}

/** Fetches every repository in scope that has no successful fetch yet. Resumable. */
export async function fetchGithub(scope: 'sample' | 'all', ctx: JobContext): Promise<void> {
	const where = scope === 'sample' ? 'WHERE r.full_name IN (SELECT o.repo_full_name FROM occurrences o JOIN skills s USING (file_sha) WHERE s.in_sample)' : '';
	const todo = (
		await all<{ full_name: string }>(`
			SELECT r.full_name FROM repos r ${where}
			${where ? 'AND' : 'WHERE'} r.full_name NOT IN (SELECT full_name FROM repo_github WHERE status IN ('ok', 'not_found'))
			ORDER BY r.full_name`)
	).map((row) => row.full_name);

	ctx.log(`${todo.length} repositories to fetch (${scope})`);
	const token = ghToken();
	const chunks: string[][] = [];
	for (let i = 0; i < todo.length; i += PER_QUERY) chunks.push(todo.slice(i, i + PER_QUERY));

	let done = 0;
	let next = 0;
	let pauseUntil = 0;
	const worker = async () => {
		while (next < chunks.length && !ctx.signal.aborted) {
			const chunk = chunks[next++];
			if (Date.now() < pauseUntil) await sleep(pauseUntil - Date.now(), ctx.signal);
			let result: Awaited<ReturnType<typeof fetchChunk>>;
			try {
				result = await fetchChunk(chunk, token, ctx);
			} catch (error) {
				if (ctx.signal.aborted) return;
				// Leave the chunk unsaved; the next fetch picks it up again.
				ctx.log(`Skipped ${chunk.length} repositories: ${error instanceof Error ? error.message : String(error)}`);
				await sleep(5000, ctx.signal);
				continue;
			}
			const { rows, remaining, resetAt } = result;
			await save(rows);
			done += chunk.length;
			ctx.progress(done, todo.length, 'repos');
			if (remaining !== undefined && remaining < 50 && resetAt) {
				pauseUntil = new Date(resetAt).getTime() + 5000;
				ctx.log(`Rate limit low (${remaining} left), pausing until ${resetAt}`);
			}
		}
	};
	await Promise.all(Array.from({ length: CONCURRENCY }, worker));
	ctx.log(`Fetched ${done} repositories`);
}
