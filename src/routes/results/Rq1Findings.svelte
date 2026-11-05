<script lang="ts">
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import Dumbbell from '#lib/components/Dumbbell.svelte';
	import ScaleChart from '#lib/components/ScaleChart.svelte';
	import { headlineContext, loadResults, type Rq1Results } from '#lib/data/index.ts';
	import { codeName, groupName } from '#lib/labels.ts';
	import { researchQuestions } from '#lib/project.ts';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { cramerBands } from './bands.ts';

	let { rq1 }: { rq1: Rq1Results } = $props();

	const answer = researchQuestions.find((rq) => rq.id === 'RQ1')?.answer;
	const context = headlineContext ? await loadResults(headlineContext.id) : null;

	type Unit = 'unique' | 'files' | 'owners';
	let unit = $state<Unit>('unique');
	let residual = $state<'with' | 'without'>('with');

	const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
	const points = (share: number) => `${share > 0 ? '+' : share < 0 ? '−' : ''}${Math.abs(share * 100).toFixed(1)}`;
	const stat = (scope: 'all-contexts' | 'projects-vs-catalogs', u: 'files' | 'unique') => rq1.associations.find((a) => a.scope === scope && a.unit === u);
	const pair = $derived(stat('projects-vs-catalogs', 'files'));
	const pairUnique = $derived(stat('projects-vs-catalogs', 'unique'));

	const unitNotes: Record<Unit, string> = $derived({
		unique: 'Each unique skill counted once.',
		files: `Every copy counted. The order barely changes: rank correlation ${rq1.ranking.groupsFiles.toFixed(2)}, where 1 means the same order.`,
		owners: `Share of the ${rq1.totals.owners.toLocaleString()} GitHub owners with at least one such skill, so the bars add up to more than 100%. The order changes more here (rank correlation ${rq1.ranking.groupsOwners.toFixed(2)}).`
	});
	const purposeBars = $derived.by(() => {
		const totals = { unique: rq1.totals.unique, files: rq1.totals.files, owners: rq1.totals.owners };
		return [...rq1.groups]
			.sort((a, b) => b[unit] - a[unit])
			.map((g) => ({ key: g.group, label: groupName(rq1.purposeTaxonomyId, g.group), value: g[unit] / totals[unit] }));
	});

	// Each kind of repository: its share of repositories against its share of skill files.
	const kinds = $derived.by(() => {
		if (context?.task !== 'context') return [];
		const repos = context.codes.reduce((sum, c) => sum + c.n, 0);
		const files = context.codes.reduce((sum, c) => sum + c.files, 0);
		return context.codes.map((c) => ({ code: c.code, name: codeName(context.taxonomyId, c.code), repos: c.n / repos, files: c.files / files })).sort((a, b) => b.files - a.files);
	});

	// A group's lean is steady if every way of counting that includes it agrees with the main result.
	const main = $derived(rq1.scenarios[0]);
	const leaning = (project: number, catalog: number) => Math.sign(project - catalog);
	const steady = (group: string, project: number, catalog: number) =>
		rq1.scenarios.every((scenario) => {
			const row = scenario.rows.find((r) => r.group === group);
			return !row || leaning(row.project, row.catalog) === leaning(project, catalog);
		});
	const dumbbell = $derived(rq1.comparison.map((row) => ({ key: row.group, label: groupName(rq1.purposeTaxonomyId, row.group), a: row.project, b: row.catalog, strong: steady(row.group, row.project, row.catalog) })));
	const robustness = $derived(
		rq1.scenarios.map((scenario) => ({
			...scenario,
			same: scenario.rows.filter((row) => {
				const base = main?.rows.find((r) => r.group === row.group);
				return base && leaning(row.project, row.catalog) === leaning(base.project, base.catalog);
			}).length
		}))
	);

	// Owners are distinct per group, so their share is of all owners and doesn't sum to 100%.
	const shares = $derived.by(() => {
		const shown = rq1.groups.filter((g) => residual === 'with' || g.group !== 'Z');
		const uniqueTotal = shown.reduce((sum, g) => sum + g.unique, 0);
		const filesTotal = shown.reduce((sum, g) => sum + g.files, 0);
		const rank = (key: Unit, value: number) => shown.filter((g) => g[key] > value).length + 1;
		return shown.map((g) => ({
			...g,
			uniqueShare: g.unique / uniqueTotal,
			fileShare: g.files / filesTotal,
			ownerShare: g.owners / rq1.totals.owners,
			uniqueRank: rank('unique', g.unique),
			fileRank: rank('files', g.files),
			ownerRank: rank('owners', g.owners)
		}));
	});
</script>

<section class="flex flex-col gap-10">
	<div class="flex max-w-3xl flex-col gap-1.5">
		<h2 class="text-2xl font-bold tracking-[-0.025em]">RQ1: What are skills for, and where do they live?</h2>
		{#if answer}<p class="text-[15px] leading-relaxed text-foreground">{answer}</p>{/if}
	</div>

	<div class="grid gap-10 lg:grid-cols-2">
		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">What skills are for</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">{unitNotes[unit]}</p>
			</div>
			<div class="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
				<ToggleGroup.Root type="single" variant="segmented" value={unit} onValueChange={(value) => value && (unit = value as Unit)} aria-label="Count by">
					<ToggleGroup.Item value="unique">Unique skills</ToggleGroup.Item>
					<ToggleGroup.Item value="files">Files</ToggleGroup.Item>
					<ToggleGroup.Item value="owners">Owners</ToggleGroup.Item>
				</ToggleGroup.Root>
			</div>
			<BarList compact bars={purposeBars} format={percent} showShare={false} />
		</div>

		{#if kinds.length}
			<div class="flex min-w-0 flex-col gap-4">
				<div class="flex flex-col gap-1">
					<h3 class="text-base font-semibold tracking-[-0.01em]">Where skills live</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">Each kind's share of repositories against its share of skill files. A collection holds many skills, so catalogs hold far more files than their number suggests.</p>
				</div>
				<ul class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
					<li class="flex items-center gap-1.5"><span class="h-1.5 w-4 rounded-full bg-data/35"></span>Repositories</li>
					<li class="flex items-center gap-1.5"><span class="h-1.5 w-4 rounded-full bg-data"></span>Skill files</li>
				</ul>
				<ul class="flex flex-col gap-4">
					{#each kinds as kind (kind.code)}
						<li class="flex flex-col gap-1.5" title="{kind.name}: {percent(kind.repos)} of repositories, {percent(kind.files)} of skill files">
							<div class="flex items-baseline justify-between gap-3 text-sm">
								<span class="min-w-0 truncate text-foreground">{kind.name}</span>
								<span class="shrink-0 text-xs text-muted-foreground tabular-nums">{percent(kind.repos)} → <span class="font-medium text-foreground-emphasis">{percent(kind.files)}</span></span>
							</div>
							<div class="flex flex-col gap-0.5" aria-hidden="true">
								<div class="h-1.5 rounded-full bg-data-track"><div class="h-full rounded-full bg-data/35" style:width="{kind.repos * 100}%"></div></div>
								<div class="h-1.5 rounded-full bg-data-track"><div class="h-full rounded-full bg-data" style:width="{kind.files * 100}%"></div></div>
							</div>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>

	<div class="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Projects and catalogs hold similar purposes</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Each purpose's share of the skill files in real projects and in catalogs. Purposes in bold lean the same way under all {rq1.scenarios.length} ways of counting we tried; the rest could go either way.
				</p>
			</div>
			<Dumbbell rows={dumbbell} labels={['Operational projects', 'Catalogs']} />
		</div>
		{#if pair}
			<div class="flex min-w-0 flex-col gap-4">
				<div class="flex flex-col gap-1">
					<h3 class="text-base font-semibold tracking-[-0.01em]">How different overall?</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">
						Cramér's V sums up how different two mixes are: 0 means the same mix and 1 means nothing in common. Here the difference is small.
					</p>
				</div>
				<ScaleChart
					max={0.6}
					bands={cramerBands}
					rows={[
						{ label: 'By skill files', value: pair.v, low: pair.low, high: pair.high },
						...(pairUnique ? [{ label: 'By unique skills', value: pairUnique.v }] : [])
					]}
				/>
				<p class="text-xs leading-relaxed text-muted-foreground">Band names follow Cohen (1988) for a comparison of two groups. The ruler stops at 0.6.</p>
			</div>
		{/if}
	</div>

	<Collapsible.Root class="flex flex-col gap-6">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button variant="outline" class="self-start" {...props}>All RQ1 numbers <ChevronDown data-icon="inline-end" /></Button>
			{/snippet}
		</Collapsible.Trigger>
		<Collapsible.Content class="flex flex-col gap-8">
			<div class="flex flex-col gap-3">
				<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div class="flex max-w-2xl flex-col gap-1">
						<h3 class="text-base font-semibold tracking-[-0.01em]">Purposes, counted three ways</h3>
						<p class="text-sm text-muted-foreground">Rank in each column after the #. The file range comes from resampling owners {rq1.replicates.toLocaleString()} times.</p>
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
								<th class="px-3 py-3 text-right">Unique skills</th>
								<th class="px-3 py-3 text-right">Files</th>
								{#if residual === 'with'}<th class="px-3 py-3 text-right">Files, 95% range</th>{/if}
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
					Largest moves from unique skills to files:
					{#each rq1.ranking.moves.slice(0, 4) as move, i (move.code)}{i ? ', ' : ''}{codeName(rq1.purposeTaxonomyId, move.code)} (rank {move.uniqueRank} to {move.filesRank}){/each}.
				</p>
			</div>

			<div class="flex flex-col gap-3">
				<div class="flex max-w-3xl flex-col gap-1">
					<h3 class="text-base font-semibold tracking-[-0.01em]">Operational projects against catalogs</h3>
					<p class="text-sm text-muted-foreground">
						The difference is in percentage points. Ranges come from resampling owners, are not adjusted for 14 comparisons, and don't include labeling errors.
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
								<th class="px-3 py-3 text-right">95% range</th>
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
				{#if stat('all-contexts', 'files')}
					{@const all = stat('all-contexts', 'files')}
					<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
						Across all {kinds.length || 7} kinds of repository, V is {all?.v.toFixed(2)} (95% range {all?.low?.toFixed(2)}–{all?.high?.toFixed(2)}; χ² {all?.chiSquare.toLocaleString()}, df {all?.df}). With 3.8M files almost any gap is statistically significant, so we read V rather than the p-value.
					</p>
				{/if}
			</div>
		</Collapsible.Content>
	</Collapsible.Root>
</section>
