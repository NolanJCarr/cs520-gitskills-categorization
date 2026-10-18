<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { outputSchema, systemPrompt, taxonomies, type Taxonomy } from '#lib/taxonomy/index.ts';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	const byTask = (task: Taxonomy['task']) => taxonomies.filter((t) => t.task === task).sort((a, b) => b.version - a.version);
	const tabs = [
		{ value: 'purpose', label: 'Skill purpose', list: byTask('purpose'), intro: 'What job a skill gets done when an agent uses it. One primary code per unique skill, plus an optional secondary code.' },
		{ value: 'context', label: 'Repository context', list: byTask('context'), intro: 'Why the skills exist in a repository. One code per repository, inherited by every skill file in it.' }
	];
</script>

<div class="flex flex-col gap-8">
	<section class="flex flex-col gap-3">
		<h1 class="text-3xl font-semibold tracking-tight">Taxonomy</h1>
		<p class="max-w-3xl text-muted-foreground">
			The codebooks the classifier applies, exactly as the model sees them. Each change creates a new version, and every run
			records which version and prompt it used.
		</p>
	</section>

	<Tabs.Root value="purpose">
		<Tabs.List>
			{#each tabs as tab (tab.value)}
				<Tabs.Trigger value={tab.value}>{tab.label}</Tabs.Trigger>
			{/each}
		</Tabs.List>
		{#each tabs as tab (tab.value)}
			<Tabs.Content value={tab.value} class="flex flex-col gap-8 pt-4">
				{#each tab.list as taxonomy (taxonomy.id)}
					<div class="flex flex-col gap-4">
						<div class="flex flex-wrap items-center gap-2">
							<h2 class="text-xl font-semibold">{taxonomy.id}</h2>
							<Badge variant="outline">{taxonomy.createdAt}</Badge>
							<Badge variant="secondary">{taxonomy.groups.length} groups · {taxonomy.groups.reduce((n, g) => n + g.leaves.length, 0)} codes</Badge>
						</div>
						<p class="text-sm text-muted-foreground">{tab.intro} {taxonomy.changelog}</p>

						<div class="grid gap-4 md:grid-cols-2">
							{#each taxonomy.groups as group (group.code)}
								<Card.Root>
									<Card.Header>
										<Card.Title>{group.code}. {group.name}</Card.Title>
										<Card.Description>{group.description}</Card.Description>
									</Card.Header>
									<Card.Content>
										<dl class="flex flex-col gap-3 text-sm">
											{#each group.leaves as leaf (leaf.code)}
												<div>
													<dt class="font-medium"><span class="text-muted-foreground tabular-nums">{leaf.code}</span> {leaf.name}</dt>
													<dd class="text-muted-foreground">
														{leaf.definition}
														{#if leaf.includes}<br /><span class="text-foreground">Typical:</span> {leaf.includes}{/if}
														{#if leaf.excludes}<br /><span class="text-foreground">Not:</span> {leaf.excludes}{/if}
													</dd>
												</div>
											{/each}
										</dl>
									</Card.Content>
								</Card.Root>
							{/each}
						</div>

						<Card.Root>
							<Card.Header>
								<Card.Title>Tie-breaking rules</Card.Title>
							</Card.Header>
							<Card.Content>
								<ul class="flex list-disc flex-col gap-1 pl-5 text-sm">
									{#each taxonomy.precedence as rule (rule)}<li>{rule}</li>{/each}
								</ul>
							</Card.Content>
						</Card.Root>

						<Collapsible.Root>
							<Collapsible.Trigger>
								{#snippet child({ props })}
									<Button variant="outline" {...props}>Exact system prompt and output schema <ChevronDown data-icon="inline-end" /></Button>
								{/snippet}
							</Collapsible.Trigger>
							<Collapsible.Content class="flex flex-col gap-3 pt-3">
								<pre class="max-h-[32rem] overflow-auto rounded-lg bg-muted p-4 text-xs whitespace-pre-wrap">{systemPrompt(taxonomy)}</pre>
								<pre class="max-h-[24rem] overflow-auto rounded-lg bg-muted p-4 text-xs">{JSON.stringify(outputSchema(taxonomy), null, 2)}</pre>
							</Collapsible.Content>
						</Collapsible.Root>
					</div>
				{/each}
			</Tabs.Content>
		{/each}
	</Tabs.Root>
</div>
