<script lang="ts">
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import { theme, type ThemePreference } from '#lib/theme.svelte.ts';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';

	// "menu" is the icon button in the header; "segmented" is the full control in the mobile menu.
	let { variant = 'menu' }: { variant?: 'menu' | 'segmented' } = $props();

	const options = [
		{ value: 'light', label: 'Light', icon: Sun },
		{ value: 'dark', label: 'Dark', icon: Moon },
		{ value: 'system', label: 'System', icon: Monitor }
	] as const;
</script>

{#if variant === 'menu'}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger class={buttonVariants({ variant: 'ghost', size: 'icon' })} aria-label="Change theme">
			<Sun class="dark:hidden" />
			<Moon class="hidden dark:block" />
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-36">
			<DropdownMenu.RadioGroup bind:value={() => theme.preference, (v) => theme.set(v as ThemePreference)}>
				{#each options as option (option.value)}
					<DropdownMenu.RadioItem value={option.value}>
						<option.icon />
						{option.label}
					</DropdownMenu.RadioItem>
				{/each}
			</DropdownMenu.RadioGroup>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{:else}
	<ToggleGroup.Root
		type="single"
		variant="segmented"
		class="w-full"
		aria-label="Theme"
		bind:value={() => theme.preference, (v) => v && theme.set(v as ThemePreference)}
	>
		{#each options as option (option.value)}
			<ToggleGroup.Item value={option.value} class="flex-1">
				<option.icon data-icon="inline-start" />
				{option.label}
			</ToggleGroup.Item>
		{/each}
	</ToggleGroup.Root>
{/if}
