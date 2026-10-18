<script lang="ts">
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { reviews, runs, runsWithResults, totalCostUsd } from '#lib/data/index.ts';
	import ListChecks from '@lucide/svelte/icons/list-checks';

	const tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}K` : String(n));
	const withResults = new Set(runsWithResults.map((run) => run.id));
</script>

<div class="flex flex-col gap-8">
	<section class="flex flex-col gap-3">
		<h1 class="text-3xl font-semibold tracking-tight">Runs</h1>
		<p class="max-w-3xl text-muted-foreground">
			Every classification run, with the exact settings needed to reproduce it. Items are selected by a seeded hash order, so the
			same scope, limit and seed always pick the same skills. Total API spend: ${totalCostUsd.toFixed(2)}.
		</p>
	</section>

	{#if runs.length === 0}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><ListChecks /></Empty.Media>
				<Empty.Title>No runs exported yet</Empty.Title>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<div class="overflow-x-auto">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>Run</Table.Head>
						<Table.Head>Status</Table.Head>
						<Table.Head>Taxonomy</Table.Head>
						<Table.Head>Settings</Table.Head>
						<Table.Head class="text-right">Items</Table.Head>
						<Table.Head class="text-right">Tokens in / cached / out</Table.Head>
						<Table.Head class="text-right">Cost</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each runs as run (run.id)}
						<Table.Row class="align-top">
							<Table.Cell>
								{#if withResults.has(run.id)}
									<a class="font-medium underline-offset-4 hover:underline" href="/results?run={run.id}">{run.id}</a>
								{:else}
									<span class="font-medium">{run.id}</span>
								{/if}
								{#if run.note}<p class="max-w-xs whitespace-normal text-xs text-muted-foreground">{run.note}</p>{/if}
							</Table.Cell>
							<Table.Cell><StatusBadge status={run.status} /></Table.Cell>
							<Table.Cell>{run.taxonomyId}<span class="block text-xs text-muted-foreground">prompt v{run.promptVersion} · {run.promptHash}</span></Table.Cell>
							<Table.Cell class="text-xs">
								<div class="flex flex-wrap gap-1">
									<Badge variant="outline">{run.model}</Badge>
									<Badge variant="outline">effort {run.effort}</Badge>
									<Badge variant="outline">thinking {run.thinking}</Badge>
									<Badge variant="outline">{run.mode}</Badge>
									<Badge variant="outline">{run.scope}{run.limit ? ` · ${run.limit}` : ''} · seed {run.seed}</Badge>
								</div>
							</Table.Cell>
							<Table.Cell class="text-right tabular-nums">
								{run.done.toLocaleString()} / {run.itemCount.toLocaleString()}
								{#if run.errors}<span class="block text-xs text-destructive">{run.errors} errors</span>{/if}
							</Table.Cell>
							<Table.Cell class="text-right tabular-nums">{tokens(run.usage.input + run.usage.cacheWrite)} / {tokens(run.usage.cacheRead)} / {tokens(run.usage.output)}</Table.Cell>
							<Table.Cell class="text-right tabular-nums">${run.costUsd.toFixed(2)}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/if}

	{#if reviews.length}
		<section class="flex flex-col gap-3">
			<h2 class="text-xl font-semibold">Human review</h2>
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>Review set</Table.Head>
						<Table.Head class="text-right">Reviewed</Table.Head>
						<Table.Head class="text-right">Blind top-level agreement</Table.Head>
						<Table.Head>Verdicts</Table.Head>
						<Table.Head>Reviewers</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each reviews as review (review.setId)}
						<Table.Row>
							<Table.Cell>{review.setId}</Table.Cell>
							<Table.Cell class="text-right tabular-nums">{review.reviewed} / {review.size}</Table.Cell>
							<Table.Cell class="text-right tabular-nums">{(review.guessAgreement * 100).toFixed(1)}%</Table.Cell>
							<Table.Cell>{review.verdicts.map((v) => `${v.key} ${v.n}`).join(' · ')}</Table.Cell>
							<Table.Cell>{review.reviewers.map((r) => r.key).join(', ')}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</section>
	{/if}
</div>
