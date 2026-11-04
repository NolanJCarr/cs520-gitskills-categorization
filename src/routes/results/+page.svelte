<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { headlinePurpose, loadResults, rq1, rq2, runsWithResults, type Count } from '#lib/data/index.ts';
	import { codeName, groupBars, groupName, leafBars, metricLabels, runKind, type Metric } from '#lib/labels.ts';
	import { getTaxonomy, leaves } from '#lib/taxonomy/index.ts';
	import ChartBar from '@lucide/svelte/icons/chart-bar';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Rq1Findings from './Rq1Findings.svelte';
	import Rq2Findings from './Rq2Findings.svelte';

	const runId = $derived(page.url.searchParams.get('run') ?? headlinePurpose?.id ?? runsWithResults[0]?.id ?? '');
	const results = $derived(runId ? await loadResults(runId) : null);
	let metric = $state<Metric>('n');
	let exampleCode = $state('');

	const runItems = runsWithResults.map((run) => ({
		value: run.id,
		label: `${runKind(run)} · ${run.taxonomyId}`,
		detail: `${run.done.toLocaleString()} labeled · ${run.id}`
	}));
	const selected = $derived(runItems.find((item) => item.value === runId));

	const facetTitles: Record<string, string> = {
		content_quality: 'Content quality',
		skill_form: 'Form of the text',
		specificity: 'Specificity',
		invocation: 'Invocation style',
		target_agent: 'Target agent',
		language: 'Natural language',
		task_verb: 'Task verb',
		tech_stack: 'Tech stack',
		tools_named: 'Tools named',
		model: 'Model that labeled'
	};

	const toBars = (counts: Count[]) => counts.map((c) => ({ key: c.key ?? 'none', label: (c.key ?? 'none').replaceAll('_', ' '), value: c.n }));

	// Purpose x context: share of each purpose group's skill files that sit in each kind of repository.
	const crosstab = $derived.by(() => {
		if (!results || results.task !== 'purpose' || !results.crosstab?.cells.length) return null;
		const cells = results.crosstab.cells;
		const contexts = [...new Set(cells.map((c) => c.context))].sort();
		const groups = [...new Set(cells.map((c) => c.group))].sort();
		const rows = groups.map((group) => {
			const row = cells.filter((c) => c.group === group);
			const total = row.reduce((sum, c) => sum + c.files, 0);
			return { group, total, shares: contexts.map((context) => (row.find((c) => c.context === context)?.files ?? 0) / (total || 1)) };
		});
		return { contexts, rows, taxonomy: results.crosstab.contextTaxonomyId };
	});

	const codes = $derived(results ? leaves(getTaxonomy(results.taxonomyId)).map((leaf) => leaf.code).filter((code) => results.examples[code]?.length) : []);
	const shownCode = $derived(codes.includes(exampleCode) ? exampleCode : (codes[0] ?? ''));
	const codeItems = $derived(results ? codes.map((code) => ({ value: code, label: `${code} ${codeName(results.taxonomyId, code)}` })) : []);
</script>

<div class="flex flex-col gap-8 sm:gap-10">
	<PageHeader
		title="Results"
		description="What every classification run found. Unique contents count each distinct skill once, files count every copy, and owners count distinct GitHub accounts so mass-copying aggregator repositories don't dominate."
	/>

	{#if rq1}<Rq1Findings {rq1} />{/if}
	{#if rq2}<Rq2Findings {rq2} />{/if}

	{#if runItems.length === 0 || !results}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><ChartBar /></Empty.Media>
				<Empty.Title>No results exported yet</Empty.Title>
				<Empty.Description>Finish a run in the local pipeline and export to see results here.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<h2 class="text-xl font-bold tracking-[-0.02em]">Results by run</h2>
		<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
			<Select.Root type="single" items={runItems} value={runId} onValueChange={(value) => goto(`?run=${value}`, { reset: false })}>
				<Select.Trigger class="w-full md:w-[26rem]" aria-label="Run">
					<span class="truncate">{selected?.label ?? 'Select a run'}</span>
				</Select.Trigger>
				<Select.Content>
					<Select.Group>
						{#each runItems as item (item.value)}
							<Select.Item value={item.value} label={item.label}>
								<span class="flex min-w-0 flex-col">
									<span class="truncate">{item.label}</span>
									<span class="truncate text-xs text-muted-foreground">{item.detail}</span>
								</span>
							</Select.Item>
						{/each}
					</Select.Group>
				</Select.Content>
			</Select.Root>
			<div class="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
				<ToggleGroup.Root type="single" variant="segmented" value={metric} onValueChange={(value) => value && (metric = value as Metric)}>
					{#each Object.entries(metricLabels) as [value, label] (value)}
						<ToggleGroup.Item {value}>{label}</ToggleGroup.Item>
					{/each}
				</ToggleGroup.Root>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
			<span><span class="font-medium text-foreground-emphasis tabular-nums">{results.labeled.toLocaleString()}</span> labeled</span>
			{#if results.errors}<span><span class="font-medium text-foreground-emphasis tabular-nums">{results.errors}</span> refused</span>{/if}
			<span>codebook <span class="font-medium text-foreground-emphasis">{results.taxonomyId}</span></span>
			<span class="flex flex-wrap gap-x-3">
				{#each results.confidence as c (c.key)}<span>{c.key} confidence <span class="font-medium text-foreground-emphasis tabular-nums">{((c.n / results.labeled) * 100).toFixed(0)}%</span></span>{/each}
			</span>
		</div>

		<section class={['grid gap-4', results.task === 'purpose' && 'lg:grid-cols-2']}>
			<Card.Root>
				<Card.Header>
					<Card.Title>{results.task === 'purpose' ? 'Top-level purpose' : 'Repository context'}</Card.Title>
					<Card.Description>{metricLabels[metric]}{metric === 'owners' ? ', largest code in each group' : ''}</Card.Description>
				</Card.Header>
				<Card.Content>
					<BarList bars={results.task === 'purpose' ? groupBars(results.taxonomyId, results.codes, metric) : leafBars(results.taxonomyId, results.codes, metric)} showShare={metric !== 'owners'} />
				</Card.Content>
			</Card.Root>
			{#if results.task === 'purpose'}
				<Card.Root>
					<Card.Header>
						<Card.Title>All purpose codes</Card.Title>
						<Card.Description>{metricLabels[metric]}</Card.Description>
					</Card.Header>
					<Card.Content class="max-h-[38rem] overflow-y-auto">
						<BarList compact bars={leafBars(results.taxonomyId, results.codes, metric)} showShare={metric !== 'owners'} />
					</Card.Content>
				</Card.Root>
			{/if}
		</section>

		{#if results.task === 'purpose'}
			{#if crosstab}
				<section class="flex flex-col gap-4">
					<div class="flex flex-col gap-1.5">
						<h2 class="text-xl font-bold tracking-[-0.02em]">Purpose by repository context</h2>
						<p class="max-w-3xl text-sm text-muted-foreground">
							Where each purpose group's skill files live. Rows sum to 100%; darker cells hold a larger share. Only files in classified
							repositories are counted.
						</p>
					</div>
					<div class="overflow-x-auto rounded-2xl border bg-card">
						<table class="sticky-first-col w-full min-w-[44rem] border-collapse text-sm">
							<thead>
								<tr class="border-b">
									<th class="px-4 py-3 text-left text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">Purpose</th>
									{#each crosstab.contexts as context (context)}
										<th class="px-2 py-3 text-center text-xs font-medium text-muted-foreground">{codeName(crosstab.taxonomy, context)}</th>
									{/each}
									<th class="px-4 py-3 text-right text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">Files</th>
								</tr>
							</thead>
							<tbody>
								{#each crosstab.rows as row (row.group)}
									<tr class="border-b last:border-b-0">
										<td class="px-4 py-2 whitespace-nowrap text-foreground">
											<span class="text-muted-foreground tabular-nums">{row.group}</span>
											{groupName(results.taxonomyId, row.group)}
										</td>
										{#each row.shares as share, i (crosstab.contexts[i])}
											<td class="p-1">
												<span
													class={['block rounded-md py-1.5 text-center text-xs font-medium tabular-nums', share > 0.45 ? 'text-background' : 'text-foreground']}
													style:background-color="color-mix(in oklab, var(--data) {Math.round(share * 85)}%, transparent)"
												>
													{(share * 100).toFixed(0)}%
												</span>
											</td>
										{/each}
										<td class="px-4 py-2 text-right text-muted-foreground tabular-nums">{row.total.toLocaleString()}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{/if}

			{#if results.comparison}
				{@const c = results.comparison}
				<section class="flex flex-col gap-4">
					<div class="flex flex-col gap-1.5">
						<h2 class="text-xl font-bold tracking-[-0.02em]">Compared with the previous run</h2>
						<p class="max-w-3xl text-sm text-muted-foreground">
							{c.overlap.toLocaleString()} skills labeled by both {c.previousRunId} ({c.previousTaxonomyId}) and this run ({results.taxonomyId}).
							{#if c.previousTaxonomyId === results.taxonomyId}
								Same codebook and prompt, so every disagreement is run-to-run noise.
							{:else}
								Changes mix the new codebook with run-to-run noise.
							{/if}
						</p>
					</div>
					<div class="grid gap-4 md:grid-cols-[minmax(0,16rem)_1fr]">
						<div class="flex flex-col divide-y rounded-2xl border bg-card">
							<div class="flex flex-col gap-0.5 p-5">
								<span class="text-[13px] text-muted-foreground">Same code</span>
								<span class="font-heading text-2xl font-bold tracking-[-0.03em] text-foreground-emphasis tabular-nums">{((c.sameCode / c.overlap) * 100).toFixed(1)}%</span>
								<span class="text-xs text-muted-foreground">Cohen's κ {c.kappaCode.toFixed(2)}</span>
							</div>
							<div class="flex flex-col gap-0.5 p-5">
								<span class="text-[13px] text-muted-foreground">Same top-level group</span>
								<span class="font-heading text-2xl font-bold tracking-[-0.03em] text-foreground-emphasis tabular-nums">{((c.sameGroup / c.overlap) * 100).toFixed(1)}%</span>
								<span class="text-xs text-muted-foreground">Cohen's κ {c.kappaGroup.toFixed(2)}</span>
							</div>
							<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 p-5 text-xs">
								{#each c.stabilityByConfidence as s (s.key)}
									<dt class="text-muted-foreground">{s.key} confidence kept</dt>
									<dd class="text-right font-medium text-foreground-emphasis tabular-nums">{((s.same / s.n) * 100).toFixed(0)}%</dd>
								{/each}
							</dl>
						</div>
						<Card.Root>
							<Card.Header>
								<Card.Title>Most frequent changes</Card.Title>
								<Card.Description>Previous code → new code</Card.Description>
							</Card.Header>
							<Card.Content class="max-h-80 overflow-y-auto">
								<BarList
									compact
									bars={c.changes.map((x) => ({
										key: `${x.from}-${x.to}`,
										label: `${codeName(c.previousTaxonomyId, x.from)} → ${codeName(results.taxonomyId, x.to)}`,
										hint: `${x.from}→${x.to}`,
										value: x.n
									}))}
									total={c.overlap}
								/>
							</Card.Content>
						</Card.Root>
					</div>
				</section>
			{/if}

			<section class="flex flex-col gap-4">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Facets</h2>
				<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{#each Object.entries(facetTitles) as [name, title] (name)}
						{#if results.facets[name]?.length}
							<Card.Root size="sm">
								<Card.Header><Card.Title>{title}</Card.Title></Card.Header>
								<Card.Content><BarList compact bars={toBars(results.facets[name].slice(0, 8))} total={results.labeled} /></Card.Content>
							</Card.Root>
						{/if}
					{/each}
					<Card.Root size="sm">
						<Card.Header>
							<Card.Title>Side effects</Card.Title>
							<Card.Description>Following the skill would make the agent…</Card.Description>
						</Card.Header>
						<Card.Content><BarList compact bars={toBars(results.sideEffects)} total={results.labeled} /></Card.Content>
					</Card.Root>
				</div>
			</section>

			<section class="grid gap-4 lg:grid-cols-2">
				<Card.Root>
					<Card.Header>
						<Card.Title>Most common tasks</Card.Title>
						<Card.Description>Normalized verb and object; the starting point for finding reinvented skills.</Card.Description>
					</Card.Header>
					<Card.Content class="max-h-[30rem] overflow-y-auto">
						<BarList compact bars={toBars(results.tasks)} total={results.labeled} />
					</Card.Content>
				</Card.Root>
				<Card.Root>
					<Card.Header>
						<Card.Title>Frequent primary and secondary pairs</Card.Title>
						<Card.Description>A frequent pair can mean one purpose split in two, or a missing code.</Card.Description>
					</Card.Header>
					<Card.Content>
						<BarList
							compact
							bars={results.secondaryPairs.map((p) => ({
								key: `${p.primary}-${p.secondary}`,
								label: `${codeName(results.taxonomyId, p.primary)} + ${codeName(results.taxonomyId, p.secondary)}`,
								hint: `${p.primary}+${p.secondary}`,
								value: p.n
							}))}
							total={results.labeled}
						/>
					</Card.Content>
				</Card.Root>
			</section>
		{/if}

		<section class="flex flex-col gap-4">
			<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Examples</h2>
				<Select.Root type="single" items={codeItems} value={shownCode} onValueChange={(value) => (exampleCode = value)}>
					<Select.Trigger class="w-full sm:w-80" aria-label="Code"><Select.Value placeholder="Pick a code" /></Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each codeItems as item (item.value)}<Select.Item value={item.value} label={item.label}>{item.label}</Select.Item>{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>
			<ul class="grid gap-3 md:grid-cols-2">
				{#if results.task === 'purpose'}
					{#each results.examples[shownCode] ?? [] as example (example.sha)}
						<li class="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5">
							<div class="flex items-start justify-between gap-3">
								<div class="flex min-w-0 flex-col gap-0.5">
									<a class="group inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground-emphasis hover:underline" href={example.url} target="_blank" rel="noreferrer">
										<span class="truncate">{example.name ?? example.sha.slice(0, 10)}</span>
										<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" />
									</a>
									<span class="truncate text-xs text-muted-foreground">{example.repo} · copied by {example.owners} owner{example.owners === 1 ? '' : 's'}</span>
								</div>
								<Badge variant="outline">{example.confidence}</Badge>
							</div>
							<p class="text-sm leading-relaxed text-foreground">{example.summary}</p>
							<div class="flex flex-wrap gap-1.5">
								<Badge variant="secondary" class="max-w-full">{example.task}</Badge>
								{#if example.secondary}<Badge variant="outline">+ {example.secondary} {codeName(results.taxonomyId, example.secondary)}</Badge>{/if}
							</div>
						</li>
					{/each}
				{:else}
					{#each results.examples[shownCode] ?? [] as example (example.repo)}
						<li class="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5">
							<div class="flex items-start justify-between gap-3">
								<div class="flex min-w-0 flex-col gap-0.5">
									<a class="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground-emphasis hover:underline" href={example.url} target="_blank" rel="noreferrer">
										<span class="truncate">{example.repo}</span>
										<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" />
									</a>
									<span class="text-xs text-muted-foreground tabular-nums">{example.stars.toLocaleString()} stars · {example.files} skill files</span>
								</div>
								<Badge variant="outline">{example.confidence}</Badge>
							</div>
							<p class="text-sm leading-relaxed text-foreground">{example.summary}</p>
						</li>
					{/each}
				{/if}
			</ul>
		</section>
	{/if}
</div>
