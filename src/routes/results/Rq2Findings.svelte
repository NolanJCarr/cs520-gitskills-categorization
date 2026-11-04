<script lang="ts">
	import StatTile from '#lib/components/StatTile.svelte';
	import type { Rq2Results } from '#lib/data/index.ts';
	import { codeName, groupName } from '#lib/labels.ts';

	let { rq2 }: { rq2: Rq2Results } = $props();

	const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

	const copiedFiles = $derived(rq2.groups.reduce((sum, g) => sum + g.copiedFiles, 0));
	const files = $derived(rq2.groups.reduce((sum, g) => sum + g.files, 0));
	const scenario = (key: string) => rq2.scenarios.find((s) => s.key === key);
	const outside = $derived(scenario('outside-catalogs'));
	const threeOwners = $derived(scenario('three-owners'));
	const twoOwners = $derived(rq2.buckets.find((b) => b.bucket === '2')?.unique ?? 0);
	const widest = $derived(rq2.buckets.find((b) => b.bucket === 'over 100')?.unique ?? 0);

	const rows = $derived(
		rq2.groups.map((g) => ({
			...g,
			share: g.copied / g.unique,
			outsideShare: outside?.rows.find((r) => r.group === g.group)?.share ?? 0,
			threeShare: threeOwners?.rows.find((r) => r.group === g.group)?.share ?? 0
		}))
	);

	// Codes large enough to compare, leaving out the residual codes.
	const ranked = $derived(
		rq2.codes
			.filter((c) => c.unique >= 2000 && !c.code.startsWith('Z'))
			.map((c) => ({ code: c.code, share: c.copied / c.unique }))
			.sort((a, b) => b.share - a.share)
	);
	const list = (codes: { code: string; share: number }[]) => codes.map((c) => `${codeName(rq2.purposeTaxonomyId, c.code)} (${percent(c.share)})`).join(', ');
</script>

<section class="flex flex-col gap-5">
	<div class="flex max-w-3xl flex-col gap-1.5">
		<h2 class="text-xl font-bold tracking-[-0.02em]">RQ2: exact copies across owners</h2>
		<p class="text-sm leading-relaxed text-muted-foreground">
			How much each purpose appears as byte-identical copies across GitHub owners. A different hash only means different file content: a skill counted as not copied could be an edited copy or something written separately. These shares are a lower bound on copying, and they do not measure reinvention.
		</p>
	</div>

	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
		<StatTile label="Unique skills copied" value={percent(rq2.overall.copied / rq2.overall.unique)} caption="{rq2.overall.copied.toLocaleString()} of {rq2.overall.unique.toLocaleString()} unique skills sit under two or more owners." />
		<StatTile label="Files with a copy" value={percent(copiedFiles / files)} caption="Share of all skill files whose content also sits under another owner." />
		{#if outside}
			<StatTile label="Copied outside catalogs" value={percent(outside.share)} caption="Of the {outside.total.toLocaleString()} unique skills in repositories that are not catalogs, the share under two or more owners there." />
		{/if}
		<StatTile
			label="Difference between purposes"
			value="V {rq2.association.v.toFixed(2)}"
			caption="Cramér's V, {rq2.association.vOutsideCatalogs.toFixed(2)} outside catalogs. χ² {rq2.association.chiSquare.toLocaleString()}, df {rq2.association.df}{rq2.association.pBelow001 ? ', p < 0.001' : ''}. Purposes differ only slightly in how much they are copied."
		/>
	</div>

	<div class="flex flex-col gap-3">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">Share of each purpose that is copied</h3>
			<p class="text-sm text-muted-foreground">
				Most copied first. Most copies travel only a short way: {percent(twoOwners / rq2.overall.copied)} of copied skills reach exactly two owners, and {widest.toLocaleString()} reach more than 100.
			</p>
		</div>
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
		<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
			Most copied codes with at least 2,000 unique skills: {list(ranked.slice(0, 3))}. Least copied: {list(ranked.slice(-3).reverse())}.
		</p>
	</div>

	<div class="flex flex-col gap-3">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">Does the order hold up?</h3>
			<p class="text-sm text-muted-foreground">
				Rank correlation compares each way of counting with two or more owners. There are no intervals, because a skill's copies don't split cleanly by owner. GitHub code search only indexes forks with more stars than their parent, so the dataset flags only {rq2.dataset.forkRepositories} repositories as forks, and leaving them out changes almost nothing. Two owners could still be one person or team.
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
</section>
