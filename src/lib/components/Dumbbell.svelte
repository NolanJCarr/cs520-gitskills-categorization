<script lang="ts">
	// Two shares per row on one axis: a filled dot for the first series, a ring for the second, joined by the gap between them.
	let {
		rows,
		labels,
		max
	}: {
		/** `strong` rows get a heavier label, for the rows a note under the chart singles out. */
		rows: { key: string; label: string; a: number; b: number; strong?: boolean }[];
		labels: [string, string];
		max?: number;
	} = $props();

	const top = $derived(max ?? Math.max(...rows.flatMap((r) => [r.a, r.b])) * 1.05);
	const at = (v: number) => `${(v / top) * 100}%`;
	const percent = (v: number) => `${(v * 100).toFixed(1)}%`;
	const points = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}`;
</script>

<div class="flex flex-col gap-4">
	<ul class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
		<li class="flex items-center gap-1.5"><span class="size-2.5 rounded-full bg-data"></span>{labels[0]}</li>
		<li class="flex items-center gap-1.5"><span class="size-2.5 rounded-full border-2 border-data"></span>{labels[1]}</li>
	</ul>
	<ul class="flex flex-col gap-3">
		{#each rows as row (row.key)}
			{@const low = Math.min(row.a, row.b)}
			{@const high = Math.max(row.a, row.b)}
			<li
				class="grid gap-1 md:grid-cols-[11rem_minmax(0,1fr)_4.5rem] md:items-center md:gap-4"
				title="{labels[0]} {percent(row.a)}, {labels[1]} {percent(row.b)}"
			>
				<span class="flex min-w-0 items-baseline justify-between gap-2 text-sm">
					<span class={['min-w-0 leading-snug', row.strong ? 'font-semibold text-foreground-emphasis' : 'text-muted-foreground']}>{row.label}</span>
					<span class="shrink-0 text-xs text-muted-foreground tabular-nums md:hidden">{points(row.a - row.b)} pts</span>
				</span>
				<span class="relative h-4" role="img" aria-label="{row.label}: {labels[0]} {percent(row.a)}, {labels[1]} {percent(row.b)}">
					<span class="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2 bg-data-track"></span>
					<span class="absolute top-1/2 h-0.5 -translate-y-1/2 bg-data/40" style:left={at(low)} style:right="calc(100% - {at(high)})"></span>
					<span class="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-data bg-card" style:left={at(row.b)}></span>
					<span class="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-data ring-2 ring-card" style:left={at(row.a)}></span>
				</span>
				<span class="hidden text-right text-xs text-muted-foreground tabular-nums md:block">{points(row.a - row.b)} pts</span>
			</li>
		{/each}
	</ul>
</div>
