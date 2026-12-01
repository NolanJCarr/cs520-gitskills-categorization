import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { kappaInterval } from '../../src/lib/data/agreement.ts';
import type { Count, Rq3Agreement, Rq3ModelResults, Rq3Results, Rq3Share, Rq3Verdict } from '../../src/lib/data/types.ts';
import { EXPORT_DIR, ROOT } from './config.ts';
import { RQ3_SIZE, RQ3_TASKS } from './rq3.ts';
import { association } from './stats.ts';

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

/** The readers' forms (form-<reader>.csv), sorted by name: directory order differs between operating systems. */
const readerForms = () => readdirSync(DIR).filter((f) => /^form-.+\.csv$/.test(f) && f !== 'form.csv').sort();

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
	const forms = readerForms();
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

	const results: Rq3Results = { generatedAt: new Date().toISOString(), readers, tasks, agreement: { verdict: agreement(verdictCells) }, model: modelResults() };
	writeFileSync(join(EXPORT_DIR, 'rq3.json'), `${JSON.stringify(results, null, '\t')}\n`);

	const k = (x: Rq3Agreement) => `${x.agree}/${x.items}, κ ${x.kappa.toFixed(2)} (${x.low.toFixed(2)}–${x.high.toFixed(2)})`;
	console.log(`Readers: ${readers.join(' and ')}. Verdict agreement, all tasks: ${k(results.agreement.verdict)}`);
	for (const t of tasks) {
		console.log(`\n${t.name} (expected: ${t.expected.toLowerCase()}), ${t.versions} versions, ${t.replaced} replaced`);
		console.log(`  verdicts: as-is ${t.verdicts['as-is']}, settings ${t.verdicts.settings}, no ${t.verdicts.no}`);
		console.log(`  agreement: verdict ${k(t.agreement.verdict)}; checklist ${k(t.agreement.checklist)}; on task ${t.agreement.onTask.agree}/${t.agreement.onTask.items}`);
		console.log(`  core: ${t.items.filter((i) => i.core).map((i) => `${i.id} ${Math.round(i.share * 100)}%`).join(', ')}`);
	}
	const scale = results.model?.scale;
	if (results.model) console.log(`\nModel ${results.model.model} (prompt ${results.model.promptHash}): validation ${results.model.validation.passed ? 'passed' : 'FAILED'}`);
	if (scale) {
		const pct = (s: Rq3Share) => `${s.n}/${s.of} = ${Math.round(s.share * 100)}% (${Math.round(s.low * 100)}–${Math.round(s.high * 100)}%)`;
		for (const t of scale.tasks) console.log(`  ${t.name}: general ${pct(t.general)}; as is ${pct(t.asIs)}; off task ${t.offTask}; core ${t.items.filter((i) => i.core).length} items`);
		console.log(`  tasks differ? χ² ${scale.test.chiSquare.toFixed(2)}, df ${scale.test.df}, p ${scale.test.p.toFixed(3)}, V ${scale.test.v.toFixed(2)}; ${scale.errors} errors`);
	}
	return results;
}

/**
 * The model's codings of one set against the human answer: for `calibration`, the calibration rows of the
 * first reader form by file name (the readers coded these together, and their forms differ on one checklist
 * item, commit #14); for `validation`, the resolved final.csv.
 */
export function compareRq3Model(set: 'calibration' | 'validation') {
	const model = new Map(read(`model-${set}.csv`).map((r) => [key(r), r]));
	const forms = readerForms();
	const gold = set === 'validation' ? read('final.csv') : read(forms[0]).filter((r) => r.role === 'calibration');
	const checklists = readChecklists();
	const pairs = gold.map((g) => [g, model.get(key(g))] as const).filter((p): p is readonly [Row, Row] => !!p[1] && !p[1].error);
	const verdict = agreement(pairs.map(([g, m]) => ({ a: verdictOf(g), b: verdictOf(m) })));
	const checklist = agreement(pairs.flatMap(([g, m]) => (checklists.get(g.task) ?? []).map(({ id }) => ({ a: String(items(g).has(id)), b: String(items(m).has(id)) }))));
	const onTask = pairs.filter(([g, m]) => yes(g) === yes(m)).length;
	const k = (x: Rq3Agreement) => `${x.agree}/${x.items}, κ ${x.kappa.toFixed(2)} (${x.low.toFixed(2)}–${x.high.toFixed(2)})`;
	console.log(`${set}: ${pairs.length} of ${gold.length} coded. Verdict ${k(verdict)}; checklist ${k(checklist)} = ${((checklist.agree / checklist.items) * 100).toFixed(1)}%; on task ${onTask}/${pairs.length}`);
	for (const [g, m] of pairs) {
		const gi = items(g);
		const mi = items(m);
		const missed = [...gi].filter((i) => !mi.has(i));
		const extra = [...mi].filter((i) => !gi.has(i));
		if (verdictOf(g) !== verdictOf(m) || missed.length || extra.length)
			console.log(`  ${key(g)}: human ${verdictOf(g)}, model ${verdictOf(m)}${missed.length ? `; model missed ${missed.join(',')}` : ''}${extra.length ? `; model added ${extra.join(',')}` : ''}`);
	}
	const general = (r: Row) => verdictOf(r) !== 'no';
	return {
		verdict,
		checklist,
		onTask,
		items: pairs.length,
		humanGeneral: pairs.filter(([g]) => general(g)).length,
		modelGeneral: pairs.filter(([, m]) => general(m)).length,
		lenient: pairs.filter(([g, m]) => !general(g) && general(m)).length,
		strict: pairs.filter(([g, m]) => general(g) && !general(m)).length
	};
}

/** 95% Wilson interval, as on the rest of the site. */
function wilson(n: number, of: number): Rq3Share {
	if (!of) return { n, of, share: 0, low: 0, high: 0 };
	const z = 1.96;
	const p = n / of;
	const scale = 1 + (z * z) / of;
	const center = (p + (z * z) / (2 * of)) / scale;
	const margin = (z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of))) / scale;
	return { n, of, share: p, low: Math.max(0, center - margin), high: Math.min(1, center + margin) };
}

/** Survival function of the chi-square distribution for 2 degrees of freedom (exact): the 3 tasks × 2 table. */
const chiSquareP = (chiSquare: number, df: number) => (df === 2 ? Math.exp(-chiSquare / 2) : Number.NaN);

/** The extension's results, once the model has coded the calibration and validation sets (and, if it passed, the scale set). */
function modelResults(): Rq3ModelResults | null {
	if (!existsSync(join(DIR, 'model-calibration.csv')) || !existsSync(join(DIR, 'model-validation.csv'))) return null;
	const calibration = compareRq3Model('calibration');
	const validation = compareRq3Model('validation');
	const passed = validation.verdict.kappa >= 0.6 && validation.checklist.agree / validation.checklist.items >= 0.9;
	const coded = read('model-validation.csv');
	// A like-for-like check: the model against each reader's own form, and the readers against each other, on the same 30.
	const modelRows = new Map(coded.map((r) => [key(r), r]));
	const keys = read('final.csv').map(key);
	const forms = readerForms().map((f) => new Map(read(f).map((r) => [key(r), r])));
	const versus = (x: Map<string, Row>, y: Map<string, Row>) => agreement(keys.map((k) => ({ a: verdictOf(x.get(k)!), b: verdictOf(y.get(k)!) })));
	const byReader = forms.map((form) => versus(modelRows, form));
	const readersOnSame = versus(forms[0], forms[1]);
	const result: Rq3ModelResults = {
		model: coded[0]?.model ?? '',
		promptHash: coded[0]?.prompt_hash ?? '',
		calibration: { verdict: calibration.verdict, checklist: calibration.checklist },
		validation: { verdict: validation.verdict, checklist: validation.checklist, passed, lenient: validation.lenient, strict: validation.strict, humanGeneral: validation.humanGeneral, modelGeneral: validation.modelGeneral, byReader, readersOnSame },
		scale: null
	};
	if (!passed || !existsSync(join(DIR, 'model-scale.csv'))) return result;

	const rows = read('model-scale.csv');
	if (rows.some((r) => !r.error && r.prompt_hash !== result.promptHash)) throw new Error('model-scale.csv was coded with a different prompt than the validation');
	const checklists = readChecklists();
	const tasks = RQ3_TASKS.map((task) => {
		const coded = rows.filter((r) => r.task === task.key && !r.error);
		const on = coded.filter(yes);
		const verdicts = Object.fromEntries(VERDICTS.map((v) => [v, on.filter((r) => verdictOf(r) === v).length])) as Record<Rq3Verdict, number>;
		const share = (id: string) => on.filter((r) => items(r).has(id)).length / (on.length || 1);
		const kinds = new Map<string, number>();
		for (const r of on) for (const k of r.specific_kinds.split(/[;,]+/).map((s) => s.trim()).filter(Boolean)) kinds.set(k, (kinds.get(k) ?? 0) + 1);
		return {
			key: task.key,
			name: task.name,
			expected: task.expected,
			coded: coded.length,
			offTask: coded.length - on.length,
			verdicts,
			general: wilson(verdicts['as-is'] + verdicts.settings, on.length),
			asIs: wilson(verdicts['as-is'], on.length),
			items: (checklists.get(task.key) ?? []).map(({ id, label }) => ({ id, label, share: share(id), core: share(id) >= 0.5 })).sort((x, y) => y.share - x.share || x.id.localeCompare(y.id, undefined, { numeric: true })),
			specificKinds: [...kinds].map(([k, n]): Count => ({ key: k, n })).sort((x, y) => y.n - x.n)
		};
	});
	const table = tasks.map((t) => [t.general.n, t.general.of - t.general.n]);
	const { chiSquare, df, v } = association(table);
	result.scale = { tasks, test: { chiSquare, df, p: chiSquareP(chiSquare, df), v }, errors: rows.filter((r) => r.error).length };
	return result;
}
