import type { ScaleBand } from '#lib/components/ScaleChart.svelte';

/** Cohen's (1988) sizes for Cramér's V when one side has two groups; the ruler stops at 0.6. */
export const cramerBands: ScaleBand[] = [
	{ to: 0.1, label: 'Tiny' },
	{ to: 0.3, label: 'Small' },
	{ to: 0.5, label: 'Medium' },
	{ to: 0.6, label: 'Large' }
];
