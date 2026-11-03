<script lang="ts">
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import StatTile from '#lib/components/StatTile.svelte';
	import type { Rq1Results } from '#lib/data/index.ts';
	import { codeName, groupName } from '#lib/labels.ts';
	import { researchQuestions } from '#lib/project.ts';

	let { rq1 }: { rq1: Rq1Results } = $props();

	const answer = researchQuestions.find((rq) => rq.id === 'RQ1')?.analysis.soFar;
	let residual = $state<'with' | 'without'>('with');

	const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
	const points = (share: number) => `${share > 0 ? '+' : share < 0 ? '−' : ''}${Math.abs(share * 100).toFixed(1)}`;
	const stat = (scope: 'all-contexts' | 'projects-vs-catalogs', unit: 'files' | 'unique') => rq1.associations.find((a) => a.scope === scope && a.unit === unit);

	const pair = $derived(stat('projects-vs-catalogs', 'files'));
	const pairUnique = $derived(stat('projects-vs-catalogs', 'unique'));
	const allContexts = $derived(stat('all-contexts', 'files'));

	// Owners are distinct per group, so their share is of all owners and doesn't sum to 100%.
	const shares = $derived.by(() => {
		const shown = rq1.groups.filter((g) => residual === 'with' || g.group !== 'Z');
		const unique = shown.reduce((sum, g) => sum + g.unique, 0);
		const files = shown.reduce((sum, g) => sum + g.files, 0);
		const rank = (key: 'unique' | 'files' | 'owners', value: number) => shown.filter((g) => g[key] > value).length + 1;
		return shown.map((g) => ({
			...g,
			uniqueShare: g.unique / unique,
			fileShare: g.files / files,
			ownerShare: g.owners / rq1.totals.owners,
			uniqueRank: rank('unique', g.unique),
			fileRank: rank('files', g.files),
			ownerRank: rank('owners', g.owners)
		}));
	});

	// A group's lean is steady if every way of counting that includes it agrees with the main result.
	const main = $derived(rq1.scenarios[0]);
	const leaning = (project: number, catalog: number) => Math.sign(project - catalog);
	const steady = (group: string, project: number, catalog: number) =>
		rq1.scenarios.every((scenario) => {
			const row = scenario.rows.find((r) => r.group === group);
			return !row || leaning(row.project, row.catalog) === leaning(project, catalog);
		});
	const robustness = $derived(
		rq1.scenarios.map((scenario) => ({
			...scenario,
			same: scenario.rows.filter((row) => {
				const base = main?.rows.find((r) => r.group === row.group);
				return base && leaning(row.project, row.catalog) === leaning(base.project, base.catalog);
			}).length
		}))
	);
</script>

<section class="flex flex-col gap-5">
	<div class="flex max-w-3xl flex-col gap-1.5">
		<h2 class="text-xl font-bold tracking-[-0.02em]">RQ1: What do developers codify?</h2>
		{#if answer}<p class="text-sm leading-relaxed text-muted-foreground">{answer}</p>{/if}
	</div>

	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
		{#if pair}
			<StatTile
				label="Projects vs catalogs"
				value="V {pair.v.toFixed(2)}"
				caption="Cramér's V on files, 95% interval {pair.low?.toFixed(2)}–{pair.high?.toFixed(2)}. {pairUnique ? `${pairUnique.v.toFixed(2)} on unique contents.` : ''} 0 is no association and 1 is complete."
			/>
		{/if}
		{#if allContexts}
			<StatTile
				label="All repository types"
				value="V {allContexts.v.toFixed(2)}"
				caption="95% interval {allContexts.low?.toFixed(2)}–{allContexts.high?.toFixed(2)}. χ² {allContexts.chiSquare.toLocaleString()}, df {allContexts.df}{allContexts.pBelow001 ? ', p < 0.001' : ''}. At this size almost any gap is significant, so read V."
			/>
		{/if}
		<StatTile
			label="Unique contents vs files"
			value="ρ {rq1.ranking.groupsFiles.toFixed(2)}"
			caption="Spearman rank correlation across purpose groups, {rq1.ranking.codesFiles.toFixed(2)} across codes. Copying barely changes the order."
		/>
		<StatTile
			label="Unique contents vs owners"
			value="ρ {rq1.ranking.groupsOwners.toFixed(2)}"
			caption="Across purpose groups, {rq1.ranking.codesOwners.toFixed(2)} across codes. Counting people changes the order more than counting copies."
		/>
	</div>

	<div class="flex flex-col gap-3">
		<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
			<div class="flex max-w-2xl flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Purposes, counted three ways</h3>
				<p class="text-sm text-muted-foreground">
					Rank in each column after the #. Owners are the share of all {rq1.totals.owners.toLocaleString()} owners with at least one such skill, so they don't sum to 100%.
				</p>
			</div>
			<div class="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
				<ToggleGroup.Root type="single" variant="segmented" value={residual} onValueChange={(value) => value && (residual = value as typeof residual)}>
					<ToggleGroup.Item value="with">With residual</ToggleGroup.Item>
					<ToggleGroup.Item value="without">Without residual</ToggleGroup.Item>
				</ToggleGroup.Root>
			</div>
		</div>
		<div class="overflow-x-auto rounded-2xl border bg-card">
			<table class="sticky-first-col w-full min-w-[40rem] border-collapse text-sm">
				<thead>
					<tr class="border-b text-xs font-medium text-muted-foreground">
						<th class="px-4 py-3 text-left">Purpose</th>
						<th class="px-3 py-3 text-right">Unique contents</th>
						<th class="px-3 py-3 text-right">Files</th>
						{#if residual === 'with'}<th class="px-3 py-3 text-right">Files, 95% interval</th>{/if}
						<th class="px-4 py-3 text-right">Owners</th>
					</tr>
				</thead>
				<tbody>
					{#each shares as row (row.group)}
						<tr class="border-b last:border-b-0">
							<td class="px-4 py-2 whitespace-nowrap text-foreground"><span class="text-muted-foreground tabular-nums">{row.group}</span> {groupName(rq1.purposeTaxonomyId, row.group)}</td>
							<td class="px-3 py-2 text-right tabular-nums">{percent(row.uniqueShare)} <span class="text-xs text-muted-foreground">#{row.uniqueRank}</span></td>
							<td class="px-3 py-2 text-right tabular-nums">{percent(row.fileShare)} <span class="text-xs text-muted-foreground">#{row.fileRank}</span></td>
							{#if residual === 'with'}<td class="px-3 py-2 text-right text-muted-foreground tabular-nums">{percent(row.filesLow)}–{percent(row.filesHigh)}</td>{/if}
							<td class="px-4 py-2 text-right tabular-nums">{percent(row.ownerShare)} <span class="text-xs text-muted-foreground">#{row.ownerRank}</span></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
			Largest moves from unique contents to files:
			{#each rq1.ranking.moves.slice(0, 4) as move, i (move.code)}{i ? ', ' : ''}{codeName(rq1.purposeTaxonomyId, move.code)} (rank {move.uniqueRank} to {move.filesRank}){/each}.
		</p>
	</div>

	<div class="flex flex-col gap-3">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">Operational projects against catalogs</h3>
			<p class="text-sm text-muted-foreground">
				Share of each repository type's skill files per purpose, most project-leaning first. The difference is in percentage points. Intervals come from resampling owners {rq1.replicates.toLocaleString()} times, are not adjusted for 14 comparisons, and don't include labeling errors.
			</p>
		</div>
		<div class="overflow-x-auto rounded-2xl border bg-card">
			<table class="sticky-first-col w-full min-w-[44rem] border-collapse text-sm">
				<thead>
					<tr class="border-b text-xs font-medium text-muted-foreground">
						<th class="px-4 py-3 text-left">Purpose</th>
						<th class="px-3 py-3 text-right">Projects</th>
						<th class="px-3 py-3 text-right">Catalogs</th>
						<th class="px-3 py-3 text-right">Difference</th>
						<th class="px-3 py-3 text-right">95% interval</th>
						<th class="px-4 py-3 text-right">Same lean in every check</th>
					</tr>
				</thead>
				<tbody>
					{#each rq1.comparison as row (row.group)}
						{@const clear = row.low > 0 || row.high < 0}
						<tr class="border-b last:border-b-0">
							<td class="px-4 py-2 whitespace-nowrap text-foreground"><span class="text-muted-foreground tabular-nums">{row.group}</span> {groupName(rq1.purposeTaxonomyId, row.group)}</td>
							<td class="px-3 py-2 text-right tabular-nums">{percent(row.project)}</td>
							<td class="px-3 py-2 text-right tabular-nums">{percent(row.catalog)}</td>
							<td class={['px-3 py-2 text-right tabular-nums', clear ? 'font-medium text-foreground-emphasis' : 'text-muted-foreground']}>{points(row.project - row.catalog)}</td>
							<td class="px-3 py-2 text-right text-muted-foreground tabular-nums">{points(row.low)} to {points(row.high)}</td>
							<td class="px-4 py-2 text-right">{steady(row.group, row.project, row.catalog) ? 'Yes' : 'No'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>

	<div class="flex flex-col gap-3">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">Does the comparison hold up?</h3>
			<p class="text-sm text-muted-foreground">The same comparison counted other ways. Groups count as the same when they lean the same way as under all skill files.</p>
		</div>
		<div class="overflow-x-auto rounded-2xl border bg-card">
			<table class="sticky-first-col w-full min-w-[32rem] border-collapse text-sm">
				<thead>
					<tr class="border-b text-xs font-medium text-muted-foreground">
						<th class="px-4 py-3 text-left">Way of counting</th>
						<th class="px-3 py-3 text-right">Cramér's V</th>
						<th class="px-4 py-3 text-right">Groups leaning the same way</th>
					</tr>
				</thead>
				<tbody>
					{#each robustness as scenario (scenario.key)}
						<tr class="border-b last:border-b-0">
							<td class="px-4 py-2 text-foreground">{scenario.label}</td>
							<td class="px-3 py-2 text-right tabular-nums">{scenario.v.toFixed(2)}</td>
							<td class="px-4 py-2 text-right tabular-nums">{scenario.same} of {scenario.rows.length}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</section>
