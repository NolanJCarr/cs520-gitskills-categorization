<script lang="ts" module>
	export interface ScaleRow {
		label: string;
		value: number;
		/** Approximate 95% interval, drawn as a line through the dot. */
		low?: number | null;
		high?: number | null;
	}
	export interface ScaleBand {
		to: number;
		label: string;
	}
</script>

<script lang="ts">
	// Values placed on one fixed scale with named bands, so a statistic reads as "where on the ruler" instead of a bare number.
	let { rows, bands, max = 1, format = (v: number) => v.toFixed(2) }: { rows: ScaleRow[]; bands: ScaleBand[]; max?: number; format?: (v: number) => string } = $props();

	const at = (v: number) => `${(Math.min(Math.max(v, 0), max) / max) * 100}%`;
	const edges = $derived([0, ...bands.map((band) => band.to)]);
</script>

<div class="flex flex-col gap-4">
	<div class="relative flex flex-col gap-4">
		<!-- Band edges run behind every row. -->
		<div class="pointer-events-none absolute inset-0" aria-hidden="true">
			{#each edges.slice(1, -1) as edge (edge)}
				<span class="absolute top-0 bottom-0 w-px bg-border" style:left={at(edge)}></span>
			{/each}
		</div>
		{#each rows as row (row.label)}
			{@const range = row.low != null && row.high != null ? `, likely between ${format(row.low)} and ${format(row.high)}` : ''}
			<div class="relative flex flex-col gap-1.5" role="img" aria-label="{row.label}: {format(row.value)}{range}">
				<div class="flex items-baseline justify-between gap-3 text-sm">
					<span class="min-w-0 text-foreground">{row.label}</span>
					<span class="shrink-0 font-medium text-foreground-emphasis tabular-nums">{format(row.value)}</span>
				</div>
				<div class="relative h-3">
					<span class="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2 bg-border-emphasis/60"></span>
					{#if row.low != null && row.high != null}
						<span class="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-data/45" style:left={at(row.low)} style:right="calc(100% - {at(row.high)})"></span>
					{/if}
					<span class="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-data ring-2 ring-card" style:left={at(row.value)}></span>
				</div>
			</div>
		{/each}
	</div>
	<div class="relative h-4 text-[11px] text-muted-foreground tabular-nums" aria-hidden="true">
		{#each edges as edge, i (edge)}
			<span class={['absolute top-0', i === 0 ? '' : i === edges.length - 1 ? '-translate-x-full' : '-translate-x-1/2']} style:left={at(edge)}>{edge}</span>
		{/each}
	</div>
	<div class="relative -mt-3 flex text-center text-[11px] leading-tight text-muted-foreground">
		{#each bands as band, i (band.label)}
			<span class="px-0.5" style:width="{((band.to - edges[i]) / max) * 100}%">{band.label}</span>
		{/each}
	</div>
</div>
