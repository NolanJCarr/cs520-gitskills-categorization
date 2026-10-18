<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { dataset, loadResults, runsWithResults, totalCostUsd } from '#lib/data/index.ts';
	import { groupBars } from '#lib/labels.ts';
	import { milestones, project, researchQuestions } from '#lib/project.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Database from '@lucide/svelte/icons/database';

	const latestPurpose = runsWithResults.find((run) => run.task === 'purpose' && run.status === 'done');
	const latest = latestPurpose ? await loadResults(latestPurpose.id) : null;

	const stats = dataset
		? [
				{ label: 'Skill files', value: dataset.counts.files },
				{ label: 'Unique contents', value: dataset.counts.unique },
				{ label: 'Repositories', value: dataset.counts.repos },
				{ label: 'Pilot sample', value: dataset.counts.sample }
			]
		: [];
</script>

<div class="flex flex-col gap-10">
	<section class="flex flex-col gap-3">
		<p class="text-sm text-muted-foreground">{project.track}</p>
		<h1 class="text-3xl font-semibold tracking-tight">{project.title}</h1>
		<p class="max-w-3xl text-muted-foreground">{project.summary}</p>
		<p class="text-sm">{project.team.join(' · ')}</p>
	</section>

	<section class="flex flex-col gap-4">
		<h2 class="text-xl font-semibold">Research questions</h2>
		<div class="grid gap-4 md:grid-cols-3">
			{#each researchQuestions as rq (rq.id)}
				<Card.Root>
					<Card.Header>
						<Card.Description>{rq.id}</Card.Description>
						<Card.Title>{rq.title}</Card.Title>
						<Card.Action><StatusBadge status={rq.status} /></Card.Action>
					</Card.Header>
					<Card.Content class="flex flex-col gap-3 text-sm">
						<p>{rq.question}</p>
						<p class="text-muted-foreground">{rq.method}</p>
					</Card.Content>
				</Card.Root>
			{/each}
		</div>
	</section>

	<section class="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
		<div class="flex flex-col gap-4">
			<h2 class="text-xl font-semibold">Where we are</h2>
			<ol class="flex flex-col">
				{#each milestones as milestone (milestone.title)}
					<li class="flex gap-3 border-l py-2 pl-4">
						<div class="flex flex-col gap-1">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-medium">{milestone.title}</span>
								<StatusBadge status={milestone.status} />
							</div>
							<span class="text-sm text-muted-foreground">{milestone.date} · {milestone.detail}</span>
						</div>
					</li>
				{/each}
			</ol>
		</div>

		<div class="flex flex-col gap-4">
			<h2 class="text-xl font-semibold">Dataset at a glance</h2>
			{#if dataset}
				<div class="grid grid-cols-2 gap-3">
					{#each stats as stat (stat.label)}
						<Card.Root size="sm">
							<Card.Header>
								<Card.Description>{stat.label}</Card.Description>
								<Card.Title class="text-2xl tabular-nums">{stat.value.toLocaleString()}</Card.Title>
							</Card.Header>
						</Card.Root>
					{/each}
				</div>
				<div class="flex flex-col gap-2">
					<h3 class="text-sm font-medium">How many times each unique content appears</h3>
					<BarList
						bars={dataset.copyBuckets.map((b) => ({
							key: b.bucket,
							label: b.bucket === '1' ? '1 copy' : `${b.bucket} copies`,
							value: b.contents,
							title: `${b.files.toLocaleString()} files`
						}))}
					/>
				</div>
				<p class="text-xs text-muted-foreground">
					Loaded locally: {dataset.stage} · {dataset.revision ?? 'unknown revision'} · exported {dataset.generatedAt.slice(0, 10)} ·
					API spend so far ${totalCostUsd.toFixed(2)}
				</p>
			{:else}
				<Empty.Root class="border">
					<Empty.Header>
						<Empty.Media variant="icon"><Database /></Empty.Media>
						<Empty.Title>No exported data yet</Empty.Title>
						<Empty.Description>Run the pipeline locally and export summaries to fill this in.</Empty.Description>
					</Empty.Header>
				</Empty.Root>
			{/if}

			<Separator />

			<h2 class="text-xl font-semibold">Latest purpose results</h2>
			{#if latest && latest.task === 'purpose'}
				<p class="text-sm text-muted-foreground">
					{latest.labeled.toLocaleString()} unique skills from run {latest.runId}, share of unique contents per top-level purpose.
				</p>
				<BarList bars={groupBars(latest.taxonomyId, latest.codes, 'n')} />
				<div>
					<Button href="/results?run={latest.runId}" variant="outline">
						All results <ArrowRight data-icon="inline-end" />
					</Button>
				</div>
			{:else}
				<p class="text-sm text-muted-foreground">No completed purpose run has been exported yet.</p>
			{/if}
		</div>
	</section>
</div>
