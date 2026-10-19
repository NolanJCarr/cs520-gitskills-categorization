<script lang="ts">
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

	// A dot plus a word, so state never depends on colour alone.
	const dot = $derived(
		status === 'done'
			? 'bg-success-foreground'
			: status === 'active' || status === 'running'
				? 'bg-info-foreground'
				: status === 'failed'
					? 'bg-destructive'
					: 'border border-border-emphasis bg-transparent'
	);
</script>

<span class="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border bg-background px-2.5 text-xs font-medium whitespace-nowrap text-foreground">
	<span class={['size-1.5 rounded-full', dot]} aria-hidden="true"></span>
	{labels[status] ?? status}
</span>
