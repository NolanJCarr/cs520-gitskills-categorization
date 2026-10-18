<script lang="ts" module>
	// Horizontal bar chart for one series: label, bar from a shared baseline, value at the tip.
	// The labels and values double as the table view, so no separate legend is needed.
	export interface Bar {
		key: string;
		label: string;
		value: number;
		/** Optional muted text after the label, e.g. a code. */
		hint?: string;
		/** Extra detail shown on hover. */
		title?: string;
	}
</script>

<script lang="ts">
	let {
		bars,
		total,
		format = (value: number) => value.toLocaleString(),
		showShare = true
	}: {
		bars: Bar[];
		/** Denominator for the share column; defaults to the sum of the bars. */
		total?: number;
		format?: (value: number) => string;
		showShare?: boolean;
	} = $props();

	const max = $derived(Math.max(1, ...bars.map((bar) => bar.value)));
	const sum = $derived(total ?? bars.reduce((acc, bar) => acc + bar.value, 0));
</script>

<ul class="flex flex-col gap-1.5">
	{#each bars as bar (bar.key)}
		<li class="grid grid-cols-[minmax(0,14rem)_1fr_auto] items-center gap-3 text-sm" title={bar.title}>
			<span class="truncate">
				{bar.label}
				{#if bar.hint}<span class="text-muted-foreground"> {bar.hint}</span>{/if}
			</span>
			<span class="h-3 rounded-r bg-muted/40">
				<span class="block h-3 rounded-r bg-chart-1" style:width="{(bar.value / max) * 100}%"></span>
			</span>
			<span class="text-right tabular-nums">
				{format(bar.value)}
				{#if showShare && sum > 0}
					<span class="inline-block w-12 text-muted-foreground">{((bar.value / sum) * 100).toFixed(1)}%</span>
				{/if}
			</span>
		</li>
	{/each}
</ul>
