<script lang="ts">
	import type { Snippet } from 'svelte';

	// Title, one-line description and optional actions; every page starts with one.
	let { title, description, actions }: { title: string; description?: string; actions?: Snippet } = $props();
</script>

<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
	<div class="flex max-w-3xl flex-col gap-2">
		<h1 class="text-[1.75rem] leading-tight font-bold tracking-[-0.03em] sm:text-[2rem]">{title}</h1>
		{#if description}<p class="text-[15px] leading-relaxed text-muted-foreground">{description}</p>{/if}
	</div>
	{#if actions}<div class="flex shrink-0 flex-wrap items-center gap-2">{@render actions()}</div>{/if}
</header>
