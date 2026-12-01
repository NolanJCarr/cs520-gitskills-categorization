import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { kappaInterval } from '../../src/lib/data/agreement.ts';
import type { Count, Rq3Agreement, Rq3Results, Rq3Verdict } from '../../src/lib/data/types.ts';
import { EXPORT_DIR, ROOT } from './config.ts';
import { RQ3_SIZE, RQ3_TASKS } from './rq3.ts';

// RQ3 analysis (docs/rq3.md). Reads the two readers' forms (docs/rq3/form-<reader>.csv), the resolved
// docs/rq3/final.csv and the final checklists, and writes src/lib/data/rq3.json. It needs no database.
// Agreement is computed on the forms as handed in, before discussion, over the original sample rows.

const DIR = join(ROOT, 'docs', 'rq3');
const VERDICTS: Rq3Verdict[] = ['as-is', 'settings', 'no'];

type Row = Record<string, string>;

/** RFC 4180 CSV: quoted fields may hold commas, quotes and newlines. */
export function parseCsv(text: string): Row[] {
	const rows: string[][] = [];
	let row: string[] = [];
	let field = '';
	let quoted = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (quoted) {
			if (ch === '"' && text[i + 1] === '"') (field += '"'), i++;
			else if (ch === '"') quoted = false;
			else field += ch;
		} else if (ch === '"') quoted = true;
		else if (ch === ',') row.push(field), (field = '');
		else if (ch === '\n' || ch === '\r') {
			if (ch === '\r' && text[i + 1] === '\n') i++;
			row.push(field), rows.push(row), (row = []), (field = '');
		} else field += ch;
	}
	if (field || row.length) row.push(field), rows.push(row);
	const [header, ...body] = rows.filter((r) => r.some((cell) => cell.trim()));
	return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

const read = (file: string) => parseCsv(readFileSync(join(DIR, file), 'utf8').replace(/^﻿/, ''));
const key = (r: Row) => `${r.task}#${r.position}`;
const verdictOf = (r: Row): Rq3Verdict | '' => {
	const v = r.verdict.toLowerCase().replace(/\s+/g, '-');
	return v === 'as-is' || v === 'asis' ? 'as-is' : v.startsWith('setting') ? 'settings' : v === 'no' ? 'no' : '';
};
const items = (r: Row) => new Set(r.checklist.toUpperCase().split(/[;,\s]+/).filter(Boolean));
const yes = (r: Row) => /^y/i.test(r.on_task);

/** Item ids and labels per task, from the `| Id | Item |` tables under each "(`task`)" heading. */
export function readChecklists(): Map<string, { id: string; label: string }[]> {
	const lists = new Map<string, { id: string; label: string }[]>();
	let task = '';
	for (const line of readFileSync(join(DIR, 'checklists.md'), 'utf8').split('\n')) {
		const heading = line.match(/^##\s.*\(`(\w+)`\)/);
		if (heading) task = heading[1];
		const item = line.match(/^\|\s*([A-Z]\d+)\s*\|\s*(.+?)\s*\|$/);
		if (task && item) lists.set(task, [...(lists.get(task) ?? []), { id: item[1], label: item[2] }]);
	}
	return lists;
}

const agreement = (cells: { a: string; b: string }[]): Rq3Agreement => {
	const counts = new Map<string, { a: string; b: string; n: number }>();
	for (const { a, b } of cells) {
		const k = `${a}|${b}`;
		counts.set(k, { a, b, n: (counts.get(k)?.n ?? 0) + 1 });
	}
	const { kappa, low, high } = kappaInterval([...counts.values()]);
	return { items: cells.length, agree: cells.filter((c) => c.a === c.b).length, kappa, low: Math.max(low, -1), high };
};

export function analyzeRq3() {
	const forms = readdirSync(DIR).filter((f) => /^form-.+\.csv$/.test(f) && f !== 'form.csv');
	if (forms.length !== 2) throw new Error(`Expected two reader forms in docs/rq3, found ${forms.length}: ${forms.join(', ')}`);
	if (!existsSync(join(DIR, 'final.csv'))) throw new Error('docs/rq3/final.csv is missing: resolve the disagreements first.');
	const [a, b] = forms.map((f) => new Map(read(f).map((r) => [key(r), r])));
	const readers = forms.map((f) => f.slice(5, -4)) as [string, string];
	const final = read('final.csv');
	const checklists = readChecklists();

	const verdictCells: { a: string; b: string }[] = [];
	const tasks = RQ3_TASKS.map((task) => {
		const list = checklists.get(task.key) ?? [];
		// Agreement: the original sample rows, including any later replaced.
		const original = [...Array(RQ3_SIZE.sample)].map((_, i) => `${task.key}#${i + 1}`).map((k) => [a.get(k), b.get(k)] as const);
		const missing = original.findIndex(([x, y]) => !x || !y || !verdictOf(x) || !verdictOf(y));
		if (missing >= 0) throw new Error(`${task.key} #${missing + 1} is not coded by both readers`);
		const verdict = agreement(original.map(([x, y]) => ({ a: verdictOf(x!), b: verdictOf(y!) })));
		verdictCells.push(...original.map(([x, y]) => ({ a: verdictOf(x!), b: verdictOf(y!) })));
		const checklist = agreement(original.flatMap(([x, y]) => list.map(({ id }) => ({ a: String(items(x!).has(id)), b: String(items(y!).has(id)) }))));
		const onTask = { items: original.length, agree: original.filter(([x, y]) => yes(x!) === yes(y!)).length };

		// Results: the resolved final sample.
		const rows = final.filter((r) => r.task === task.key);
		const verdicts = Object.fromEntries(VERDICTS.map((v) => [v, rows.filter((r) => verdictOf(r) === v).length])) as Record<Rq3Verdict, number>;
		const share = (id: string) => rows.filter((r) => items(r).has(id)).length / rows.length;
		const kinds = new Map<string, number>();
		for (const r of rows) for (const k of r.specific_kinds.toLowerCase().split(/[;,]+/).map((s) => s.trim()).filter(Boolean)) kinds.set(k, (kinds.get(k) ?? 0) + 1);
		return {
			key: task.key,
			name: task.name,
			expected: task.expected,
			versions: rows.length,
			replaced: rows.filter((r) => r.role === 'reserve').length,
			verdicts,
			items: list.map(({ id, label }) => ({ id, label, share: share(id), core: share(id) >= 0.5 })).sort((x, y) => y.share - x.share || x.id.localeCompare(y.id, undefined, { numeric: true })),
			settings: rows.filter((r) => verdictOf(r) === 'settings' && r.settings).map((r) => r.settings),
			specificKinds: [...kinds].map(([k, n]): Count => ({ key: k, n })).sort((x, y) => y.n - x.n),
			agreement: { verdict, checklist, onTask }
		};
	});

	const results: Rq3Results = { generatedAt: new Date().toISOString(), readers, tasks, agreement: { verdict: agreement(verdictCells) } };
	writeFileSync(join(EXPORT_DIR, 'rq3.json'), `${JSON.stringify(results, null, '\t')}\n`);

	const k = (x: Rq3Agreement) => `${x.agree}/${x.items}, κ ${x.kappa.toFixed(2)} (${x.low.toFixed(2)}–${x.high.toFixed(2)})`;
	console.log(`Readers: ${readers.join(' and ')}. Verdict agreement, all tasks: ${k(results.agreement.verdict)}`);
	for (const t of tasks) {
		console.log(`\n${t.name} (expected: ${t.expected.toLowerCase()}), ${t.versions} versions, ${t.replaced} replaced`);
		console.log(`  verdicts: as-is ${t.verdicts['as-is']}, settings ${t.verdicts.settings}, no ${t.verdicts.no}`);
		console.log(`  agreement: verdict ${k(t.agreement.verdict)}; checklist ${k(t.agreement.checklist)}; on task ${t.agreement.onTask.agree}/${t.agreement.onTask.items}`);
		console.log(`  core: ${t.items.filter((i) => i.core).map((i) => `${i.id} ${Math.round(i.share * 100)}%`).join(', ')}`);
	}
	return results;
}
