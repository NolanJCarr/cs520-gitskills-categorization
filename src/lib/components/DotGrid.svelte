<script lang="ts" module>
	/** One dot per reviewed label: filled for right, half-filled for close (it fits, but another code fits better), an empty ring for wrong. */
	export type Verdict = 'correct' | 'partial' | 'wrong';
</script>

<script lang="ts">
	let { counts }: { counts: Record<Verdict, number> } = $props();

	const kinds: { key: Verdict; label: string }[] = [
		{ key: 'correct', label: 'Right' },
		{ key: 'partial', label: 'Close' },
		{ key: 'wrong', label: 'Wrong' }
	];
	const dots = $derived(kinds.flatMap((kind) => Array.from({ length: counts[kind.key] }, () => kind.key)));
	const summary = $derived(kinds.map((kind) => `${counts[kind.key]} ${kind.label.toLowerCase()}`).join(', '));
</script>

{#snippet dot(kind: Verdict)}
	<span class={['dot block size-3.5 rounded-full', kind]}></span>
{/snippet}

<div class="flex flex-col gap-3">
	<div class="grid w-fit grid-cols-10 gap-1" role="img" aria-label={summary}>
		{#each dots as kind, i (i)}{@render dot(kind)}{/each}
	</div>
	<ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
		{#each kinds as kind (kind.key)}
			<li class="flex items-center gap-1.5">
				{@render dot(kind.key)}
				<span>{kind.label} <span class="font-medium text-foreground-emphasis tabular-nums">{counts[kind.key]}</span></span>
			</li>
		{/each}
	</ul>
</div>

<style>
	.dot {
		border: 1.5px solid var(--data);
	}
	.correct {
		background: var(--data);
	}
	.partial {
		background: linear-gradient(90deg, var(--data) 50%, transparent 50%);
	}
</style>
