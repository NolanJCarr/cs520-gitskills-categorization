import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { all } from './db.ts';
import { DATA_DIR, ROOT } from './config.ts';

// RQ3 case study sample: about 10 versions of each of three common tasks, each from a different
// GitHub owner, for two people to read by hand. The protocol is in docs/rq3.md. The order is a
// seeded hash, so the same seed always gives the same sample, and the rules are fixed before reading.

/** The final purpose labels and the repository labels the sample is drawn from. */
export const RQ3_PURPOSE_RUN = 'purpose-final-20261019-183131';
export const RQ3_CONTEXT_RUN = 'context-20261018-144151';

/** Repositories a developer works in: operational projects and personal configuration. Catalogs, templates and demos are left out. */
export const RQ3_CONTEXTS = ['P1', 'U1'];

/** Skill body length in characters: long enough to say something, short enough to read in a few minutes. */
export const RQ3_LENGTH = { min: 500, max: 15_000 };

/**
 * Per task: versions both readers code on their own, reserves that replace off-task versions in order,
 * and calibration versions read together first to settle the checklist (kept out of the agreement numbers).
 */
export const RQ3_SIZE = { sample: 10, reserve: 2, calibration: 3 };
const PER_TASK = RQ3_SIZE.sample + RQ3_SIZE.reserve + RQ3_SIZE.calibration;

export type Rq3Role = 'sample' | 'reserve' | 'calibration';
const roleOf = (position: number): Rq3Role => (position <= RQ3_SIZE.sample ? 'sample' : position <= RQ3_SIZE.sample + RQ3_SIZE.reserve ? 'reserve' : 'calibration');

/** The reading form's columns after the version's own; allowed values are in docs/rq3.md. */
export const RQ3_FORM_FIELDS = ['reader', 'on_task', 'checklist', 'project_specific', 'specific_kinds', 'verdict', 'settings', 'reason'];

/** Two versions this similar count as edited copies of each other (word 5-shingles). */
export const RQ3_NEAR_COPY = { jaccard: 0.5, containment: 0.8 };

export interface Rq3Task {
	key: string;
	name: string;
	/** Purpose code (purpose-v4). */
	code: string;
	/** Extra SQL condition on the model's task verb and object. */
	where: string;
	/** What we expected before reading (docs/rq3.md). */
	expected: string;
}

/** Chosen to span how well a task should generalize: commits well, code review in between, tests poorly. */
export const RQ3_TASKS: Rq3Task[] = [
	{ key: 'commit', name: 'Write commit messages', code: 'E1', where: 'true', expected: 'Generalizes well' },
	{
		key: 'review',
		name: 'Review code changes',
		code: 'B1',
		where: `regexp_matches(task_object, '(code|pull request|merge request|diff|change)') AND NOT regexp_matches(task_object, '(plan|audit|security|accessibility)')`,
		expected: 'In between'
	},
	{ key: 'tests', name: 'Write unit and integration tests', code: 'C1', where: `task_verb IN ('write', 'generate', 'create', 'add')`, expected: 'Generalizes poorly' }
];

interface Candidate {
	sha: string;
	repo: string;
	path: string;
	owner: string;
	body_chars: number;
	content: string;
}

export interface Rq3Pick extends Omit<Candidate, 'content'> {
	task: string;
	position: number;
	role: Rq3Role;
	url: string;
}

const shingles = (text: string) => {
	const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
	const set = new Set<string>();
	for (let i = 0; i + 5 <= words.length; i++) set.add(words.slice(i, i + 5).join(' '));
	return set;
};

/** Jaccard overlap and the share of the smaller text found in the larger, on word 5-shingles. */
export function overlap(a: Set<string>, b: Set<string>) {
	if (!a.size || !b.size) return { jaccard: 0, containment: 0 };
	let shared = 0;
	for (const s of a) if (b.has(s)) shared++;
	return { jaccard: shared / (a.size + b.size - shared), containment: shared / Math.min(a.size, b.size) };
}

const githubUrl = (repo: string, path: string) => `https://github.com/${repo}/blob/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`;

async function candidates(task: Rq3Task, seed: number, limit = 200) {
	// One occurrence per skill in a non-fork working repository, then one skill per owner, in seeded order.
	return all<Candidate>(
		`WITH l AS (
			SELECT item_id,
				lower(trim(json_extract_string(label, '$.task_verb'))) task_verb,
				lower(trim(json_extract_string(label, '$.task_object'))) task_object
			FROM labels WHERE run_id = $1 AND error IS NULL AND primary_code = $2 AND confidence = 'high'
		),
		c AS (SELECT item_id FROM l WHERE ${task.where}),
		occ AS (
			SELECT o.file_sha, o.repo_full_name repo, o.path
			FROM occurrences o
			JOIN c ON c.item_id = o.file_sha
			JOIN repos r ON r.full_name = o.repo_full_name AND NOT r.is_fork
			JOIN labels x ON x.run_id = $3 AND x.item_id = o.repo_full_name AND x.primary_code IN (${RQ3_CONTEXTS.map((code) => `'${code}'`).join(', ')})
			QUALIFY row_number() OVER (PARTITION BY o.file_sha ORDER BY hash(o.repo_full_name || o.path || $4)) = 1
		)
		SELECT occ.file_sha sha, occ.repo, occ.path, split_part(occ.repo, '/', 1) "owner", s.body_chars::INTEGER body_chars, s.content
		FROM occ JOIN skills s ON s.file_sha = occ.file_sha
		WHERE s.body_chars BETWEEN $5 AND $6
		QUALIFY row_number() OVER (PARTITION BY split_part(occ.repo, '/', 1) ORDER BY hash(occ.file_sha || $4)) = 1
		ORDER BY hash(occ.file_sha || $4)
		LIMIT ${Math.floor(limit)}`,
		[RQ3_PURPOSE_RUN, task.code, RQ3_CONTEXT_RUN, `rq3-${task.key}-${seed}`, RQ3_LENGTH.min, RQ3_LENGTH.max]
	);
}

/**
 * Draws the sample, writes each skill's text to data/rq3/ (gitignored: many skills have no license)
 * and the list of picks, which is only metadata and links, to docs/rq3/sample.csv.
 */
export async function createRq3Sample(seed = 1) {
	const picks: Rq3Pick[] = [];
	const skipped: { task: string; sha: string; nearCopyOf: string }[] = [];
	const textDir = join(DATA_DIR, 'rq3');
	rmSync(textDir, { recursive: true, force: true });

	for (const task of RQ3_TASKS) {
		const accepted: { sha: string; shingles: Set<string> }[] = [];
		mkdirSync(join(textDir, task.key), { recursive: true });
		for (const candidate of await candidates(task, seed)) {
			if (accepted.length >= PER_TASK) break;
			const own = shingles(candidate.content);
			const copy = accepted.find((a) => {
				const o = overlap(own, a.shingles);
				return o.jaccard >= RQ3_NEAR_COPY.jaccard || o.containment >= RQ3_NEAR_COPY.containment;
			});
			if (copy) {
				skipped.push({ task: task.key, sha: candidate.sha, nearCopyOf: copy.sha });
				continue;
			}
			accepted.push({ sha: candidate.sha, shingles: own });
			const position = accepted.length;
			const { content, ...meta } = candidate;
			const pick: Rq3Pick = { task: task.key, position, role: roleOf(position), ...meta, url: githubUrl(candidate.repo, candidate.path) };
			picks.push(pick);
			const file = join(textDir, task.key, `${String(position).padStart(2, '0')}-${candidate.sha.slice(0, 8)}.md`);
			writeFileSync(file, `<!-- ${task.name} #${position} (${pick.role}) · ${pick.url} -->\n\n${content}`);
		}
		if (accepted.length < RQ3_SIZE.sample) throw new Error(`Only ${accepted.length} versions for ${task.key}`);
	}

	const outDir = join(ROOT, 'docs', 'rq3');
	mkdirSync(outDir, { recursive: true });
	const csv = (rows: (string | number)[][]) => rows.map((row) => row.map((cell) => (/[",\n]/.test(String(cell)) ? `"${String(cell).replaceAll('"', '""')}"` : cell)).join(',')).join('\n') + '\n';
	writeFileSync(
		join(outDir, 'sample.csv'),
		csv([['task', 'position', 'role', 'sha', 'owner', 'repo', 'path', 'body_chars', 'url'], ...picks.map((p) => [p.task, p.position, p.role, p.sha, p.owner, p.repo, p.path, p.body_chars, p.url])])
	);
	// One form row per version, calibration first (read together), then the sample, then reserves. Each reader fills a copy.
	const order: Rq3Role[] = ['calibration', 'sample', 'reserve'];
	const rows = [...picks].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || RQ3_TASKS.findIndex((t) => t.key === a.task) - RQ3_TASKS.findIndex((t) => t.key === b.task) || a.position - b.position);
	writeFileSync(join(outDir, 'form.csv'), csv([['task', 'position', 'role', 'url', ...RQ3_FORM_FIELDS], ...rows.map((p) => [p.task, p.position, p.role, p.url, ...RQ3_FORM_FIELDS.map(() => '')])]));
	return { seed, picks: picks.length, skippedNearCopies: skipped };
}

/** Versions per task the model codes in the RQ3 extension (docs/rq3.md). */
export const RQ3_SCALE_SIZE = 200;

/**
 * The RQ3 extension's sample: more versions per task with the same rules and another seed, leaving out
 * every version and owner of the human sample, so the two never overlap. Texts go to data/rq3-scale/
 * (gitignored) and the list of picks to docs/rq3/scale-sample.csv.
 */
export async function createRq3ScaleSample(seed = 2, perTask = RQ3_SCALE_SIZE) {
	const humanFile = join(ROOT, 'docs', 'rq3', 'sample.csv');
	if (!existsSync(humanFile)) throw new Error('Draw the human sample first (rq3-sample).');
	const human = readFileSync(humanFile, 'utf8').trim().split('\n').slice(1).map((line) => line.split(','));
	const takenSha = new Set(human.map((r) => r[3]));
	const takenOwner = new Set(human.map((r) => r[4]));
	const textDir = join(DATA_DIR, 'rq3-scale');
	rmSync(textDir, { recursive: true, force: true });
	const picks: Rq3Pick[] = [];
	let skipped = 0;
	for (const task of RQ3_TASKS) {
		const accepted: { sha: string; shingles: Set<string> }[] = [];
		mkdirSync(join(textDir, task.key), { recursive: true });
		for (const candidate of await candidates(task, seed, perTask * 2)) {
			if (accepted.length >= perTask) break;
			if (takenSha.has(candidate.sha) || takenOwner.has(candidate.owner)) continue;
			const own = shingles(candidate.content);
			if (accepted.some((a) => { const o = overlap(own, a.shingles); return o.jaccard >= RQ3_NEAR_COPY.jaccard || o.containment >= RQ3_NEAR_COPY.containment; })) {
				skipped++;
				continue;
			}
			accepted.push({ sha: candidate.sha, shingles: own });
			const position = accepted.length;
			const { content, ...meta } = candidate;
			const pick: Rq3Pick = { task: task.key, position, role: 'sample', ...meta, url: githubUrl(candidate.repo, candidate.path) };
			picks.push(pick);
			writeFileSync(join(textDir, task.key, `${String(position).padStart(3, '0')}-${candidate.sha.slice(0, 8)}.md`), `<!-- ${task.name} #${position} (scale) · ${pick.url} -->\n\n${content}`);
		}
		if (accepted.length < perTask) throw new Error(`Only ${accepted.length} versions for ${task.key}`);
	}
	const cell = (value: string | number) => (/[",\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value));
	const rows = [['task', 'position', 'sha', 'owner', 'repo', 'path', 'body_chars', 'url'], ...picks.map((p) => [p.task, p.position, p.sha, p.owner, p.repo, p.path, p.body_chars, p.url])];
	writeFileSync(join(ROOT, 'docs', 'rq3', 'scale-sample.csv'), rows.map((row) => row.map(cell).join(',')).join('\n') + '\n');
	return { seed, picks: picks.length, skippedNearCopies: skipped };
}
