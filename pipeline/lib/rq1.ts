import type { DuckDBConnection } from '@duckdb/node-api';
import type { Rq1Association, Rq1Results, Rq1Scenario } from '../../src/lib/data/types.ts';
import { withConnection } from './db.ts';
import { association, chiSquarePBelow001, percentile, poissonOne, seededRandom, spearman } from './stats.ts';

// The RQ1 analysis: what purposes skills serve and in which repository contexts. Everything here
// is an aggregate over the skill files that have both a purpose label and a repository label.

const PROJECT = 'P1';
const CATALOG = 'P2';
const REPLICATES = 2000;
const SEED = 520;

const rows = async <T>(connection: DuckDBConnection, sql: string) => (await connection.runAndReadAll(sql)).getRowObjectsJson() as T[];
const round = (value: number) => Math.round(value * 10000) / 10000;

type Cell = { ctx: string; grp: string; n: number };

/** Rows of contexts, columns of purpose groups. */
function tableOf(cells: Cell[], contexts: string[], groups: string[]): number[][] {
	const counts = new Map(cells.map((cell) => [`${cell.ctx}|${cell.grp}`, cell.n]));
	return contexts.map((context) => groups.map((group) => counts.get(`${context}|${group}`) ?? 0));
}

function scenario(key: string, label: string, cells: Cell[], groups: string[]): Rq1Scenario {
	const [project, catalog] = tableOf(cells, [PROJECT, CATALOG], groups);
	const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
	return {
		key,
		label,
		v: round(association([project, catalog]).v),
		rows: groups.map((group, i) => ({ group, project: round(project[i] / total(project)), catalog: round(catalog[i] / total(catalog)) }))
	};
}

function describe(scope: Rq1Association['scope'], unit: Rq1Association['unit'], table: number[][], interval: [number, number] | null): Rq1Association {
	const result = association(table);
	return {
		scope,
		unit,
		chiSquare: Math.round(result.chiSquare),
		df: result.df,
		n: Math.round(result.n),
		v: round(result.v),
		low: interval && round(interval[0]),
		high: interval && round(interval[1]),
		pBelow001: chiSquarePBelow001(result)
	};
}

/**
 * Resamples owners, not files: one owner's copies are not independent, and a few huge repositories
 * hold much of the data. Each replicate gives every owner a Poisson(1) weight and recomputes the statistics.
 */
function bootstrap(data: { owner: number; ctx: string; grp: string; n: number }[], contexts: string[], groups: string[]) {
	const owners = data.reduce((max, row) => Math.max(max, row.owner), -1) + 1;
	const contextIndex = new Map(contexts.map((context, i) => [context, i]));
	const groupIndex = new Map(groups.map((group, i) => [group, i]));
	const rowOwner = Int32Array.from(data, (row) => row.owner);
	const rowCell = Int32Array.from(data, (row) => contextIndex.get(row.ctx)! * groups.length + groupIndex.get(row.grp)!);
	const rowFiles = Int32Array.from(data, (row) => row.n);
	const project = contextIndex.get(PROJECT)!;
	const catalog = contextIndex.get(CATALOG)!;

	const groupShares = groups.map(() => new Float64Array(REPLICATES));
	const differences = groups.map(() => new Float64Array(REPLICATES));
	const vAll = new Float64Array(REPLICATES);
	const vPair = new Float64Array(REPLICATES);
	const random = seededRandom(SEED);
	const weights = new Uint8Array(owners);
	const cells = new Float64Array(contexts.length * groups.length);

	for (let replicate = 0; replicate < REPLICATES; replicate++) {
		for (let owner = 0; owner < owners; owner++) weights[owner] = poissonOne(random);
		cells.fill(0);
		for (let i = 0; i < rowOwner.length; i++) cells[rowCell[i]] += weights[rowOwner[i]] * rowFiles[i];

		const table = contexts.map((_, c) => Array.from(cells.subarray(c * groups.length, (c + 1) * groups.length)));
		const contextTotals = table.map((row) => row.reduce((sum, value) => sum + value, 0));
		const grandTotal = contextTotals.reduce((sum, value) => sum + value, 0);
		groups.forEach((_, g) => {
			groupShares[g][replicate] = table.reduce((sum, row) => sum + row[g], 0) / grandTotal;
			differences[g][replicate] = table[project][g] / contextTotals[project] - table[catalog][g] / contextTotals[catalog];
		});
		vAll[replicate] = association(table).v;
		vPair[replicate] = association([table[project], table[catalog]]).v;
	}
	const interval = (values: Float64Array): [number, number] => [percentile(values, 0.025), percentile(values, 0.975)];
	return { groupShares: groupShares.map(interval), differences: differences.map(interval), vAll: interval(vAll), vPair: interval(vPair) };
}

export async function buildRq1(purposeRun: { id: string; taxonomy_id: string }, contextRun: { id: string; taxonomy_id: string }): Promise<Rq1Results> {
	return withConnection(async (connection) => {
		await connection.run(
			`CREATE TEMP TABLE rq1_base AS
			SELECT split_part(o.repo_full_name, '/', 1) owner_name, o.repo_full_name repo, o.file_sha sha, p.primary_code code, left(p.primary_code, 1) grp,
				p.confidence purpose_confidence, c.primary_code ctx, c.confidence context_confidence
			FROM occurrences o
			JOIN labels p ON p.run_id = $1 AND p.item_id = o.file_sha AND p.error IS NULL
			JOIN labels c ON c.run_id = $2 AND c.item_id = o.repo_full_name AND c.error IS NULL`,
			[purposeRun.id, contextRun.id]
		);
		const [totals] = await rows<Rq1Results['totals']>(connection, `SELECT count(*)::INTEGER files, count(DISTINCT sha)::INTEGER "unique", count(DISTINCT owner_name)::INTEGER owners, count(DISTINCT repo)::INTEGER repositories FROM rq1_base`);
		const perGroup = await rows<{ grp: string; unique: number; files: number; owners: number }>(connection, `SELECT grp, count(DISTINCT sha)::INTEGER "unique", count(*)::INTEGER files, count(DISTINCT owner_name)::INTEGER owners FROM rq1_base GROUP BY 1 ORDER BY 3 DESC, 1`);
		const perCode = await rows<{ code: string; unique: number; files: number; owners: number }>(connection, `SELECT code, count(DISTINCT sha)::INTEGER "unique", count(*)::INTEGER files, count(DISTINCT owner_name)::INTEGER owners FROM rq1_base GROUP BY 1 ORDER BY 1`);
		const groups = perGroup.map((g) => g.grp);
		const contexts = (await rows<{ ctx: string }>(connection, `SELECT DISTINCT ctx FROM rq1_base ORDER BY 1`)).map((c) => c.ctx);

		const fileCells = await rows<Cell>(connection, `SELECT ctx, grp, count(*)::INTEGER n FROM rq1_base GROUP BY 1, 2`);
		const uniqueCells = await rows<Cell>(connection, `SELECT ctx, grp, count(DISTINCT sha)::INTEGER n FROM rq1_base GROUP BY 1, 2`);
		const highCells = await rows<Cell>(connection, `SELECT ctx, grp, count(*)::INTEGER n FROM rq1_base WHERE purpose_confidence = 'high' AND context_confidence = 'high' GROUP BY 1, 2`);
		// Each owner's files in a context split into one vote, so an owner with 100,000 copies weighs the same as one with ten.
		const ownerCells = await rows<Cell>(connection, `
			WITH a AS (SELECT owner_name, ctx, grp, count(*)::DOUBLE n FROM rq1_base GROUP BY 1, 2, 3),
			b AS (SELECT ctx, grp, n / sum(n) OVER (PARTITION BY owner_name, ctx) vote FROM a)
			SELECT ctx, grp, sum(vote)::DOUBLE n FROM b GROUP BY 1, 2`);
		const withoutLargestCells = await rows<Cell>(connection, `
			WITH sizes AS (SELECT repo, any_value(ctx) ctx, count(*) n FROM rq1_base GROUP BY 1),
			largest AS (SELECT repo FROM sizes QUALIFY row_number() OVER (PARTITION BY ctx ORDER BY n DESC, repo) <= 10)
			SELECT ctx, grp, count(*)::INTEGER n FROM rq1_base WHERE repo NOT IN (SELECT repo FROM largest) GROUP BY 1, 2`);
		const ownerRows = await rows<{ owner: number; ctx: string; grp: string; n: number }>(connection, `
			SELECT (dense_rank() OVER (ORDER BY owner_name) - 1)::INTEGER "owner", ctx, grp, count(*)::INTEGER n FROM rq1_base GROUP BY owner_name, ctx, grp`);
		await connection.run(`DROP TABLE rq1_base`);

		const intervals = bootstrap(ownerRows, contexts, groups);
		const pairIndex = [contexts.indexOf(PROJECT), contexts.indexOf(CATALOG)];
		const fileTable = tableOf(fileCells, contexts, groups);
		const uniqueTable = tableOf(uniqueCells, contexts, groups);
		const main = scenario('files', 'All skill files', fileCells, groups);
		const withoutResidual = groups.filter((group) => group !== 'Z');

		const uniqueRanks = perCode.map((c) => c.unique);
		const fileRanks = perCode.map((c) => c.files);
		const rankOf = (values: number[], value: number) => values.filter((other) => other > value).length + 1;

		return {
			generatedAt: new Date().toISOString(),
			purposeRunId: purposeRun.id,
			purposeTaxonomyId: purposeRun.taxonomy_id,
			contextRunId: contextRun.id,
			contextTaxonomyId: contextRun.taxonomy_id,
			totals,
			replicates: REPLICATES,
			groups: perGroup.map((g, i) => ({ group: g.grp, unique: g.unique, files: g.files, owners: g.owners, filesLow: round(intervals.groupShares[i][0]), filesHigh: round(intervals.groupShares[i][1]) })),
			ranking: {
				groupsFiles: round(spearman(perGroup.map((g) => g.unique), perGroup.map((g) => g.files))),
				groupsOwners: round(spearman(perGroup.map((g) => g.unique), perGroup.map((g) => g.owners))),
				codesFiles: round(spearman(uniqueRanks, fileRanks)),
				codesOwners: round(spearman(uniqueRanks, perCode.map((c) => c.owners))),
				moves: perCode
					.map((c) => ({ code: c.code, uniqueRank: rankOf(uniqueRanks, c.unique), filesRank: rankOf(fileRanks, c.files) }))
					.sort((a, b) => Math.abs(b.uniqueRank - b.filesRank) - Math.abs(a.uniqueRank - a.filesRank) || a.code.localeCompare(b.code))
					.slice(0, 8)
			},
			associations: [
				describe('all-contexts', 'files', fileTable, intervals.vAll),
				describe('all-contexts', 'unique', uniqueTable, null),
				describe('projects-vs-catalogs', 'files', pairIndex.map((i) => fileTable[i]), intervals.vPair),
				describe('projects-vs-catalogs', 'unique', pairIndex.map((i) => uniqueTable[i]), null)
			],
			comparison: main.rows
				.map((row) => {
					const [low, high] = intervals.differences[groups.indexOf(row.group)];
					return { ...row, low: round(low), high: round(high) };
				})
				.sort((a, b) => b.project - b.catalog - (a.project - a.catalog)),
			scenarios: [
				main,
				scenario('no-residual', 'Without the residual group', fileCells, withoutResidual),
				scenario('unique', 'Unique contents, not files', uniqueCells, groups),
				scenario('per-owner', 'Each owner counts once', ownerCells, groups),
				scenario('high-confidence', 'High-confidence labels only', highCells, groups),
				scenario('without-largest', 'Without the 10 largest repositories of each context', withoutLargestCells, groups)
			]
		};
	});
}
