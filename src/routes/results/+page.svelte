<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { loadResults, runsWithResults, type Count } from '#lib/data/index.ts';
	import { codeName, groupBars, groupName, leafBars, metricLabels, type Metric } from '#lib/labels.ts';
	import { getTaxonomy, leaves } from '#lib/taxonomy/index.ts';
	import ChartBar from '@lucide/svelte/icons/chart-bar';

	const runId = $derived(page.url.searchParams.get('run') ?? runsWithResults[0]?.id ?? '');
	const results = $derived(runId ? await loadResults(runId) : null);
	let metric = $state<Metric>('n');
	let exampleCode = $state('');

	const runItems = runsWithResults.map((run) => ({ value: run.id, label: `${run.id} · ${run.task} · ${run.done.toLocaleString()} labeled` }));

	const facetTitles: Record<string, string> = {
		content_quality: 'Content quality',
		model: 'Model that labeled',
		skill_form: 'Form of the text',
		specificity: 'Specificity',
		invocation: 'Invocation style',
		target_agent: 'Target agent',
		language: 'Natural language',
		task_verb: 'Task verb',
		tech_stack: 'Tech stack (top)',
		tools_named: 'Tools named (top)'
	};

	const toBars = (counts: Count[]) => counts.map((c) => ({ key: c.key ?? 'none', label: (c.key ?? 'none').replaceAll('_', ' '), value: c.n }));

	// Purpose x context: share of each purpose group's skill files that sit in each repository context.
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
		return { contexts, rows };
	});

	const codes = $derived(results ? leaves(getTaxonomy(results.taxonomyId)).map((leaf) => leaf.code).filter((code) => results.examples[code]?.length) : []);
	const shownCode = $derived(codes.includes(exampleCode) ? exampleCode : (codes[0] ?? ''));
</script>

<div class="flex flex-col gap-8">
	<section class="flex flex-col gap-3">
		<h1 class="text-3xl font-semibold tracking-tight">Results</h1>
		<p class="max-w-3xl text-muted-foreground">
			Exported summaries of each classification run. Counts by unique content treat every distinct skill once; counts by file
			include every copy; owners counts distinct GitHub accounts, which keeps mass-copying aggregator repositories from
			dominating.
		</p>
	</section>

	{#if runItems.length === 0 || !results}
		<Empty.Root class="border">
			<Empty.Header>
				<Empty.Media variant="icon"><ChartBar /></Empty.Media>
				<Empty.Title>No results exported yet</Empty.Title>
				<Empty.Description>Finish a run in the local pipeline and export to see results here.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<div class="flex flex-wrap items-center gap-3">
			<Select.Root type="single" items={runItems} value={runId} onValueChange={(value) => goto(`?run=${value}`, { reset: false })}>
				<Select.Trigger class="w-full max-w-md"><Select.Value placeholder="Select a run" /></Select.Trigger>
				<Select.Content>
					<Select.Group>
						{#each runItems as item (item.value)}
							<Select.Item value={item.value} label={item.label}>{item.label}</Select.Item>
						{/each}
					</Select.Group>
				</Select.Content>
			</Select.Root>
			<ToggleGroup.Root type="single" variant="outline" value={metric} onValueChange={(value) => value && (metric = value as Metric)}>
				{#each Object.entries(metricLabels) as [value, label] (value)}
					<ToggleGroup.Item {value}>{label}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>

		<div class="flex flex-wrap gap-2 text-sm">
			<Badge variant="secondary">{results.labeled.toLocaleString()} labeled</Badge>
			{#if results.errors}<Badge variant="destructive">{results.errors} errors</Badge>{/if}
			<Badge variant="outline">{results.taxonomyId}</Badge>
			{#each results.confidence as c (c.key)}<Badge variant="outline">{c.key} confidence: {c.n.toLocaleString()}</Badge>{/each}
		</div>

		<section class="grid gap-6 lg:grid-cols-2">
			<Card.Root>
				<Card.Header>
					<Card.Title>{results.task === 'purpose' ? 'Top-level purpose' : 'Repository context'}</Card.Title>
					<Card.Description>{metricLabels[metric]}{metric === 'owners' ? ' (largest code in the group)' : ''}</Card.Description>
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
					<Card.Content class="max-h-[36rem] overflow-y-auto">
						<BarList bars={leafBars(results.taxonomyId, results.codes, metric)} showShare={metric !== 'owners'} />
					</Card.Content>
				</Card.Root>
			{/if}
		</section>

		{#if results.task === 'purpose'}
			{#if results.comparison}
				{@const c = results.comparison}
				<section class="flex flex-col gap-3">
					<h2 class="text-xl font-semibold">Compared with {c.previousRunId}</h2>
					<p class="text-sm text-muted-foreground">
						{c.overlap} skills were labeled by both runs ({c.previousTaxonomyId} then {results.taxonomyId}).
						{#if c.previousTaxonomyId === results.taxonomyId}
							Both runs used the same codebook and prompt, so every disagreement is run-to-run noise: the model's sampling can't be fixed.
						{:else}
							Code changes mix the effect of the new codebook with run-to-run noise; compare with a repeat run of the same codebook.
						{/if}
					</p>
					<div class="grid gap-4 md:grid-cols-[auto_1fr]">
						<div class="flex flex-col gap-3">
							<Card.Root size="sm">
								<Card.Header>
									<Card.Description>Same code</Card.Description>
									<Card.Title class="text-2xl tabular-nums">{((c.sameCode / c.overlap) * 100).toFixed(0)}%</Card.Title>
									<Card.Description>Cohen's κ {c.kappaCode.toFixed(2)}</Card.Description>
								</Card.Header>
							</Card.Root>
							<Card.Root size="sm">
								<Card.Header>
									<Card.Description>Same top-level group</Card.Description>
									<Card.Title class="text-2xl tabular-nums">{((c.sameGroup / c.overlap) * 100).toFixed(0)}%</Card.Title>
									<Card.Description>Cohen's κ {c.kappaGroup.toFixed(2)}</Card.Description>
								</Card.Header>
							</Card.Root>
							<div class="flex flex-col gap-1 text-xs text-muted-foreground">
								<span>Kept their code, by this run's confidence:</span>
								{#each c.stabilityByConfidence as s (s.key)}
									<span class="tabular-nums">{s.key}: {s.same} / {s.n} ({((s.same / s.n) * 100).toFixed(0)}%)</span>
								{/each}
							</div>
						</div>
						<Card.Root size="sm">
							<Card.Header>
								<Card.Title>Most frequent changes</Card.Title>
								<Card.Description>Previous code → new code</Card.Description>
							</Card.Header>
							<Card.Content class="max-h-80 overflow-y-auto">
								<BarList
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

			{#if crosstab}
				<section class="flex flex-col gap-3">
					<h2 class="text-xl font-semibold">Purpose by repository context</h2>
					<p class="text-sm text-muted-foreground">
						Share of each purpose group's skill files that live in each kind of repository (rows sum to 100%). Context labels from
						run {results.crosstab?.contextRunId}; only skills in classified repositories are counted.
					</p>
					<div class="overflow-x-auto">
						<Table.Root>
							<Table.Header>
								<Table.Row>
									<Table.Head>Purpose</Table.Head>
									{#each crosstab.contexts as context (context)}
										<Table.Head class="text-right" title={codeName(results.crosstab?.contextTaxonomyId ?? 'context-v1', context)}>{codeName(results.crosstab?.contextTaxonomyId ?? 'context-v1', context)}</Table.Head>
									{/each}
									<Table.Head class="text-right">Files</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each crosstab.rows as row (row.group)}
									<Table.Row>
										<Table.Cell>{row.group}. {groupName(results.taxonomyId, row.group)}</Table.Cell>
										{#each row.shares as share, i (crosstab.contexts[i])}
											<Table.Cell
												class="text-right tabular-nums"
												style="background: color-mix(in oklab, var(--chart-1) {Math.round(share * 70)}%, transparent)"
											>
												{(share * 100).toFixed(0)}%
											</Table.Cell>
										{/each}
										<Table.Cell class="text-right tabular-nums text-muted-foreground">{row.total.toLocaleString()}</Table.Cell>
									</Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</div>
				</section>
			{/if}

			<section class="flex flex-col gap-3">
				<h2 class="text-xl font-semibold">Facets</h2>
				<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{#each Object.entries(facetTitles) as [name, title] (name)}
						{#if results.facets[name]?.length}
							<Card.Root size="sm">
								<Card.Header><Card.Title>{title}</Card.Title></Card.Header>
								<Card.Content><BarList bars={toBars(results.facets[name].slice(0, 10))} total={results.labeled} /></Card.Content>
							</Card.Root>
						{/if}
					{/each}
					<Card.Root size="sm">
						<Card.Header>
							<Card.Title>Side effects</Card.Title>
							<Card.Description>Skills whose instructions would make the agent…</Card.Description>
						</Card.Header>
						<Card.Content><BarList bars={toBars(results.sideEffects)} total={results.labeled} /></Card.Content>
					</Card.Root>
				</div>
			</section>

			<section class="grid gap-6 lg:grid-cols-2">
				<Card.Root>
					<Card.Header>
						<Card.Title>Most common normalized tasks</Card.Title>
						<Card.Description>Verb + object written by the model; the starting point for RQ2's reinvention clusters.</Card.Description>
					</Card.Header>
					<Card.Content class="max-h-[30rem] overflow-y-auto">
						<BarList bars={toBars(results.tasks)} total={results.labeled} />
					</Card.Content>
				</Card.Root>
				<Card.Root>
					<Card.Header>
						<Card.Title>Frequent primary + secondary pairs</Card.Title>
						<Card.Description>Pairs that show up often may be one purpose split in two, or a missing code.</Card.Description>
					</Card.Header>
					<Card.Content>
						<BarList
							bars={results.secondaryPairs.map((p) => ({ key: `${p.primary}-${p.secondary}`, label: `${codeName(results.taxonomyId, p.primary)} + ${codeName(results.taxonomyId, p.secondary)}`, hint: `${p.primary}+${p.secondary}`, value: p.n }))}
							total={results.labeled}
						/>
					</Card.Content>
				</Card.Root>
			</section>
		{/if}

		<section class="flex flex-col gap-3">
			<div class="flex flex-wrap items-center gap-3">
				<h2 class="text-xl font-semibold">Examples</h2>
				<Select.Root type="single" value={shownCode} onValueChange={(value) => (exampleCode = value)}>
					<Select.Trigger class="w-full max-w-sm"><Select.Value placeholder="Pick a code" /></Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each codes as code (code)}
								<Select.Item value={code} label="{code} {codeName(results.taxonomyId, code)}">{code} {codeName(results.taxonomyId, code)}</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>
			<div class="grid gap-3 md:grid-cols-2">
				{#if results.task === 'purpose'}
					{#each results.examples[shownCode] ?? [] as example (example.sha)}
						<Card.Root size="sm">
							<Card.Header>
								<Card.Title><a class="underline-offset-4 hover:underline" href={example.url} target="_blank" rel="noreferrer">{example.name ?? example.sha.slice(0, 10)}</a></Card.Title>
								<Card.Description>{example.repo} · copied by {example.owners} owner{example.owners === 1 ? '' : 's'}</Card.Description>
							</Card.Header>
							<Card.Content class="flex flex-col gap-2 text-sm">
								<p>{example.summary}</p>
								<div class="flex flex-wrap gap-1.5">
									<Badge variant="secondary">{example.task}</Badge>
									<Badge variant="outline">{example.confidence}</Badge>
									{#if example.secondary}<Badge variant="outline">+ {example.secondary} {codeName(results.taxonomyId, example.secondary)}</Badge>{/if}
								</div>
							</Card.Content>
						</Card.Root>
					{/each}
				{:else}
					{#each results.examples[shownCode] ?? [] as example (example.repo)}
						<Card.Root size="sm">
							<Card.Header>
								<Card.Title><a class="underline-offset-4 hover:underline" href={example.url} target="_blank" rel="noreferrer">{example.repo}</a></Card.Title>
								<Card.Description>{example.stars.toLocaleString()} stars · {example.files} skill files</Card.Description>
							</Card.Header>
							<Card.Content class="flex flex-col gap-2 text-sm">
								<p>{example.summary}</p>
								<div><Badge variant="outline">{example.confidence}</Badge></div>
							</Card.Content>
						</Card.Root>
					{/each}
				{/if}
			</div>
		</section>
	{/if}
</div>
