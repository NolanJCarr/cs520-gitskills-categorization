<script lang="ts">
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import ScaleChart from '#lib/components/ScaleChart.svelte';
	import type { Rq2Results } from '#lib/data/index.ts';
	import { groupName } from '#lib/labels.ts';
	import { researchQuestions } from '#lib/project.ts';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { cramerBands } from './bands.ts';

	let { rq2 }: { rq2: Rq2Results } = $props();

	const answer = researchQuestions.find((rq) => rq.id === 'RQ2')?.answer;
	let where = $state<'all' | 'outside'>('all');

	const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
	const copiedFiles = $derived(rq2.groups.reduce((sum, g) => sum + g.copiedFiles, 0));
	const files = $derived(rq2.groups.reduce((sum, g) => sum + g.files, 0));
	const scenario = (key: string) => rq2.scenarios.find((s) => s.key === key);
	const outside = $derived(scenario('outside-catalogs'));
	const threeOwners = $derived(scenario('three-owners'));
	const twoOwners = $derived(rq2.buckets.find((b) => b.bucket === '2')?.unique ?? 0);
	const widest = $derived(rq2.buckets.find((b) => b.bucket === 'over 100')?.unique ?? 0);

	const headline = $derived([
		{ key: 'unique', label: 'Unique skills under more than one owner', value: rq2.overall.copied / rq2.overall.unique },
		{ key: 'files', label: 'Skill files that are such copies', value: copiedFiles / files },
		...(outside ? [{ key: 'outside', label: 'Unique skills copied, counting only repositories that are not catalogs', value: outside.share }] : [])
	]);

	const rows = $derived(
		rq2.groups.map((g) => ({
			...g,
			share: g.copied / g.unique,
			outsideShare: outside?.rows.find((r) => r.group === g.group)?.share ?? 0,
			threeShare: threeOwners?.rows.find((r) => r.group === g.group)?.share ?? 0
		}))
	);
	const purposeBars = $derived(
		[...rows]
			.map((row) => ({ key: row.group, label: groupName(rq2.purposeTaxonomyId, row.group), value: where === 'all' ? row.share : row.outsideShare }))
			.sort((a, b) => b.value - a.value)
	);
</script>

<section class="flex flex-col gap-10">
	<div class="flex max-w-3xl flex-col gap-1.5">
		<h2 class="text-2xl font-bold tracking-[-0.025em]">RQ2: How much is copied exactly?</h2>
		{#if answer}<p class="text-[15px] leading-relaxed text-foreground">{answer}</p>{/if}
	</div>

	<div class="grid gap-10 lg:grid-cols-2">
		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">How much is copied</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					A copy is the same file, byte for byte, under a different GitHub owner. Most copies don't travel far: {percent(twoOwners / rq2.overall.copied)} of copied skills reach exactly two owners, and {widest.toLocaleString()} reach more than 100.
				</p>
			</div>
			<BarList bars={headline} format={percent} showShare={false} scale={1} />
			<p class="text-sm leading-relaxed text-muted-foreground">
				These shares are a lower bound. An edited copy counts as not copied, and the dataset holds almost no forks, because GitHub search only indexes forks with more stars than their parent. Two owners could also be one person or team.
			</p>
		</div>

		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Share copied, by purpose</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">The share of each purpose's unique skills that sit under more than one owner.</p>
			</div>
			{#if outside}
				<div class="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
					<ToggleGroup.Root type="single" variant="segmented" value={where} onValueChange={(value) => value && (where = value as typeof where)} aria-label="Repositories">
						<ToggleGroup.Item value="all">All repositories</ToggleGroup.Item>
						<ToggleGroup.Item value="outside">Not counting catalogs</ToggleGroup.Item>
					</ToggleGroup.Root>
				</div>
			{/if}
			<BarList compact bars={purposeBars} format={percent} showShare={false} />
		</div>
	</div>

	<div class="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Do purposes differ?</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Barely. Cramér's V between purpose and being copied is tiny, so every purpose is copied at a similar rate. With 1.88M skills even this gap is statistically significant (χ² {rq2.association.chiSquare.toLocaleString()}, df {rq2.association.df}), which is why we read V instead.
				</p>
			</div>
			<ScaleChart
				max={0.6}
				bands={cramerBands}
				rows={[
					{ label: 'All repositories', value: rq2.association.v },
					{ label: 'Not counting catalogs', value: rq2.association.vOutsideCatalogs }
				]}
			/>
		</div>
		<div class="flex min-w-0 flex-col gap-1 self-end">
			<p class="text-sm leading-relaxed text-muted-foreground">
				The order of the middle purposes moves between ways of counting, so only the ends are worth quoting: code construction and security are among the most copied, and version control and documentation among the least.
			</p>
		</div>
	</div>

	<Collapsible.Root class="flex flex-col gap-6">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button variant="outline" class="self-start" {...props}>All RQ2 numbers <ChevronDown data-icon="inline-end" /></Button>
			{/snippet}
		</Collapsible.Trigger>
		<Collapsible.Content class="flex flex-col gap-8">
			<div class="overflow-x-auto rounded-2xl border bg-card">
				<table class="sticky-first-col w-full min-w-[44rem] border-collapse text-sm">
					<thead>
						<tr class="border-b text-xs font-medium text-muted-foreground">
							<th class="px-4 py-3 text-left">Purpose</th>
							<th class="px-3 py-3 text-right">Unique skills</th>
							<th class="px-3 py-3 text-right">Two or more owners</th>
							<th class="px-3 py-3 text-right">Three or more owners</th>
							<th class="px-3 py-3 text-right">Outside catalogs</th>
							<th class="px-4 py-3 text-right">Median owners when copied</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row (row.group)}
							<tr class="border-b last:border-b-0">
								<td class="px-4 py-2 whitespace-nowrap text-foreground"><span class="text-muted-foreground tabular-nums">{row.group}</span> {groupName(rq2.purposeTaxonomyId, row.group)}</td>
								<td class="px-3 py-2 text-right text-muted-foreground tabular-nums">{row.unique.toLocaleString()}</td>
								<td class="px-3 py-2 text-right font-medium text-foreground-emphasis tabular-nums">{percent(row.share)}</td>
								<td class="px-3 py-2 text-right tabular-nums">{percent(row.threeShare)}</td>
								<td class="px-3 py-2 text-right tabular-nums">{percent(row.outsideShare)}</td>
								<td class="px-4 py-2 text-right tabular-nums">{row.medianOwners ?? '–'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<div class="flex flex-col gap-3">
				<div class="flex max-w-3xl flex-col gap-1">
					<h3 class="text-base font-semibold tracking-[-0.01em]">Does the order hold up?</h3>
					<p class="text-sm text-muted-foreground">
						Rank correlation compares each way of counting with two or more owners; 1 means the same order. There are no ranges, because a skill's copies don't split cleanly by owner. The dataset flags only {rq2.dataset.forkRepositories} repositories as forks, so leaving them out changes almost nothing.
					</p>
				</div>
				<div class="overflow-x-auto rounded-2xl border bg-card">
					<table class="sticky-first-col w-full min-w-[32rem] border-collapse text-sm">
						<thead>
							<tr class="border-b text-xs font-medium text-muted-foreground">
								<th class="px-4 py-3 text-left">Way of counting</th>
								<th class="px-3 py-3 text-right">Share copied</th>
								<th class="px-4 py-3 text-right">Rank correlation</th>
							</tr>
						</thead>
						<tbody>
							{#each rq2.scenarios as s (s.key)}
								<tr class="border-b last:border-b-0">
									<td class="px-4 py-2 text-foreground">{s.label}</td>
									<td class="px-3 py-2 text-right tabular-nums">{percent(s.share)}</td>
									<td class="px-4 py-2 text-right tabular-nums">{s.rankCorrelation.toFixed(2)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</Collapsible.Content>
	</Collapsible.Root>
</section>
