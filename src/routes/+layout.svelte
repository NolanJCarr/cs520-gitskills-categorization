<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { dev } from '$app/env';
	import { project } from '#lib/project.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Overview' },
		{ href: '/process', label: 'Process' },
		{ href: '/taxonomy', label: 'Taxonomy' },
		{ href: '/results', label: 'Results' },
		{ href: '/runs', label: 'Runs' }
	];
	const localLinks = [
		{ href: '/control', label: 'Control' },
		{ href: '/review', label: 'Review' }
	];

	function active(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{project.title}</title>
</svelte:head>

<div class="flex min-h-svh flex-col">
	<header class="border-b">
		<div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
			<a href="/" class="font-semibold">GitSkills categorization</a>
			<nav class="flex flex-wrap items-center gap-1 text-sm" aria-label="Main">
				{#each links as link (link.href)}
					<a
						href={link.href}
						aria-current={active(link.href) ? 'page' : undefined}
						class={['rounded-md px-2.5 py-1.5 hover:bg-muted', active(link.href) ? 'bg-muted font-medium' : 'text-muted-foreground']}
					>
						{link.label}
					</a>
				{/each}
				{#if dev}
					<span class="mx-1 h-4 w-px bg-border" aria-hidden="true"></span>
					{#each localLinks as link (link.href)}
						<a
							href={link.href}
							aria-current={active(link.href) ? 'page' : undefined}
							class={['rounded-md px-2.5 py-1.5 hover:bg-muted', active(link.href) ? 'bg-muted font-medium' : 'text-muted-foreground']}
						>
							{link.label}
						</a>
					{/each}
				{/if}
			</nav>
		</div>
	</header>

	<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
		{@render children()}
	</main>

	<footer class="border-t">
		<div class="mx-auto max-w-6xl px-4 py-4 text-xs text-muted-foreground">
			{project.course} · {project.track} · {project.team.join(', ')}
		</div>
	</footer>
</div>
