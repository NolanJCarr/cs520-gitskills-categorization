<script lang="ts">
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { rq1, rq2, rq3 } from '#lib/data/index.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ChartBar from '@lucide/svelte/icons/chart-bar';
	import Rq1Findings from './Rq1Findings.svelte';
	import Rq2Findings from './Rq2Findings.svelte';
	import Rq3Findings from './Rq3Findings.svelte';
</script>

<div class="flex flex-col gap-12 sm:gap-16">
	<PageHeader
		title="Results"
		description="What we found for each research question. Unless a chart says otherwise, it counts each unique skill once. Open “All numbers” under a question for the full tables and robustness checks."
	>
		{#snippet actions()}
			<Button href="/explore" variant="outline">Explore the labels <ArrowRight data-icon="inline-end" /></Button>
		{/snippet}
	</PageHeader>

	{#if rq1}<Rq1Findings {rq1} />{/if}
	{#if rq1 && rq2}<Separator />{/if}
	{#if rq2}<Rq2Findings {rq2} />{/if}
	{#if (rq1 || rq2) && rq3}<Separator />{/if}
	{#if rq3}<Rq3Findings {rq3} />{/if}

	{#if !rq1 && !rq2 && !rq3}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><ChartBar /></Empty.Media>
				<Empty.Title>No results exported yet</Empty.Title>
				<Empty.Description>Export the RQ summaries from the local pipeline to see them here.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{/if}
</div>
