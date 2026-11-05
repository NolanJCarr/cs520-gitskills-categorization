<script lang="ts">
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { reviews, runs, runsWithResults, totalCostUsd } from '#lib/data/index.ts';
	import { runKind } from '#lib/labels.ts';
	import ListChecks from '@lucide/svelte/icons/list-checks';

	const tokens = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}K` : String(n));
	const money = (n: number) => (n === 0 ? '—' : n < 1 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`);
	const withResults = new Set(runsWithResults.map((run) => run.id));
	const verdict = (review: (typeof reviews)[number], key: string) => review.verdicts.find((v) => v.key === key)?.n ?? 0;
</script>

{#snippet settings(run: (typeof runs)[number])}
	<div class="flex flex-wrap gap-1">
		<Badge variant="outline">{run.model}</Badge>
		<Badge variant="outline">effort {run.effort}</Badge>
		<Badge variant="outline">{run.mode}</Badge>
		<Badge variant="outline">seed {run.seed}</Badge>
	</div>
{/snippet}

{#snippet runName(run: (typeof runs)[number])}
	<div class="flex min-w-0 flex-col gap-0.5">
		{#if withResults.has(run.id)}
			<a class="truncate font-medium text-foreground-emphasis hover:underline" href="/explore?run={run.id}">{runKind(run)}</a>
		{:else}
			<span class="truncate font-medium text-foreground-emphasis">{runKind(run)}</span>
		{/if}
		<span class="truncate text-xs text-muted-foreground">{run.id} · {run.taxonomyId} · prompt {run.promptHash}</span>
	</div>
{/snippet}

<div class="flex flex-col gap-8 sm:gap-10">
	<PageHeader
		title="Runs"
		description="Every classification run with the settings needed to reproduce it. Items are picked in a seeded hash order, so the same scope, limit and seed always select the same skills."
	>
		{#snippet actions()}
			<div class="rounded-xl border bg-card px-4 py-2.5 text-sm">
				<span class="text-muted-foreground">Total API spend</span>
				<span class="ml-2 font-heading font-bold text-foreground-emphasis tabular-nums">${totalCostUsd.toFixed(2)}</span>
			</div>
		{/snippet}
	</PageHeader>

	{#if runs.length === 0}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><ListChecks /></Empty.Media>
				<Empty.Title>No runs exported yet</Empty.Title>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<div class="hidden overflow-hidden rounded-2xl border bg-card md:block">
			<table class="w-full text-sm">
				<thead class="border-b">
					<tr class="text-left text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
						<th class="px-4 py-3 font-medium">Run</th>
						<th class="px-3 py-3 font-medium">Status</th>
						<th class="hidden px-3 py-3 font-medium lg:table-cell">Settings</th>
						<th class="px-3 py-3 text-right font-medium">Labeled</th>
						<th class="hidden px-3 py-3 text-right font-medium xl:table-cell">Tokens in / cached / out</th>
						<th class="px-4 py-3 text-right font-medium">Cost</th>
					</tr>
				</thead>
				<tbody class="divide-y">
					{#each runs as run (run.id)}
						<tr class="align-top transition-colors hover:bg-muted/60">
							<td class="max-w-80 px-4 py-3">
								{@render runName(run)}
								{#if run.note}<p class="mt-1 line-clamp-2 text-xs text-muted-foreground">{run.note}</p>{/if}
							</td>
							<td class="px-3 py-3"><StatusBadge status={run.status} /></td>
							<td class="hidden px-3 py-3 lg:table-cell">{@render settings(run)}</td>
							<td class="px-3 py-3 text-right whitespace-nowrap tabular-nums">
								<span class="text-foreground-emphasis">{run.done.toLocaleString()}</span>
								<span class="block text-xs text-muted-foreground">of {run.itemCount.toLocaleString()}{run.errors ? ` · ${run.errors} refused` : ''}</span>
							</td>
							<td class="hidden px-3 py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums xl:table-cell">
								{tokens(run.usage.input + run.usage.cacheWrite)} / {tokens(run.usage.cacheRead)} / {tokens(run.usage.output)}
							</td>
							<td class="px-4 py-3 text-right font-medium whitespace-nowrap text-foreground-emphasis tabular-nums">{money(run.costUsd)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<ul class="flex flex-col divide-y rounded-2xl border bg-card md:hidden">
			{#each runs as run (run.id)}
				<li class="flex flex-col gap-3 p-4">
					<div class="flex items-start justify-between gap-3">
						{@render runName(run)}
						<StatusBadge status={run.status} />
					</div>
					{#if run.note}<p class="text-xs leading-relaxed text-muted-foreground">{run.note}</p>{/if}
					<dl class="grid grid-cols-3 gap-2 text-xs">
						<div><dt class="text-muted-foreground">Labeled</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{run.done.toLocaleString()}</dd></div>
						<div><dt class="text-muted-foreground">Refused</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{run.errors.toLocaleString()}</dd></div>
						<div><dt class="text-muted-foreground">Cost</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{money(run.costUsd)}</dd></div>
					</dl>
					{@render settings(run)}
				</li>
			{/each}
		</ul>
	{/if}

	{#if reviews.length}
		<section class="flex flex-col gap-4">
			<div class="flex flex-col gap-1.5">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Human review</h2>
				<p class="max-w-3xl text-sm text-muted-foreground">
					A reviewer guesses before seeing the model's label (the top-level group for skills, the exact code for repositories), then judges the label. Each figure is the first reviewer's.
				</p>
			</div>
			<ul class="grid gap-3 md:grid-cols-2">
				{#each reviews as review (review.setId)}
					<li class="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5">
						<div class="flex flex-col gap-0.5">
							<span class="truncate font-medium text-foreground-emphasis">{review.setId}</span>
							<span class="text-xs text-muted-foreground">{review.reviewed} of {review.size} reviewed by {review.reviewers.map((r) => r.key).join(', ')}{review.sampling === 'file-weighted' ? ' · picked by file count' : ''}</span>
						</div>
						<dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
							<div><dt class="text-xs text-muted-foreground">Exact code</dt><dd class="font-heading text-lg font-bold text-foreground-emphasis tabular-nums">{Math.round((verdict(review, 'correct') / review.reviewed) * 100)}%</dd></div>
							<div><dt class="text-xs text-muted-foreground">Partly right</dt><dd class="font-heading text-lg font-bold text-foreground-emphasis tabular-nums">{Math.round((verdict(review, 'partial') / review.reviewed) * 100)}%</dd></div>
							<div><dt class="text-xs text-muted-foreground">Wrong</dt><dd class="font-heading text-lg font-bold text-foreground-emphasis tabular-nums">{Math.round((verdict(review, 'wrong') / review.reviewed) * 100)}%</dd></div>
							<div><dt class="text-xs text-muted-foreground">Blind agreement</dt><dd class="font-heading text-lg font-bold text-foreground-emphasis tabular-nums">{Math.round(review.guessAgreement * 100)}%</dd></div>
						</dl>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
