<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	// A left-to-right pipeline that stacks on narrow screens; the arrow turns down with it.
	let { steps }: { steps: { value: string; title: string; detail: string }[] } = $props();
</script>

<ol class="grid gap-2 lg:grid-flow-col lg:auto-cols-fr lg:gap-0">
	{#each steps as step, i (step.title)}
		<li class="flex flex-col items-stretch lg:flex-row lg:items-center">
			<div class="flex min-w-0 flex-1 flex-col gap-1 rounded-2xl border bg-card p-4 lg:h-full">
				<span class="font-heading text-2xl leading-tight font-bold tracking-[-0.03em] text-foreground-emphasis">{step.value}</span>
				<span class="text-sm font-semibold text-foreground-emphasis">{step.title}</span>
				<span class="text-sm leading-relaxed text-muted-foreground">{step.detail}</span>
			</div>
			{#if i < steps.length - 1}
				<ArrowRight class="mx-auto my-1 size-4 shrink-0 rotate-90 text-muted-foreground lg:mx-1.5 lg:my-0 lg:rotate-0" aria-hidden="true" />
			{/if}
		</li>
	{/each}
</ol>
