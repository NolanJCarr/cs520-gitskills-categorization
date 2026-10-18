<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleDot from '@lucide/svelte/icons/circle-dot';
	import Circle from '@lucide/svelte/icons/circle';
	import CircleX from '@lucide/svelte/icons/circle-x';

	let { status }: { status: string } = $props();

	const labels: Record<string, string> = {
		done: 'Done',
		active: 'In progress',
		running: 'Running',
		next: 'Next',
		later: 'Later',
		failed: 'Failed',
		cancelled: 'Cancelled'
	};
</script>

<Badge variant={status === 'done' ? 'default' : status === 'failed' ? 'destructive' : status === 'active' || status === 'running' ? 'secondary' : 'outline'}>
	{#if status === 'done'}
		<CircleCheck data-icon="inline-start" />
	{:else if status === 'active' || status === 'running'}
		<CircleDot data-icon="inline-start" />
	{:else if status === 'failed' || status === 'cancelled'}
		<CircleX data-icon="inline-start" />
	{:else}
		<Circle data-icon="inline-start" />
	{/if}
	{labels[status] ?? status}
</Badge>
