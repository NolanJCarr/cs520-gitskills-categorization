import Anthropic from '@anthropic-ai/sdk';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, ROOT } from './config.ts';
import { RQ3_SIZE, RQ3_TASKS, type Rq3Task } from './rq3.ts';
import { parseCsv, readChecklists } from './rq3-analysis.ts';

// RQ3 extension (docs/rq3.md, "Extension: coding more versions with the model"): Claude codes skill
// versions with the readers' checklists, coding rules and verdict definitions, quoted from the docs.
// No refusal fallback is set on purpose: a fallback model would be a different coder, so a refusal is
// recorded as an error instead.

export const RQ3_MODEL = 'claude-opus-5-5';
const EFFORT = 'high' as const;
const CONCURRENCY = 8;
const DOCS = join(ROOT, 'docs', 'rq3');
const KINDS = ['names', 'paths', 'stack', 'team-rules', 'commands', 'domain'];

export type Rq3ModelSet = 'calibration' | 'validation' | 'scale';

/** The text between two markers of a docs file, so the prompt quotes the readers' rules exactly. */
function between(file: string, start: string, end: string) {
	const text = readFileSync(file, 'utf8');
	const a = text.indexOf(start);
	const b = text.indexOf(end, a + start.length);
	if (a < 0 || b < 0) throw new Error(`Can't find "${start}" in ${file}`);
	return text.slice(a, b).trim();
}

export function systemPrompt(task: Rq3Task) {
	const checklist = readChecklists().get(task.key) ?? [];
	const rules = between(join(DOCS, 'checklists.md'), 'Mark an item when', '\n## ');
	const fields = between(join(ROOT, 'docs', 'rq3.md'), '| `on_task`', '\n**Verdicts:**');
	const verdicts = between(join(ROOT, 'docs', 'rq3.md'), '**Verdicts:**', '\n## Analysis');
	return [
		'You are coding agent skills (SKILL.md instruction files for coding agents) for a software engineering research study, the way a trained human reader does.',
		`Every skill you receive was sampled as a version of one task: "${task.name}". For each skill, fill in the reading form. Question: could one general skill for this task replace this version?`,
		'## Coding rules\n\n' + rules,
		`## Checklist for "${task.name}"\n\nMark every item the skill contains, by id.\n\n` + checklist.map((i) => `- ${i.id}: ${i.label}`).join('\n'),
		'## Form fields\n\n' + fields.replace(/^\| `reader`.*\n/m, ''),
		verdicts,
		'Keep `project_specific`, `settings` and `reason` short, in your own words, and never copy long passages of the skill. Leave `settings` empty unless the verdict is `settings`, and `project_specific` empty when nothing is project-specific.'
	].join('\n\n');
}

function schema(task: Rq3Task) {
	const ids = (readChecklists().get(task.key) ?? []).map((i) => i.id);
	return {
		type: 'object',
		additionalProperties: false,
		required: ['on_task', 'checklist', 'project_specific', 'specific_kinds', 'verdict', 'settings', 'reason'],
		properties: {
			on_task: { type: 'string', enum: ['yes', 'no'] },
			checklist: { type: 'array', items: { type: 'string', enum: ids } },
			project_specific: { type: 'string' },
			specific_kinds: { type: 'array', items: { type: 'string', enum: KINDS } },
			verdict: { type: 'string', enum: ['as-is', 'settings', 'no'] },
			settings: { type: 'string' },
			reason: { type: 'string' }
		}
	};
}

/** A hash of every task's prompt and schema, recorded with each coding so a changed prompt shows. */
export function promptHash() {
	const hash = createHash('sha256');
	for (const task of RQ3_TASKS) hash.update(systemPrompt(task)).update(JSON.stringify(schema(task)));
	return hash.digest('hex').slice(0, 12);
}

interface Item {
	task: string;
	position: number;
	sha: string;
	file: string;
}

/** The snapshot files for one set, in a stable order. */
export function itemsFor(set: Rq3ModelSet): Item[] {
	const dir = join(DATA_DIR, set === 'scale' ? 'rq3-scale' : 'rq3');
	const files = (task: string) => (existsSync(join(dir, task)) ? readdirSync(join(dir, task)).filter((f) => f.endsWith('.md')).sort() : []);
	const parse = (task: string, f: string): Item => ({ task, position: Number(f.split('-')[0]), sha: f.slice(f.indexOf('-') + 1, -3), file: join(dir, task, f) });
	if (set === 'scale') return RQ3_TASKS.flatMap((t) => files(t.key).map((f) => parse(t.key, f)));
	if (set === 'calibration') return RQ3_TASKS.flatMap((t) => files(t.key).map((f) => parse(t.key, f)).filter((i) => i.position > RQ3_SIZE.sample + RQ3_SIZE.reserve));
	// Validation: exactly the rows in final.csv, so reserves stand in where the readers replaced a version.
	const keep = new Set(parseCsv(readFileSync(join(DOCS, 'final.csv'), 'utf8')).map((r) => `${r.task}#${r.position}`));
	return RQ3_TASKS.flatMap((t) => files(t.key).map((f) => parse(t.key, f)).filter((i) => keep.has(`${i.task}#${i.position}`)));
}

const snapshot = (file: string) => readFileSync(file, 'utf8').replace(/^<!--.*?-->\s*/s, '');

let client: Anthropic | undefined;
const anthropic = () => (client ??= new Anthropic({ maxRetries: 4 }));

async function codeOne(task: Rq3Task, item: Item) {
	const response = await anthropic().messages.create({
		model: RQ3_MODEL,
		max_tokens: 16000,
		system: [{ type: 'text', text: systemPrompt(task), cache_control: { type: 'ephemeral' } }],
		messages: [{ role: 'user', content: `<skill>\n${snapshot(item.file)}\n</skill>` }],
		thinking: { type: 'adaptive' },
		output_config: { effort: EFFORT, format: { type: 'json_schema', schema: schema(task) } }
	});
	const usage = response.usage;
	const base = { model: response.model, input_tokens: usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0), output_tokens: usage.output_tokens };
	if (response.stop_reason !== 'end_turn') return { ...base, error: `stop_reason ${response.stop_reason}` };
	const text = response.content.find((b) => b.type === 'text');
	if (!text || text.type !== 'text') return { ...base, error: 'no text block' };
	return { ...base, error: '', coding: JSON.parse(text.text) as Record<string, string | string[]> };
}

const csv = (rows: (string | number)[][]) =>
	rows.map((row) => row.map((cell) => (/[",\n]/.test(String(cell)) ? `"${String(cell).replaceAll('"', '""')}"` : cell)).join(',')).join('\n') + '\n';

/**
 * Codes one set and writes docs/rq3/model-<set>.csv: the same fields as a reader's form, plus the model and tokens.
 * With a limit it is a trial run, written to model-<set>-first<N>.csv, which the analysis never reads.
 */
export async function codeRq3(set: Rq3ModelSet, limit?: number) {
	const items = itemsFor(set).slice(0, limit);
	if (!items.length) throw new Error(`No snapshots for ${set}; run rq3-sample first.`);
	const hash = promptHash();
	const rows: (string | number)[][] = new Array(items.length);
	let next = 0;
	let done = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			const item = items[index];
			const task = RQ3_TASKS.find((t) => t.key === item.task)!;
			let result: Awaited<ReturnType<typeof codeOne>>;
			try {
				result = await codeOne(task, item);
			} catch (error) {
				result = { model: RQ3_MODEL, input_tokens: 0, output_tokens: 0, error: error instanceof Anthropic.APIError ? `API ${error.status}: ${error.message}` : String(error) };
			}
			const c = 'coding' in result ? result.coding : undefined;
			const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(';') : (v ?? ''));
			rows[index] = [item.task, item.position, item.sha, list(c?.on_task), list(c?.checklist), list(c?.project_specific), list(c?.specific_kinds), list(c?.verdict), list(c?.settings), list(c?.reason), result.model, hash, result.input_tokens, result.output_tokens, result.error];
			if (++done % 20 === 0 || done === items.length) console.log(`${set}: ${done}/${items.length}`);
		}
	};
	await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
	// A limited run is a trial: it gets its own file, so it never replaces a full set's (paid) codings.
	const file = limit ? `model-${set}-first${items.length}.csv` : `model-${set}.csv`;
	writeFileSync(
		join(DOCS, file),
		csv([['task', 'position', 'sha', 'on_task', 'checklist', 'project_specific', 'specific_kinds', 'verdict', 'settings', 'reason', 'model', 'prompt_hash', 'input_tokens', 'output_tokens', 'error'], ...rows])
	);
	const input = rows.reduce((s, r) => s + Number(r[12]), 0);
	const output = rows.reduce((s, r) => s + Number(r[13]), 0);
	const errors = rows.filter((r) => r[14]).length;
	console.log(`Wrote docs/rq3/${file}: ${rows.length} codings, ${errors} errors, prompt ${hash}, ~$${((input * 4 + output * 20) / 1e6).toFixed(2)} at list price`);
	return { set, codings: rows.length, errors, promptHash: hash };
}
