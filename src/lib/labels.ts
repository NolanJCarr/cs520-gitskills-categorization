import { getTaxonomy, leaves } from '#lib/taxonomy/index.ts';
import type { CodeCount } from '#lib/data/types.ts';
import type { Bar } from '#lib/components/BarList.svelte';

export type Metric = 'n' | 'files' | 'owners';

export const metricLabels: Record<Metric, string> = {
	n: 'Unique contents',
	files: 'Files (with copies)',
	owners: 'Distinct owners'
};

/** A short human name for a run, from what it covered. */
export function runKind(run: { task: string; scope: string }): string {
	const what = run.task === 'purpose' ? 'purpose' : 'context';
	if (run.scope.startsWith('merge:')) return 'Final purpose labels';
	if (run.scope.startsWith('rerun:')) return 'Purpose relabel';
	if (run.scope === 'all') return `Full ${what} run`;
	if (run.scope.startsWith('run:')) return 'Pilot context (pilot repositories)';
	return `Pilot ${what}`;
}

export function codeName(taxonomyId: string, code: string): string {
	return leaves(getTaxonomy(taxonomyId)).find((leaf) => leaf.code === code)?.name ?? code;
}

export function groupName(taxonomyId: string, group: string): string {
	return getTaxonomy(taxonomyId).groups.find((g) => g.code === group)?.name ?? group;
}

/** Bars per leaf code, largest first. */
export function leafBars(taxonomyId: string, codes: CodeCount[], metric: Metric): Bar[] {
	return [...codes]
		.sort((a, b) => b[metric] - a[metric])
		.map((c) => ({ key: c.code, label: codeName(taxonomyId, c.code), hint: c.code, value: c[metric] }));
}

/**
 * Bars per top-level group. Owners can't be summed across leaves (one owner can have
 * skills in several), so for that metric the group value is the largest leaf's.
 */
export function groupBars(taxonomyId: string, codes: CodeCount[], metric: Metric): Bar[] {
	const totals = new Map<string, number>();
	for (const c of codes) {
		const group = c.code.slice(0, 1);
		const value = c[metric];
		totals.set(group, metric === 'owners' ? Math.max(totals.get(group) ?? 0, value) : (totals.get(group) ?? 0) + value);
	}
	return [...totals]
		.sort((a, b) => b[1] - a[1])
		.map(([group, value]) => ({ key: group, label: groupName(taxonomyId, group), hint: group, value }));
}
