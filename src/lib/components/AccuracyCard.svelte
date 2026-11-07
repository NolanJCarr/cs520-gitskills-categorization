<script lang="ts">
	import type { Snippet } from 'svelte';
	import { accuracySummary, type ReviewSummary } from '#lib/data/index.ts';

	// One label type at a glance: how often the label was right or close, then blind agreement with the model next
	// to agreement between people, so "is the model as good as a person?" reads off two bars. The big number can come
	// from a different review than the bars (`headline`), such as the one sampled by skill files.
	let {
		review,
		headline = review,
		title,
		takeaway,
		children
	}: { review: ReviewSummary; headline?: ReviewSummary; title: string; takeaway: string; children?: Snippet } = $props();

	const summary = $derived(accuracySummary(review));
	const right = $derived(accuracySummary(headline).right);
	const unit = $derived(review.task === 'context' ? 'repositories' : 'skills');
	const rightNote = $derived(
		headline.sampling === 'file-weighted' ? `with ${unit} picked by how many skill files they hold` : right.low !== right.high ? 'depending on who judges' : ''
	);
	const range = (r: { low: number; high: number }, format: (v: number) => string) => (format(r.low) === format(r.high) ? format(r.low) : `${format(r.low)}–${format(r.high)}`);
	const percent = (v: number) => `${Math.round(v * 100)}`;
	const kappa = (v: number) => v.toFixed(2);
	const level = $derived(summary.level === 'group' ? 'top-level group' : review.task === 'context' ? 'exact kind' : 'exact code');
	const bars = $derived([
		...(summary.model ? [{ label: 'Person vs model', ...summary.model }] : []),
		...(summary.people !== null ? [{ label: 'Person vs person', low: summary.people, high: summary.people }] : [])
	]);
	const at = (v: number) => `${Math.min(Math.max(v, 0), 1) * 100}%`;
</script>

<div class="flex min-w-0 flex-col gap-5">
	<h3 class="text-base font-semibold tracking-[-0.01em]">{title}</h3>
	<div class="flex flex-col gap-1">
		<p class="font-heading text-4xl leading-none font-bold tracking-[-0.03em] text-foreground-emphasis tabular-nums">{range(right, percent)}%</p>
		<p class="text-sm text-muted-foreground">of labels right or close{rightNote ? `, ${rightNote}` : ''}</p>
	</div>
	{#if bars.length}
		<div class="flex flex-col gap-3">
			<p class="text-xs text-muted-foreground">Agreement when guessing blind on {review.reviewed} random {unit} (κ, {level})</p>
			{#each bars as bar (bar.label)}
				<div class="flex flex-col gap-1.5" role="img" aria-label="{bar.label}: κ {range(bar, kappa)}">
					<div class="flex items-baseline justify-between gap-3 text-sm">
						<span class="min-w-0 text-foreground">{bar.label}</span>
						<span class="shrink-0 font-medium text-foreground-emphasis tabular-nums">{range(bar, kappa)}</span>
					</div>
					<div class="relative h-2 overflow-hidden rounded-full bg-data-track">
						<span class="absolute inset-y-0 left-0 rounded-full bg-data" style:width={at(bar.low)}></span>
						{#if bar.high > bar.low}
							<span class="absolute inset-y-0 rounded-r-full bg-data/40" style:left={at(bar.low)} style:width="calc({at(bar.high)} - {at(bar.low)})"></span>
						{/if}
					</div>
				</div>
			{/each}
			<div class="flex justify-between text-[11px] text-muted-foreground" aria-hidden="true">
				<span>0, luck</span>
				<span>1, always agree</span>
			</div>
		</div>
	{/if}
	<p class="text-sm font-semibold text-foreground-emphasis">{takeaway}</p>
	{@render children?.()}
</div>
