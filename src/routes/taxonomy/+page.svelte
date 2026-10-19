<script lang="ts">
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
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

	async function copyPrompt(taxonomy: Taxonomy) {
		await navigator.clipboard.writeText(systemPrompt(taxonomy));
		copied = taxonomy.id;
		setTimeout(() => (copied = ''), 1500);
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
			{@const taxonomy = tab.list.find((t) => t.id === chosen[tab.value]) ?? tab.list[0]}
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
						<Button variant="ghost" onclick={() => copyPrompt(taxonomy)}>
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
</div>
