<script lang="ts" module>
	// Bars for one series: label and value on one line over a thin track, so long labels and
	// narrow screens never fight an axis. The labels and values double as the table view.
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
		showShare = true,
		compact = false,
		wrap = false,
		scale
	}: {
		bars: Bar[];
		/** Denominator for the share column; defaults to the sum of the bars. */
		total?: number;
		format?: (value: number) => string;
		showShare?: boolean;
		compact?: boolean;
		/** Let long labels wrap instead of truncating them. */
		wrap?: boolean;
		/** Value of a full-width bar; defaults to the largest bar. Pass 1 to draw shares against 100%. */
		scale?: number;
	} = $props();

	const max = $derived(scale ?? Math.max(1, ...bars.map((bar) => bar.value)));
	const sum = $derived(total ?? bars.reduce((acc, bar) => acc + bar.value, 0));
</script>

<ul class={['flex flex-col', compact ? 'gap-2.5' : 'gap-3.5']}>
	{#each bars as bar (bar.key)}
		<li title={bar.title}>
			<div class="flex items-baseline justify-between gap-3 text-sm">
				<span class={['min-w-0 text-foreground', !wrap && 'truncate']}>
					{bar.label}
					{#if bar.hint}<span class="ml-1 text-xs text-muted-foreground tabular-nums">{bar.hint}</span>{/if}
				</span>
				<span class="flex shrink-0 items-baseline gap-2 tabular-nums">
					<span class="font-medium text-foreground-emphasis">{format(bar.value)}</span>
					{#if showShare && sum > 0}
						<span class="w-11 text-right text-xs text-muted-foreground">{((bar.value / sum) * 100).toFixed(1)}%</span>
					{/if}
				</span>
			</div>
			<div class={['mt-1.5 overflow-hidden rounded-full bg-data-track', compact ? 'h-1' : 'h-1.5']}>
				<div class="h-full rounded-full bg-data" style:width="{(bar.value / max) * 100}%"></div>
			</div>
		</li>
	{/each}
</ul>
