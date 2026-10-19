<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { taxonomies } from '#lib/taxonomy/index.ts';
	import { startRun } from '#lib/pipeline.remote.ts';
	import Play from '@lucide/svelte/icons/play';

	let {
		stage,
		sampleSkills,
		sampleRepos,
		purposeRuns,
		onerror
	}: {
		stage: string;
		sampleSkills: number;
		sampleRepos: number;
		purposeRuns: { id: string; done: number }[];
		onerror: (message: string) => void;
	} = $props();

	let task = $state<'purpose' | 'context'>('purpose');
	let scope = $state<'sample' | 'all' | 'run'>('sample');
	// Only context runs can take the repositories of a purpose run.
	const effectiveScope = $derived(task === 'purpose' && scope === 'run' ? 'sample' : scope);
	let fromRun = $state('');
	const chosenFromRun = $derived(purposeRuns.some((r) => r.id === fromRun) ? fromRun : purposeRuns[0]?.id);
	let limit = $state<number | undefined>(100);
	let seed = $state(1);
	let mode = $state<'auto' | 'direct' | 'batch'>('auto');
	let effort = $state<'low' | 'medium' | 'high'>('low');
	let thinking = $state<'adaptive' | 'disabled'>('adaptive');
	let note = $state('');
	let pending = $state(false);

	const options = $derived(taxonomies.filter((t) => t.task === task).sort((a, b) => b.version - a.version));
	let taxonomyId = $state('');
	const chosenTaxonomy = $derived(options.some((t) => t.id === taxonomyId) ? taxonomyId : options[0]?.id);

	const pool = $derived(effectiveScope === 'sample' ? (task === 'purpose' ? sampleSkills : sampleRepos) : undefined);
	const items = $derived(limit && pool ? Math.min(limit, pool) : (limit ?? pool ?? 0));
	const resolvedMode = $derived(mode === 'auto' ? (items <= 500 ? 'direct' : 'batch') : mode);
	// Direct-mode cost per item measured in pilot 1 (Haiku 5.5, low effort); batches cost half.
	const estimate = $derived(items * (task === 'purpose' ? 0.00045 : 0.00035) * (resolvedMode === 'batch' ? 0.5 : 1));

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		try {
			await startRun({
				task,
				taxonomyId: chosenTaxonomy,
				scope: effectiveScope,
				fromRun: effectiveScope === 'run' ? chosenFromRun : undefined,
				limit: limit || undefined,
				seed,
				mode,
				effort,
				thinking,
				note: note || undefined
			});
			note = '';
		} catch (error) {
			onerror(error instanceof Error ? error.message : String(error));
		} finally {
			pending = false;
		}
	}
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Start a run</Card.Title>
		<Card.Description>
			Selection is a seeded random order, so the same scope, limit and seed pick the same items. Runs of 500 or fewer call the
			API directly; larger runs use the Batches API (half price, done within 24 h).
		</Card.Description>
	</Card.Header>
	<Card.Content>
		<form onsubmit={submit}>
			<Field.Group>
				<div class="grid gap-4 md:grid-cols-2">
					<Field.Field>
						<Field.Label>Task</Field.Label>
						<ToggleGroup.Root type="single" variant="segmented" value={task} onValueChange={(v) => v && (task = v as typeof task)}>
							<ToggleGroup.Item value="purpose">Skill purpose</ToggleGroup.Item>
							<ToggleGroup.Item value="context">Repository context</ToggleGroup.Item>
						</ToggleGroup.Root>
					</Field.Field>
					<Field.Field>
						<Field.Label>Taxonomy version</Field.Label>
						<Select.Root type="single" value={chosenTaxonomy} onValueChange={(v) => (taxonomyId = v)}>
							<Select.Trigger class="w-full"><Select.Value placeholder="Taxonomy" /></Select.Trigger>
							<Select.Content>
								<Select.Group>
									{#each options as t (t.id)}<Select.Item value={t.id} label={t.id}>{t.id}</Select.Item>{/each}
								</Select.Group>
							</Select.Content>
						</Select.Root>
					</Field.Field>
					<Field.Field>
						<Field.Label>Scope</Field.Label>
						<ToggleGroup.Root type="single" variant="segmented" value={effectiveScope} onValueChange={(v) => v && (scope = v as typeof scope)}>
							<ToggleGroup.Item value="sample">Pilot sample</ToggleGroup.Item>
							{#if task === 'context'}
								<ToggleGroup.Item value="run" disabled={purposeRuns.length === 0}>Repos of a purpose run</ToggleGroup.Item>
							{/if}
							<ToggleGroup.Item value="all" disabled={task === 'purpose' ? stage !== 'full' : stage === 'sample'}>Everything</ToggleGroup.Item>
						</ToggleGroup.Root>
						{#if effectiveScope === 'run'}
							<Select.Root type="single" value={chosenFromRun} onValueChange={(v) => (fromRun = v)}>
								<Select.Trigger class="w-full"><Select.Value placeholder="Purpose run" /></Select.Trigger>
								<Select.Content>
									<Select.Group>
										{#each purposeRuns as r (r.id)}<Select.Item value={r.id} label="{r.id} ({r.done} skills)">{r.id} ({r.done} skills)</Select.Item>{/each}
									</Select.Group>
								</Select.Content>
							</Select.Root>
						{/if}
						<Field.Description>
							{#if effectiveScope === 'sample'}
								{(task === 'purpose' ? sampleSkills : sampleRepos).toLocaleString()} {task === 'purpose' ? 'skills' : 'repositories'} in the sample.
							{:else if effectiveScope === 'run'}
								Every repository that holds a copy of a skill labeled in that run, so purpose and context can be crossed.
							{:else}
								All loaded items.
							{/if}
						</Field.Description>
					</Field.Field>
					<Field.Field>
						<Field.Label for="limit">Limit (empty = all in scope)</Field.Label>
						<Input id="limit" type="number" min="1" bind:value={limit} />
					</Field.Field>
					<Field.Field>
						<Field.Label>Mode</Field.Label>
						<ToggleGroup.Root type="single" variant="segmented" value={mode} onValueChange={(v) => v && (mode = v as typeof mode)}>
							<ToggleGroup.Item value="auto">Auto</ToggleGroup.Item>
							<ToggleGroup.Item value="direct">Direct</ToggleGroup.Item>
							<ToggleGroup.Item value="batch">Batch</ToggleGroup.Item>
						</ToggleGroup.Root>
					</Field.Field>
					<Field.Field>
						<Field.Label for="seed">Seed</Field.Label>
						<Input id="seed" type="number" bind:value={seed} />
					</Field.Field>
					<Field.Field>
						<Field.Label>Effort</Field.Label>
						<ToggleGroup.Root type="single" variant="segmented" value={effort} onValueChange={(v) => v && (effort = v as typeof effort)}>
							<ToggleGroup.Item value="low">Low</ToggleGroup.Item>
							<ToggleGroup.Item value="medium">Medium</ToggleGroup.Item>
							<ToggleGroup.Item value="high">High</ToggleGroup.Item>
						</ToggleGroup.Root>
					</Field.Field>
					<Field.Field>
						<Field.Label>Thinking</Field.Label>
						<ToggleGroup.Root type="single" variant="segmented" value={thinking} onValueChange={(v) => v && (thinking = v as typeof thinking)}>
							<ToggleGroup.Item value="adaptive">Adaptive</ToggleGroup.Item>
							<ToggleGroup.Item value="disabled">Off</ToggleGroup.Item>
						</ToggleGroup.Root>
					</Field.Field>
				</div>
				<Field.Field>
					<Field.Label for="note">Note (why this run)</Field.Label>
					<Input id="note" bind:value={note} placeholder="e.g. first pilot of purpose-v1" />
				</Field.Field>
				<div class="flex flex-wrap items-center gap-3">
					<Button type="submit" disabled={pending}>
						{#if pending}<Spinner data-icon="inline-start" />{:else}<Play data-icon="inline-start" />{/if}
						Start run
					</Button>
					<span class="text-sm text-muted-foreground">
						{items.toLocaleString()} items · {resolvedMode} · roughly ${estimate.toFixed(estimate < 1 ? 3 : 2)} with Haiku 5.5
					</span>
				</div>
			</Field.Group>
		</form>
	</Card.Content>
</Card.Root>
