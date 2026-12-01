<script lang="ts" module>
	import type { Rq3Verdict } from '#lib/data/index.ts';

	export const verdictLabels: Record<Rq3Verdict, string> = { 'as-is': 'As is', settings: 'With settings', no: 'Not general' };
</script>

<script lang="ts">
	// One bar per task, split by the readers' verdict on each version: could one general skill replace it
	// as is, with a few settings, or not at all. Counts are printed, so the bars never carry the numbers alone.
	let { tasks, showExpected = false }: { tasks: { key: string; name: string; expected?: string; versions: number; verdicts: Record<Rq3Verdict, number> }[]; showExpected?: boolean } = $props();

	const order: Rq3Verdict[] = ['as-is', 'settings', 'no'];
	const fill: Record<Rq3Verdict, string> = { 'as-is': 'bg-data', settings: 'bg-data/45', no: 'bg-data-track ring-1 ring-inset ring-border-emphasis/60' };
</script>

<div class="flex flex-col gap-5">
	<ul class="flex flex-col gap-4">
		{#each tasks as task (task.key)}
			{@const general = task.verdicts['as-is'] + task.verdicts.settings}
			<li class="flex flex-col gap-1.5">
				<div class="flex items-baseline justify-between gap-3 text-sm">
					<span class="min-w-0 text-foreground">
						{task.name}
						{#if showExpected && task.expected}<span class="ml-1 text-xs text-muted-foreground">expected: {task.expected.toLowerCase()}</span>{/if}
					</span>
					<span class="shrink-0 font-medium text-foreground-emphasis tabular-nums">{general} of {task.versions}</span>
				</div>
				<div
					class="flex h-3 gap-[2px] overflow-hidden rounded-full"
					role="img"
					aria-label="{task.name}: {order.map((v) => `${task.verdicts[v]} ${verdictLabels[v].toLowerCase()}`).join(', ')}"
				>
					{#each order as verdict (verdict)}
						{#if task.verdicts[verdict]}
							<span class={['h-full first:rounded-l-full last:rounded-r-full', fill[verdict]]} style:width="{(task.verdicts[verdict] / task.versions) * 100}%"></span>
						{/if}
					{/each}
				</div>
				<p class="text-xs text-muted-foreground tabular-nums">{order.map((v) => `${task.verdicts[v]} ${verdictLabels[v].toLowerCase()}`).join(' · ')}</p>
			</li>
		{/each}
	</ul>
	<ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
		{#each order as verdict (verdict)}
			<li class="flex items-center gap-1.5"><span class={['inline-block h-2.5 w-4 rounded-sm', fill[verdict]]}></span>{verdictLabels[verdict]}</li>
		{/each}
	</ul>
</div>
