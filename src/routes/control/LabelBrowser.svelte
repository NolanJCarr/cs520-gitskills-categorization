<script lang="ts">
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { getTaxonomy, leaves } from '#lib/taxonomy/index.ts';
	import { getLabels } from '#lib/pipeline.remote.ts';

	// Local-only view of individual labels, to read what the model did during taxonomy iteration.
	let { runId, taxonomyId }: { runId: string; taxonomyId: string } = $props();

	let code = $state('');
	let offset = $state(0);
	const codes = $derived([
		{ value: '', label: 'All codes' },
		{ value: 'errors', label: 'Errors only' },
		...leaves(getTaxonomy(taxonomyId)).map((leaf) => ({ value: leaf.code, label: `${leaf.code} ${leaf.name}` }))
	]);
	const rows = $derived(await getLabels({ runId, code: code || undefined, offset }));
</script>

<div class="flex flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Select.Root type="single" items={codes} value={code} onValueChange={(v) => ((code = v), (offset = 0))}>
			<Select.Trigger class="w-72"><Select.Value placeholder="All codes" /></Select.Trigger>
			<Select.Content>
				<Select.Group>
					{#each codes as c (c.value)}<Select.Item value={c.value} label={c.label}>{c.label}</Select.Item>{/each}
				</Select.Group>
			</Select.Content>
		</Select.Root>
		<Button variant="outline" size="sm" disabled={offset === 0} onclick={() => (offset = Math.max(0, offset - 50))}>Previous</Button>
		<Button variant="outline" size="sm" disabled={rows.length < 50} onclick={() => (offset += 50)}>Next</Button>
		<span class="text-sm text-muted-foreground">rows {offset + 1}–{offset + rows.length}</span>
	</div>
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head>Item</Table.Head>
				<Table.Head>Code</Table.Head>
				<Table.Head>Summary and justification</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as row (row.item_id)}
				<Table.Row class="align-top">
					<Table.Cell class="max-w-56 truncate" title={row.item_id}>{row.name}</Table.Cell>
					<Table.Cell class="whitespace-nowrap">
						{#if row.error}
							<Badge variant="destructive">error</Badge>
						{:else}
							<Badge variant="secondary">{row.primary_code}</Badge>
							{#if row.secondary_code}<Badge variant="outline">{row.secondary_code}</Badge>{/if}
							<span class="text-xs text-muted-foreground">{row.confidence}</span>
						{/if}
					</Table.Cell>
					<Table.Cell class="whitespace-normal text-sm">
						{#if row.error}{row.error}{:else}{row.summary}<span class="block text-xs text-muted-foreground">{row.justification}</span>{/if}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
