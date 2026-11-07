<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { dev } from '$app/env';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { ModeWatcher } from 'mode-watcher';
	import { project } from '#lib/project.ts';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import PresentationIcon from '@lucide/svelte/icons/presentation';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Overview' },
		{ href: '/process', label: 'How it works' },
		{ href: '/checks', label: 'Checks' },
		{ href: '/results', label: 'Results' },
		{ href: '/taxonomy', label: 'Taxonomy' }
	];
	// Detail pages, linked from the footer and from the pages that need them.
	const moreLinks = [
		{ href: '/explore', label: 'Explore the labels' },
		{ href: '/runs', label: 'All runs' }
	];
	const localLinks = [
		{ href: '/control', label: 'Control' },
		{ href: '/review', label: 'Review' }
	];

	let menuOpen = $state(false);
	afterNavigate(() => (menuOpen = false));

	function active(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<!-- Follows the system theme until the visitor picks one. -->
<ModeWatcher />

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{project.title}</title>
</svelte:head>

{#snippet navLink(link: { href: string; label: string }, large: boolean)}
	<a
		href={link.href}
		aria-current={active(link.href) ? 'page' : undefined}
		class={[
			'rounded-md font-medium transition-colors',
			large ? 'px-3 py-2.5 text-[15px]' : 'px-2.5 py-1.5 text-sm',
			active(link.href) ? 'bg-accent text-foreground-emphasis' : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground-emphasis'
		]}
	>
		{link.label}
	</a>
{/snippet}

<div class="flex min-h-svh flex-col">
	<header class="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
		<div class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
			<a href="/" class="font-heading text-[15px] font-bold tracking-[-0.02em] text-foreground-emphasis">GitSkills categorization</a>

			<!-- The local links need more room, so the dev header collapses one breakpoint earlier. -->
			<nav class={['hidden items-center gap-0.5', dev ? 'lg:flex' : 'md:flex']} aria-label="Main">
				{#each links as link (link.href)}{@render navLink(link, false)}{/each}
				{#if dev}
					<span class="mx-2 h-4 w-px bg-border" aria-hidden="true"></span>
					{#each localLinks as link (link.href)}{@render navLink(link, false)}{/each}
				{/if}
			</nav>

			<div class="ml-auto flex items-center gap-1">
				<!-- A static file, so the browser opens it directly instead of the client router. -->
				<a href="/slides.pdf" target="_blank" rel="noopener" data-sveltekit-reload class={buttonVariants({ variant: 'ghost', size: 'sm' })}>
					<PresentationIcon data-icon="inline-start" />
					Slides
				</a>
				<ThemeToggle />
				<Sheet.Root bind:open={menuOpen}>
					<Sheet.Trigger class={[buttonVariants({ variant: 'ghost', size: 'icon' }), dev ? 'lg:hidden' : 'md:hidden']} aria-label="Open menu">
						<MenuIcon />
					</Sheet.Trigger>
					<Sheet.Content side="left" class="w-[min(20rem,85vw)] gap-0">
						<Sheet.Header class="border-b">
							<Sheet.Title class="font-heading text-[15px] font-bold tracking-[-0.02em]">GitSkills categorization</Sheet.Title>
						</Sheet.Header>
						<nav class="flex flex-col gap-0.5 p-3" aria-label="Main">
							{#each links as link (link.href)}{@render navLink(link, true)}{/each}
							<p class="mt-4 mb-1 px-3 text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">More</p>
							{#each moreLinks as link (link.href)}{@render navLink(link, true)}{/each}
							{#if dev}
								<p class="mt-4 mb-1 px-3 text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">Local tools</p>
								{#each localLinks as link (link.href)}{@render navLink(link, true)}{/each}
							{/if}
						</nav>
					</Sheet.Content>
				</Sheet.Root>
			</div>
		</div>
	</header>

	<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
		{@render children()}
	</main>

	<footer class="border-t">
		<div class="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
			<div class="flex flex-col gap-1">
				<span>{project.course} · {project.track}</span>
				<span>{project.team.join(' · ')}</span>
			</div>
			<nav class="flex gap-4" aria-label="More">
				{#each moreLinks as link (link.href)}<a class="hover:text-foreground-emphasis hover:underline" href={link.href}>{link.label}</a>{/each}
			</nav>
		</div>
	</footer>
</div>
