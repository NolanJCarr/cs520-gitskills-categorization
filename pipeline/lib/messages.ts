import { all } from './db.ts';

// Builds the per-item user message. The system prompt (codebook) is shared and cached;
// only this part changes between requests.

const MAX_CHARS = 16000;
const HEAD_CHARS = 12000;
const TAIL_CHARS = 2000;

/** Keeps the start and end of long skills plus the headings of the omitted middle. */
export function truncateSkill(content: string): { text: string; truncated: boolean } {
	if (content.length <= MAX_CHARS) return { text: content, truncated: false };
	const middle = content.slice(HEAD_CHARS, content.length - TAIL_CHARS);
	const headings = middle
		.split('\n')
		.filter((line) => /^#{1,4}\s/.test(line))
		.slice(0, 40);
	const outline = headings.length ? `\nHeadings in the omitted part:\n${headings.join('\n')}\n` : '';
	return {
		text: `${content.slice(0, HEAD_CHARS)}\n\n[... ${middle.length} characters omitted ...]${outline}\n${content.slice(-TAIL_CHARS)}`,
		truncated: true
	};
}

interface SkillRow {
	file_sha: string;
	repo_full_name: string;
	path: string;
	location_class: string;
	content: string;
	sibling_count: number | null;
	has_scripts: boolean;
	has_references: boolean;
}

export async function purposeMessages(ids: string[]): Promise<Map<string, string>> {
	const rows = await all<SkillRow>(
		`SELECT file_sha, repo_full_name, path, location_class, content, sibling_count, has_scripts, has_references
		FROM skills WHERE file_sha IN (${ids.map(quote).join(',')})`
	);
	const messages = new Map<string, string>();
	for (const row of rows) {
		const { text, truncated } = truncateSkill(row.content ?? '');
		const bundled = row.sibling_count
			? `${row.sibling_count} other files in the skill folder (scripts: ${row.has_scripts ? 'yes' : 'no'}, reference docs: ${row.has_references ? 'yes' : 'no'})`
			: 'none';
		messages.set(
			row.file_sha,
			`<skill_file>
repository: ${row.repo_full_name}
path: ${row.path}
bundled files: ${bundled}
length: ${row.content?.length ?? 0} characters${truncated ? ' (truncated below)' : ''}
--- file content ---
${text}
</skill_file>`
		);
	}
	return wellFormed(messages);
}

interface RepoRow {
	full_name: string;
	description: string | null;
	stars: number | null;
	forks: number | null;
	language: string | null;
	license: string | null;
	created_at: string | null;
	pushed_at: string | null;
	gh_status: string | null;
	readme: string | null;
	topics: string | null;
	is_template: boolean | null;
	is_archived: boolean | null;
	homepage: string | null;
	n_files: number;
	n_unique: number;
	n_shared: number;
	agent_dirs: string | null;
}

interface RepoSkillRow {
	repo_full_name: string;
	path: string;
	name: string | null;
	description: string | null;
}

export async function contextMessages(ids: string[]): Promise<Map<string, string>> {
	const list = ids.map(quote).join(',');
	const repos = await all<RepoRow>(`
		WITH o AS (SELECT * FROM occurrences WHERE repo_full_name IN (${list})),
		spread AS (
			SELECT file_sha, count(DISTINCT split_part(repo_full_name, '/', 1))::INTEGER owners
			FROM occurrences WHERE file_sha IN (SELECT file_sha FROM o) GROUP BY file_sha
		),
		stats AS (
			SELECT o.repo_full_name, count(*)::INTEGER n_files, count(DISTINCT o.file_sha)::INTEGER n_unique,
				count(*) FILTER (WHERE spread.owners > 1)::INTEGER n_shared,
				string_agg(DISTINCT coalesce(o.agent_dir, '(none)'), ', ') agent_dirs
			FROM o JOIN spread USING (file_sha) GROUP BY o.repo_full_name
		)
		SELECT r.full_name, r.description, r.stars, r.forks, r.language, r.license, r.created_at, r.pushed_at,
			g.status gh_status, g.readme, g.topics, g.is_template, g.is_archived, g.homepage,
			s.n_files, s.n_unique, s.n_shared, s.agent_dirs
		FROM repos r JOIN stats s ON s.repo_full_name = r.full_name
		LEFT JOIN repo_github g ON g.full_name = r.full_name`);
	const skills = await all<RepoSkillRow>(`
		SELECT o.repo_full_name, o.path, s.name, s.description
		FROM occurrences o LEFT JOIN skills s USING (file_sha)
		WHERE o.repo_full_name IN (${list})
		QUALIFY row_number() OVER (PARTITION BY o.repo_full_name ORDER BY o.path) <= 25`);

	const messages = new Map<string, string>();
	for (const repo of repos) {
		const own = skills.filter((s) => s.repo_full_name === repo.full_name);
		const skillLines = own
			.map((s) => `- ${s.path}${s.name ? ` — ${s.name}` : ''}${s.description ? `: ${s.description.replace(/\s+/g, ' ').slice(0, 160)}` : ''}`)
			.join('\n');
		const github =
			repo.gh_status === 'ok'
				? `topics: ${JSON.parse(repo.topics ?? '[]').join(', ') || 'none'}
GitHub template repository: ${repo.is_template ? 'yes' : 'no'}
archived: ${repo.is_archived ? 'yes' : 'no'}
homepage: ${repo.homepage ?? 'none'}`
				: `GitHub API data: ${repo.gh_status ?? 'not fetched'}`;
		const readme = repo.readme ? repo.readme.slice(0, 3000) : '(no README available)';
		messages.set(
			repo.full_name,
			`<repository>
name: ${repo.full_name}
description: ${repo.description ?? 'none'}
stars: ${repo.stars ?? 0}, forks: ${repo.forks ?? 0}, primary language: ${repo.language ?? 'unknown'}, license: ${repo.license || 'none'}
created: ${repo.created_at ?? '?'}, last push: ${repo.pushed_at ?? '?'}
${github}
skill files: ${repo.n_files} (${repo.n_unique} distinct contents; ${repo.n_shared} files also appear in repositories of other owners)
agent folders: ${repo.agent_dirs}
skill files (first ${own.length}):
${skillLines}
--- README excerpt ---
${readme}
</repository>`
		);
	}
	return wellFormed(messages);
}

export function quote(value: string): string {
	return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Cutting text at a fixed length can split an emoji's surrogate pair, and a lone surrogate
 * makes the request body invalid JSON. Replace any lone surrogates before sending.
 */
function wellFormed(messages: Map<string, string>): Map<string, string> {
	for (const [id, text] of messages) messages.set(id, text.toWellFormed());
	return messages;
}
