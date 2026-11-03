<script lang="ts">
	import { dev } from '$app/env';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getTaxonomy, leaves } from '#lib/taxonomy/index.ts';
	import { getNextReview, liveStatus, submitReview } from '#lib/pipeline.remote.ts';
	import { codeName } from '#lib/labels.ts';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Eye from '@lucide/svelte/icons/eye';

	// Blind-first review: guess before the model's label is shown. Repositories get the exact code, skills the top-level group.

	function storedName() {
		try {
			return localStorage.getItem('reviewer') ?? '';
		} catch {
			return '';
		}
	}

	let reviewer = $state('');
	let nameDraft = $state(storedName());
	// The pipeline only exists on a developer's machine; the deployed site never connects.
	const status = dev ? liveStatus() : null;
	const first = status ? await status : null;
	const current = $derived(status ? (status.current ?? first) : ({ online: false, reason: 'deployed' } as const));
	const setId = $derived(page.url.searchParams.get('set') ?? '');
	const sets = $derived(current?.online ? current.reviewSets : []);

	const item = $derived(setId && reviewer ? await getNextReview({ setId, reviewer }) : null);
	const taxonomy = $derived(item ? getTaxonomy(item.taxonomyId) : null);
	const exactGuess = $derived(item?.task === 'context');
	const guessOptions = $derived.by(() => {
		if (!taxonomy) return [];
		if (exactGuess) return leaves(taxonomy).map((leaf) => ({ value: leaf.code, label: `${leaf.code} ${leaf.name}`, title: leaf.definition }));
		return taxonomy.groups.map((group) => ({ value: group.code, label: `${group.code}. ${group.name}`, title: group.description }));
	});

	let guess = $state('');
	let revealed = $state(false);
	let verdict = $state<'correct' | 'partial' | 'wrong' | ''>('');
	let corrected = $state('');
	let note = $state('');
	let error = $state('');
	let saving = $state(false);

	function startReviewing(event: SubmitEvent) {
		event.preventDefault();
		reviewer = nameDraft.trim();
		try {
			localStorage.setItem('reviewer', reviewer);
		} catch {
			// Private windows can block storage; the name just won't be remembered.
		}
	}

	async function save() {
		if (!item || item.done || !verdict) return;
		saving = true;
		error = '';
		try {
			await submitReview({ setId, itemId: item.itemId, reviewer, guessGroup: guess.slice(0, 1), guessCode: exactGuess ? guess : undefined, verdict, correctedCode: verdict === 'correct' ? undefined : corrected || undefined, note: note || undefined });
			guess = '';
			revealed = false;
			verdict = '';
			corrected = '';
			note = '';
			await getNextReview({ setId, reviewer }).refresh();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			saving = false;
		}
	}

	const label = $derived(item && !item.done ? item.label : null);
	const facts = $derived(
		label
			? Object.entries(label).filter(([key]) => !['primary', 'secondary', 'context', 'task_summary', 'repo_summary', 'justification'].includes(key))
			: []
	);
	const codeItems = $derived(taxonomy ? leaves(taxonomy).map((leaf) => ({ value: leaf.code, label: `${leaf.code} ${leaf.name}` })) : []);
</script>

<div class="flex flex-col gap-8">
	<PageHeader
		title="Review"
		description="Read what the model read, make a blind guess first (the top-level group for skills, the exact code for repositories), then judge the model's label. The guess is recorded before you see the answer, so agreement isn't inflated by anchoring."
	/>

	{#if current && !current.online}
		<Alert.Root>
			<CircleAlert />
			<Alert.Title>{current.reason === 'deployed' ? 'Local only' : 'Pipeline server is not running'}</Alert.Title>
			<Alert.Description>
				Review data lives in the local pipeline database{current.reason === 'deployed' ? ', so reviewing happens under npm run dev on the machine that runs the pipeline.' : '. Start it with'}
				{#if current.reason !== 'deployed'}<code>npm run pipeline</code>.{/if}
			</Alert.Description>
		</Alert.Root>
	{:else if !reviewer}
		<Card.Root class="max-w-md">
			<Card.Header><Card.Title>Who is reviewing?</Card.Title></Card.Header>
			<Card.Content>
				<form onsubmit={startReviewing}>
					<Field.Group>
						<Field.Field>
							<Field.Label for="reviewer">Your name</Field.Label>
							<Input id="reviewer" bind:value={nameDraft} placeholder="e.g. Oleg" />
						</Field.Field>
						<Button type="submit" disabled={!nameDraft.trim()}>Continue</Button>
					</Field.Group>
				</form>
			</Card.Content>
		</Card.Root>
	{:else}
		<div class="flex flex-wrap items-center gap-3">
			<Select.Root type="single" value={setId} onValueChange={(v) => goto(`?set=${v}`, { reset: false })}>
				<Select.Trigger class="w-full max-w-md"><Select.Value placeholder="Pick a review set" /></Select.Trigger>
				<Select.Content>
					<Select.Group>
						{#each sets as set (set.id)}<Select.Item value={set.id} label={set.id}>{set.id}</Select.Item>{/each}
					</Select.Group>
				</Select.Content>
			</Select.Root>
			<span class="text-sm text-muted-foreground">Reviewing as <span class="font-medium text-foreground">{reviewer}</span></span>
			<Button size="sm" variant="ghost" onclick={() => (reviewer = '')}>Change</Button>
		</div>

		{#if error}
			<Alert.Root variant="destructive"><CircleAlert /><Alert.Title>Could not save</Alert.Title><Alert.Description>{error}</Alert.Description></Alert.Root>
		{/if}

		{#if !setId}
			<p class="text-sm text-muted-foreground">Pick a review set to start.</p>
		{:else if item?.done}
			<Alert.Root><Alert.Title>All done</Alert.Title><Alert.Description>You reviewed all {item.progress.total} items in this set. Thank you!</Alert.Description></Alert.Root>
		{:else if item && taxonomy}
			<div class="flex flex-col gap-1">
				<Progress value={item.progress.done} max={item.progress.total} />
				<span class="text-xs text-muted-foreground tabular-nums">{item.progress.done} / {item.progress.total} reviewed</span>
			</div>

			<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
				<Card.Root>
					<Card.Header>
						<Card.Title>{item.name ?? item.itemId}</Card.Title>
						<Card.Description>
							{#if item.url}<a class="underline-offset-4 hover:underline" href={item.url} target="_blank" rel="noreferrer">Open on GitHub</a> ·{/if}
							exactly what the model saw
						</Card.Description>
					</Card.Header>
					<Card.Content>
						<pre class="max-h-[50vh] overflow-auto rounded-xl border bg-muted/50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap lg:max-h-[70vh]">{item.input}</pre>
					</Card.Content>
				</Card.Root>

				<div class="flex flex-col gap-4 lg:sticky lg:top-20">
					<Card.Root>
						<Card.Header>
							<Card.Title>1. Your guess</Card.Title>
							<Card.Description>Which {exactGuess ? 'code' : 'top-level group'} fits best? Pick before revealing.</Card.Description>
						</Card.Header>
						<Card.Content class="flex flex-col gap-3">
							<ToggleGroup.Root type="single" variant="outline" spacing={1} class="flex-wrap" value={guess} disabled={revealed} onValueChange={(v) => (guess = v)}>
								{#each guessOptions as option (option.value)}
									<ToggleGroup.Item value={option.value} title={option.title}>{option.label}</ToggleGroup.Item>
								{/each}
							</ToggleGroup.Root>
							{#if !revealed}
								<div><Button disabled={!guess} onclick={() => (revealed = true)}><Eye data-icon="inline-start" /> Reveal model label</Button></div>
							{/if}
						</Card.Content>
					</Card.Root>

					{#if revealed && label}
						{@const primary = String(label.primary ?? label.context)}
						{@const matches = (exactGuess ? primary : primary.slice(0, 1)) === guess}
						<Card.Root>
							<Card.Header>
								<Card.Title>2. The model's label</Card.Title>
								<Card.Description>{String(label.task_summary ?? label.repo_summary ?? '')}</Card.Description>
							</Card.Header>
							<Card.Content class="flex flex-col gap-3 text-sm">
								<div class="flex flex-wrap gap-1.5">
									<Badge>{primary} {codeName(item.taxonomyId, primary)}</Badge>
									{#if label.secondary && label.secondary !== 'none'}<Badge variant="outline">+ {String(label.secondary)} {codeName(item.taxonomyId, String(label.secondary))}</Badge>{/if}
									<Badge variant={matches ? 'secondary' : 'destructive'}>{matches ? 'matches your guess' : 'differs from your guess'}</Badge>
								</div>
								<p class="text-muted-foreground">{String(label.justification ?? '')}</p>
								<dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
									{#each facts as [key, value] (key)}
										<dt class="text-muted-foreground">{key.replaceAll('_', ' ')}</dt>
										<dd>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd>
									{/each}
								</dl>

								<Field.Group>
									<Field.Field>
										<Field.Label>Verdict on the primary code</Field.Label>
										<ToggleGroup.Root type="single" variant="segmented" value={verdict} onValueChange={(v) => (verdict = v as typeof verdict)}>
											<ToggleGroup.Item value="correct">Correct</ToggleGroup.Item>
											<ToggleGroup.Item value="partial">Partly (another code fits better)</ToggleGroup.Item>
											<ToggleGroup.Item value="wrong">Wrong</ToggleGroup.Item>
										</ToggleGroup.Root>
									</Field.Field>
									{#if verdict === 'partial' || verdict === 'wrong'}
										<Field.Field>
											<Field.Label>Better code</Field.Label>
											<Select.Root type="single" items={codeItems} value={corrected} onValueChange={(v) => (corrected = v)}>
												<Select.Trigger class="w-full"><Select.Value placeholder="Pick the code you would use" /></Select.Trigger>
												<Select.Content>
													<Select.Group>
														{#each codeItems as c (c.value)}<Select.Item value={c.value} label={c.label}>{c.label}</Select.Item>{/each}
													</Select.Group>
												</Select.Content>
											</Select.Root>
										</Field.Field>
									{/if}
									<Field.Field>
										<Field.Label for="note">Note (optional, e.g. missing category)</Field.Label>
										<Textarea id="note" bind:value={note} rows={2} />
									</Field.Field>
									<div><Button disabled={!verdict || saving} onclick={save}>Save and next</Button></div>
								</Field.Group>
							</Card.Content>
						</Card.Root>
					{/if}
				</div>
			</div>
		{/if}
	{/if}
</div>
