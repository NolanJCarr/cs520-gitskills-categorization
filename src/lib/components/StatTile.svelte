<script lang="ts">
	let { label, value, caption }: { label: string; value: string; caption?: string } = $props();
</script>

<div class="flex flex-col gap-1 rounded-2xl border bg-card p-4 sm:p-5">
	<span class="text-[13px] text-muted-foreground">{label}</span>
	<span class="font-heading text-2xl leading-tight font-bold tracking-[-0.03em] text-foreground-emphasis tabular-nums sm:text-[1.75rem]">{value}</span>
	{#if caption}<span class="text-xs text-muted-foreground">{caption}</span>{/if}
</div>
