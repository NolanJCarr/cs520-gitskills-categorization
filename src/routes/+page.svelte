<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import StatTile from '#lib/components/StatTile.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { dataset, headlineContext, headlinePurpose, loadResults, mainReview, reviewedTaxonomy, totalCostUsd } from '#lib/data/index.ts';
	import { groupBars, leafBars } from '#lib/labels.ts';
	import { milestones, project, researchQuestions } from '#lib/project.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Database from '@lucide/svelte/icons/database';

	const purpose = headlinePurpose ? await loadResults(headlinePurpose.id) : null;
	const context = headlineContext ? await loadResults(headlineContext.id) : null;

	const correct = mainReview?.verdicts.find((v) => v.key === 'correct')?.n ?? 0;
	const compact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

	const stats = [
		headlinePurpose && {
			label: 'Skills labeled',
			value: compact(headlinePurpose.done),
			caption: `${((headlinePurpose.done / headlinePurpose.itemCount) * 100).toFixed(2)}% of ${headlinePurpose.itemCount.toLocaleString()} unique skills`
		},
		headlineContext && {
			label: 'Repositories classified',
			value: compact(headlineContext.done),
			caption: `of ${headlineContext.itemCount.toLocaleString()} repositories`
		},
		mainReview && {
			label: 'Label accuracy',
			value: `${Math.round((correct / mainReview.reviewed) * 100)}%`,
			caption: `exact code, ${mainReview.reviewed} human-reviewed ${reviewedTaxonomy(mainReview)} labels`
		},
		{ label: 'API spend', value: `$${Math.round(totalCostUsd)}`, caption: 'all runs, mostly Claude Haiku 5.5 batches' }
	].filter((stat) => !!stat);

	const timelineDot: Record<string, string> = {
		done: 'bg-foreground-emphasis border-foreground-emphasis',
		active: 'bg-background border-foreground-emphasis ring-4 ring-foreground-emphasis/10',
		next: 'bg-background border-border-emphasis',
		later: 'bg-background border-border'
	};
</script>

<div class="flex flex-col gap-12 sm:gap-16">
	<section class="flex flex-col gap-5">
		<h1 class="max-w-3xl text-[2rem] leading-[1.1] font-bold tracking-[-0.035em] sm:text-[2.75rem]">{project.title}</h1>
		<p class="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">{project.summary}</p>
		<div class="flex flex-wrap gap-2">
			<Button href="/results">See the results <ArrowRight data-icon="inline-end" /></Button>
			<Button href="/process" variant="outline">How it works</Button>
		</div>
	</section>

	{#if stats.length}
		<section class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Headline numbers">
			{#each stats as stat (stat.label)}<StatTile {...stat} />{/each}
		</section>
	{/if}

	{#if purpose?.task === 'purpose'}
		<section class="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
			<Card.Root>
				<Card.Header>
					<Card.Title>What skills are for</Card.Title>
					<Card.Description>Share of {purpose.labeled.toLocaleString()} unique skills by top-level purpose.</Card.Description>
					<Card.Action>
						<Button href="/results?run={purpose.runId}" variant="ghost" size="sm">Details <ArrowRight data-icon="inline-end" /></Button>
					</Card.Action>
				</Card.Header>
				<Card.Content><BarList bars={groupBars(purpose.taxonomyId, purpose.codes, 'n')} /></Card.Content>
			</Card.Root>
			{#if context?.task === 'context'}
				<Card.Root>
					<Card.Header>
						<Card.Title>Where they live</Card.Title>
						<Card.Description>Share of {context.labeled.toLocaleString()} repositories by kind.</Card.Description>
					</Card.Header>
					<Card.Content><BarList bars={leafBars(context.taxonomyId, context.codes, 'n')} /></Card.Content>
				</Card.Root>
			{/if}
		</section>
	{:else}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><Database /></Empty.Media>
				<Empty.Title>No results exported yet</Empty.Title>
				<Empty.Description>Run the pipeline locally and export summaries to fill this in.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{/if}

	<section class="flex flex-col gap-5">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Research questions</h2>
			<Button href="/analysis" variant="ghost" size="sm">How we answer them <ArrowRight data-icon="inline-end" /></Button>
		</div>
		<ol class="divide-y rounded-2xl border bg-card">
			{#each researchQuestions as rq (rq.id)}
				<li class="grid gap-3 p-5 sm:grid-cols-[4rem_1fr_auto] sm:gap-6">
					<span class="font-heading text-sm font-bold text-muted-foreground tabular-nums">{rq.id}</span>
					<div class="flex flex-col gap-1.5">
						<h3 class="text-base font-semibold tracking-[-0.01em]">{rq.title}</h3>
						<p class="text-sm leading-relaxed text-foreground">{rq.question}</p>
						<p class="text-sm leading-relaxed text-muted-foreground">{rq.method}</p>
					</div>
					<div class="sm:pt-0.5"><StatusBadge status={rq.status} /></div>
				</li>
			{/each}
		</ol>
	</section>

	<section class="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-12">
		<div class="flex flex-col gap-5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Where we are</h2>
			<ol class="relative flex flex-col">
				{#each milestones as milestone, i (milestone.title)}
					<li class="relative flex gap-4 pb-6 last:pb-0">
						{#if i < milestones.length - 1}
							<span class="absolute top-4 left-[5px] h-full w-px bg-border" aria-hidden="true"></span>
						{/if}
						<span class={['relative mt-1.5 size-[11px] shrink-0 rounded-full border-2', timelineDot[milestone.status]]} aria-hidden="true"></span>
						<div class="flex min-w-0 flex-col gap-1">
							<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
								<span class="text-sm font-semibold text-foreground-emphasis">{milestone.title}</span>
								<span class="text-xs text-muted-foreground tabular-nums">{milestone.date}</span>
							</div>
							<p class="text-sm leading-relaxed text-muted-foreground">{milestone.detail}</p>
						</div>
					</li>
				{/each}
			</ol>
		</div>

		{#if dataset}
			<div class="flex flex-col gap-5">
				<h2 class="text-xl font-bold tracking-[-0.02em]">The dataset</h2>
				<dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
					<div><dt class="text-muted-foreground">Skill files</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{dataset.counts.files.toLocaleString()}</dd></div>
					<div><dt class="text-muted-foreground">Unique contents</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{dataset.counts.unique.toLocaleString()}</dd></div>
					<div><dt class="text-muted-foreground">Repositories</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{dataset.counts.repos.toLocaleString()}</dd></div>
					<div><dt class="text-muted-foreground">Owners</dt><dd class="font-medium text-foreground-emphasis tabular-nums">{dataset.counts.owners.toLocaleString()}</dd></div>
				</dl>
				<Card.Root size="sm">
					<Card.Header>
						<Card.Title>Copies per unique skill</Card.Title>
						<Card.Description>Most skills exist once; a few are copied hundreds of times.</Card.Description>
					</Card.Header>
					<Card.Content>
						<BarList
							compact
							bars={dataset.copyBuckets.map((b) => ({
								key: b.bucket,
								label: b.bucket === '1' ? '1 copy' : `${b.bucket} copies`,
								value: b.contents,
								title: `${b.files.toLocaleString()} files`
							}))}
						/>
					</Card.Content>
				</Card.Root>
				<p class="text-xs break-all text-muted-foreground">
					{dataset.revision ?? 'Unknown revision'} · exported {dataset.generatedAt.slice(0, 10)}
				</p>
			</div>
		{/if}
	</section>
</div>
