<script lang="ts">
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { dataset } from '#lib/data/index.ts';
	import { outputSchema, systemPrompt, taxonomies, type Taxonomy } from '#lib/taxonomy/index.ts';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Copy from '@lucide/svelte/icons/copy';

	const byTask = (task: Taxonomy['task']) => taxonomies.filter((t) => t.task === task).sort((a, b) => b.version - a.version);
	const tabs = [
		{ value: 'purpose', label: 'Skill purpose', list: byTask('purpose'), intro: 'What job a skill gets done when an agent uses it. One primary code per unique skill, plus an optional secondary code.' },
		{ value: 'context', label: 'Repository context', list: byTask('context'), intro: 'Why the skills exist in a repository. One code per repository, inherited by every skill file in it.' }
	];

	let chosen = $state<Record<string, string>>({});
	let copied = $state('');

	const selected = (tab: (typeof tabs)[number]) => tab.list.find((t) => t.id === chosen[tab.value]) ?? tab.list[0];
	const workflow = $derived(workflowPrompt(selected(tabs[0]), selected(tabs[1])));

	async function copy(text: string, key: string) {
		await navigator.clipboard.writeText(text);
		copied = key;
		setTimeout(() => (copied = ''), 1500);
	}

	/** Everything another model needs to repeat the categorization, with the codebooks chosen in the tabs. */
	function workflowPrompt(purpose: Taxonomy, context: Taxonomy): string {
		const n = (value: number | undefined, fallback: string) => value?.toLocaleString('en-US') ?? fallback;
		const counts = dataset?.counts;
		const schema = (taxonomy: Taxonomy) => '```json\n' + JSON.stringify(outputSchema(taxonomy), null, 2) + '\n```';
		return `You're helping a CS 520 (UMass) team with the MSR 2027 Mining Challenge on the GitSkills dataset (Destefanis et al., arXiv 2608.10906, Zenodo 10.5281/zenodo.21875637): ${n(counts?.files, '3.8M')} SKILL.md agent-skill files from ${n(counts?.repos, '282k')} GitHub repositories, ${n(counts?.unique, '1.88M')} unique contents. Developers copy skills between repositories by hand, since there is no package manager.

Research questions: RQ1, what do developers codify in skills (purpose and repository context)? RQ2, how much does each purpose appear as exact copies across GitHub owners? RQ3, for selected common tasks, could the different versions be generalized?

Your job is to repeat our categorization so the results can be compared with ours.

1. Purpose: classify each unique skill text on its own with the purpose instructions below, returning JSON that matches the purpose schema. For long files, show the first 12,000 characters, the last 2,000, and the headings in between.
2. Context: classify each repository once from a profile (name, description, stars, topics, template and archived flags, the paths of its skill files, and the first 8,000 characters of its README) with the context instructions below. Every skill file inherits its repository's code.
3. Start with a seeded pilot of a few hundred skills from the authors' 13,000-item uniform sample. Before scaling up, check the share of residual and low-confidence labels, have a person blindly review a random sample (guess the top-level group before seeing the label, then judge the label), and repeat the run to measure agreement with Cohen's kappa.
4. Record the model, codebook versions (${purpose.id}, ${context.id}), settings, seed and selected items for every run.
5. Report counts per code by unique content, by file (counting copies) and by distinct owner, plus the purpose-by-context table.
6. Do not publish raw skill texts, since many repositories have no license. Share only counts, metadata and short summaries.

# Purpose instructions (${purpose.id})

${systemPrompt(purpose)}

# Purpose output schema

${schema(purpose)}

# Context instructions (${context.id})

${systemPrompt(context)}

# Context output schema

${schema(context)}`;
	}
</script>

<div class="flex flex-col gap-8 sm:gap-10">
	<PageHeader
		title="Taxonomy"
		description="The codebooks the classifier applies, exactly as the model sees them. Each change creates a new version, and every run records which version and prompt it used."
	/>

	<Tabs.Root value="purpose" class="gap-6">
		<Tabs.List>
			{#each tabs as tab (tab.value)}<Tabs.Trigger value={tab.value}>{tab.label}</Tabs.Trigger>{/each}
		</Tabs.List>
		{#each tabs as tab (tab.value)}
			{@const taxonomy = selected(tab)}
			{@const items = tab.list.map((t) => ({ value: t.id, label: `${t.id}${t === tab.list[0] ? ' (latest)' : ''}` }))}
			<Tabs.Content value={tab.value} class="flex flex-col gap-6">
				<div class="flex flex-col gap-4 rounded-2xl border bg-muted/40 p-5 md:flex-row md:items-start md:justify-between md:gap-8">
					<div class="flex max-w-3xl flex-col gap-2">
						<p class="text-sm text-foreground">{tab.intro}</p>
						<p class="text-sm leading-relaxed text-muted-foreground">{taxonomy.changelog}</p>
					</div>
					<div class="flex shrink-0 flex-col gap-2 md:items-end">
						<Select.Root type="single" {items} value={taxonomy.id} onValueChange={(v) => (chosen[tab.value] = v)}>
							<Select.Trigger class="w-full md:w-52" aria-label="Version"><Select.Value /></Select.Trigger>
							<Select.Content>
								<Select.Group>
									{#each items as item (item.value)}<Select.Item value={item.value} label={item.label}>{item.label}</Select.Item>{/each}
								</Select.Group>
							</Select.Content>
						</Select.Root>
						<span class="text-xs text-muted-foreground tabular-nums">
							{taxonomy.groups.length} groups · {taxonomy.groups.reduce((n, g) => n + g.leaves.length, 0)} codes · {taxonomy.createdAt}
						</span>
					</div>
				</div>

				<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{#each taxonomy.groups as group (group.code)}
						<section class="flex flex-col gap-4 rounded-2xl border bg-card p-5">
							<header class="flex items-start justify-between gap-3">
								<div class="flex flex-col gap-0.5">
									<h2 class="text-base font-semibold tracking-[-0.01em]">
										<span class="text-muted-foreground">{group.code}</span>
										{group.name}
									</h2>
									<p class="text-xs text-muted-foreground">{group.description}</p>
								</div>
								<Badge variant="secondary">{group.leaves.length}</Badge>
							</header>
							<dl class="flex flex-col gap-3 text-sm">
								{#each group.leaves as leaf (leaf.code)}
									<div class="flex flex-col gap-0.5">
										<dt class="font-medium text-foreground-emphasis">
											<span class="mr-1 text-xs text-muted-foreground tabular-nums">{leaf.code}</span>{leaf.name}
										</dt>
										<dd class="leading-relaxed text-muted-foreground">
											{leaf.definition}
											{#if leaf.includes}<span class="block text-xs">Typical: {leaf.includes}</span>{/if}
											{#if leaf.excludes}<span class="block text-xs">Not: {leaf.excludes}</span>{/if}
										</dd>
									</div>
								{/each}
							</dl>
						</section>
					{/each}
				</div>

				<section class="flex flex-col gap-3 rounded-2xl border bg-card p-5">
					<h2 class="text-base font-semibold tracking-[-0.01em]">Tie-breaking rules</h2>
					<ol class="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
						{#each taxonomy.precedence as rule (rule)}<li>{rule}</li>{/each}
					</ol>
				</section>

				<Collapsible.Root class="flex flex-col gap-3">
					<div class="flex flex-wrap items-center gap-2">
						<Collapsible.Trigger>
							{#snippet child({ props })}
								<Button variant="outline" {...props}>System prompt and output schema <ChevronDown data-icon="inline-end" /></Button>
							{/snippet}
						</Collapsible.Trigger>
						<Button variant="ghost" onclick={() => copy(systemPrompt(taxonomy), taxonomy.id)}>
							{#if copied === taxonomy.id}<Check data-icon="inline-start" /> Copied{:else}<Copy data-icon="inline-start" /> Copy prompt{/if}
						</Button>
					</div>
					<Collapsible.Content class="flex flex-col gap-3">
						<pre class="max-h-[32rem] overflow-auto rounded-2xl border bg-muted/50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">{systemPrompt(taxonomy)}</pre>
						<pre class="max-h-[24rem] overflow-auto rounded-2xl border bg-muted/50 p-4 font-mono text-xs leading-relaxed">{JSON.stringify(outputSchema(taxonomy), null, 2)}</pre>
					</Collapsible.Content>
				</Collapsible.Root>
			</Tabs.Content>
		{/each}
	</Tabs.Root>

	<section class="flex flex-col gap-4 rounded-2xl border bg-card p-5">
		<div class="flex flex-col gap-1.5">
			<h2 class="text-base font-semibold tracking-[-0.01em]">Run it with another model</h2>
			<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
				One prompt with the project context, the steps we followed, and both codebooks with their output schemas ({workflow.length.toLocaleString()} characters). It uses the versions picked above:
				<span class="text-foreground">{selected(tabs[0]).id}</span> and <span class="text-foreground">{selected(tabs[1]).id}</span>.
			</p>
		</div>
		<Collapsible.Root class="flex flex-col gap-3">
			<div class="flex flex-wrap items-center gap-2">
				<Collapsible.Trigger>
					{#snippet child({ props })}
						<Button variant="outline" {...props}>Show prompt <ChevronDown data-icon="inline-end" /></Button>
					{/snippet}
				</Collapsible.Trigger>
				<Button onclick={() => copy(workflow, 'workflow')}>
					{#if copied === 'workflow'}<Check data-icon="inline-start" /> Copied{:else}<Copy data-icon="inline-start" /> Copy workflow prompt{/if}
				</Button>
			</div>
			<Collapsible.Content>
				<pre class="max-h-[32rem] overflow-auto rounded-2xl border bg-muted/50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">{workflow}</pre>
			</Collapsible.Content>
		</Collapsible.Root>
	</section>
</div>
