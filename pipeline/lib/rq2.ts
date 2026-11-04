import type { DuckDBConnection } from '@duckdb/node-api';
import type { Rq2Results, Rq2Row, Rq2Scenario } from '../../src/lib/data/types.ts';
import { withConnection } from './db.ts';
import { association, chiSquarePBelow001, spearman } from './stats.ts';

// The first RQ2 result: how much each purpose spreads by exact copying. A unique content counts as
// copied when byte-identical files sit under two or more owners, following the draft definitions:
// different GitHub owners, with fork repositories left out. Near copies and independent rewrites
// need the similarity thresholds that the team has yet to agree, so nothing here measures reinvention.

const CATALOG = 'P2';

const rows = async <T>(connection: DuckDBConnection, sql: string) => (await connection.runAndReadAll(sql)).getRowObjectsJson() as T[];
const round = (value: number) => Math.round(value * 10000) / 10000;

const COUNTS = `count(*) FILTER (WHERE owners >= 1)::INTEGER "unique",
	count(*) FILTER (WHERE owners >= 2)::INTEGER copied,
	count(*) FILTER (WHERE outside >= 2)::INTEGER "copiedOutsideCatalogs",
	count(*) FILTER (WHERE owners >= 2 AND outside < 2)::INTEGER "copiedWithCatalog"`;

function scenario(key: string, label: string, cells: { grp: string; total: number; copied: number }[], base: Rq2Row[]): Rq2Scenario {
	const shares = base.map((row) => {
		const cell = cells.find((c) => c.grp === row.group);
		return cell && cell.total ? cell.copied / cell.total : 0;
	});
	const total = cells.reduce((sum, c) => sum + c.total, 0);
	const copied = cells.reduce((sum, c) => sum + c.copied, 0);
	return {
		key,
		label,
		total,
		share: round(copied / total),
		rankCorrelation: round(spearman(base.map((row) => row.copied / row.unique), shares)),
		rows: base.map((row, i) => ({ group: row.group, share: round(shares[i]) }))
	};
}

export async function buildRq2(purposeRun: { id: string; taxonomy_id: string }, contextRun: { id: string; taxonomy_id: string }): Promise<Rq2Results> {
	return withConnection(async (connection) => {
		await connection.run(
			`CREATE TEMP TABLE rq2_skill AS
			WITH o AS (
				SELECT o.file_sha sha, o.repo_full_name repo, split_part(o.repo_full_name, '/', 1) owner_name, coalesce(r.is_fork, false) is_fork,
					p.primary_code code, p.confidence, c.primary_code ctx
				FROM occurrences o
				JOIN labels p ON p.run_id = $1 AND p.item_id = o.file_sha AND p.error IS NULL
				JOIN labels c ON c.run_id = $2 AND c.item_id = o.repo_full_name AND c.error IS NULL
				LEFT JOIN repos r ON r.full_name = o.repo_full_name
			)
			SELECT sha, any_value(code) code, left(any_value(code), 1) grp, any_value(confidence) confidence, count(*)::INTEGER files,
				count(DISTINCT owner_name)::INTEGER with_forks,
				count(DISTINCT owner_name) FILTER (WHERE NOT is_fork)::INTEGER owners,
				count(DISTINCT owner_name) FILTER (WHERE NOT is_fork AND ctx <> '${CATALOG}')::INTEGER outside,
				bool_or(ctx = '${CATALOG}' AND NOT is_fork) in_catalog
			FROM o GROUP BY sha`,
			[purposeRun.id, contextRun.id]
		);
		const [overall] = await rows<Rq2Results['overall']>(connection, `SELECT ${COUNTS}, count(*) FILTER (WHERE owners >= 1 AND outside = 0)::INTEGER "onlyInCatalogs" FROM rq2_skill`);
		const [dataset] = await rows<{ files: number; contents: number; forks: number; fork_files: number; repositories: number }>(connection, `
			SELECT (SELECT sum(files) FROM rq2_skill)::INTEGER files, (SELECT count(*) FROM rq2_skill)::INTEGER contents,
				(SELECT count(*) FROM repos WHERE is_fork)::INTEGER forks,
				(SELECT count(*) FROM occurrences o JOIN repos r ON r.full_name = o.repo_full_name WHERE r.is_fork)::INTEGER fork_files,
				(SELECT count(*) FROM repos)::INTEGER repositories`);
		const groups = await rows<Rq2Row & { grp: string }>(connection, `
			SELECT grp "group", ${COUNTS}, sum(files) FILTER (WHERE owners >= 2)::INTEGER "copiedFiles", sum(files) FILTER (WHERE owners >= 1)::INTEGER files,
				quantile_cont(owners, 0.5) FILTER (WHERE owners >= 2)::DOUBLE "medianOwners", max(owners)::INTEGER "maxOwners"
			FROM rq2_skill GROUP BY grp ORDER BY count(*) FILTER (WHERE owners >= 2) * 1.0 / nullif(count(*) FILTER (WHERE owners >= 1), 0) DESC, grp`);
		const codes = await rows<Omit<Rq2Row, 'group'> & { code: string }>(connection, `
			SELECT code, ${COUNTS}, sum(files) FILTER (WHERE owners >= 2)::INTEGER "copiedFiles", sum(files) FILTER (WHERE owners >= 1)::INTEGER files,
				quantile_cont(owners, 0.5) FILTER (WHERE owners >= 2)::DOUBLE "medianOwners", max(owners)::INTEGER "maxOwners"
			FROM rq2_skill GROUP BY code ORDER BY code`);
		const buckets = await rows<{ bucket: string; unique: number; files: number }>(connection, `
			SELECT CASE WHEN owners = 1 THEN '1' WHEN owners = 2 THEN '2' WHEN owners <= 5 THEN '3-5' WHEN owners <= 20 THEN '6-20' WHEN owners <= 100 THEN '21-100' ELSE 'over 100' END bucket,
				count(*)::INTEGER "unique", sum(files)::INTEGER files
			FROM rq2_skill WHERE owners >= 1 GROUP BY 1 ORDER BY min(owners)`);
		const cells = (total: string, copied: string) => rows<{ grp: string; total: number; copied: number }>(connection, `SELECT grp, count(*) FILTER (WHERE ${total})::INTEGER total, count(*) FILTER (WHERE ${copied})::INTEGER copied FROM rq2_skill GROUP BY grp`);
		const outsideCells = await cells('outside >= 1', 'outside >= 2');
		const scenarios = [
			scenario('main', 'Two or more owners, without forks', await cells('owners >= 1', 'owners >= 2'), groups),
			scenario('with-forks', 'Counting forks too', await cells('with_forks >= 1', 'with_forks >= 2'), groups),
			scenario('three-owners', 'Three or more owners', await cells('owners >= 1', 'owners >= 3'), groups),
			scenario('outside-catalogs', 'Only repositories that are not catalogs', outsideCells, groups),
			scenario('high-confidence', 'High-confidence purpose labels only', await cells(`owners >= 1 AND confidence = 'high'`, `owners >= 2 AND confidence = 'high'`), groups)
		];
		await connection.run(`DROP TABLE rq2_skill`);

		const stat = association(groups.map((g) => [g.copied, g.unique - g.copied]));
		const outside = association(outsideCells.map((cell) => [cell.copied, cell.total - cell.copied]));
		return {
			generatedAt: new Date().toISOString(),
			purposeRunId: purposeRun.id,
			purposeTaxonomyId: purposeRun.taxonomy_id,
			contextRunId: contextRun.id,
			contextTaxonomyId: contextRun.taxonomy_id,
			dataset: { contents: dataset.contents, files: dataset.files, repositories: dataset.repositories, forkRepositories: dataset.forks, forkFiles: dataset.fork_files },
			overall,
			buckets,
			groups,
			codes,
			association: { chiSquare: Math.round(stat.chiSquare), df: stat.df, n: Math.round(stat.n), v: round(stat.v), pBelow001: chiSquarePBelow001(stat), vOutsideCatalogs: round(outside.v) },
			scenarios
		};
	});
}
