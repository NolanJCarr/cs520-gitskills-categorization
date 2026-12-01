<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import Flow from '#lib/components/Flow.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { dataset, headlineContext, headlinePurpose, loadResults, reviews, totalCostUsd } from '#lib/data/index.ts';
	import { codeName, groupName } from '#lib/labels.ts';
	import { docUrl } from '#lib/project.ts';
	import { getTaxonomy, leaves } from '#lib/taxonomy/index.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	const purpose = headlinePurpose ? await loadResults(headlinePurpose.id) : null;
	const purposeCodebook = purpose ? getTaxonomy(purpose.taxonomyId) : null;
	const contextCodebook = headlineContext ? getTaxonomy(headlineContext.taxonomyId) : null;

	const compact = (n: number) => (n >= 1e6 ? `${parseFloat((n / 1e6).toFixed(2))}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
	const checked = reviews.reduce((sum, review) => sum + review.reviewed, 0);
	const groups = purposeCodebook?.groups.length ?? 0;
	const codes = purposeCodebook ? leaves(purposeCodebook).length : 0;

	const steps = [
		{ value: compact(dataset?.counts.files ?? 0), title: 'Collect', detail: `SKILL.md files on GitHub, from ${compact(dataset?.counts.repos ?? 0)} repositories in the GitSkills dataset.` },
		{ value: compact(dataset?.counts.unique ?? 0), title: 'Remove duplicates', detail: 'Unique skills. Each is labeled once, and its copies are counted later.' },
		{ value: '2 labels', title: 'Label with Claude', detail: 'What each skill is for, and what kind of repository holds it.' },
		{ value: String(checked), title: 'Check by hand', detail: "Labels a person checked, guessing first so the model's answer couldn't sway them." },
		{ value: '3 counts', title: 'Count and compare', detail: 'Each purpose counted by unique skills, by files and by owners.' }
	];

	// One real label, so the output is concrete. Only the model's own summary is shown, never the skill text.
	const example = purpose?.task === 'purpose' ? (purpose.examples['E1']?.[0] ?? Object.values(purpose.examples)[0]?.[0]) : null;
	const exampleCode = example && purpose ? Object.entries(purpose.examples).find(([, list]) => list.includes(example))?.[0] : undefined;

	const built = [
		{ title: 'Draft', detail: 'A first set of categories, drafted from prior studies of skills.' },
		{ title: 'Pilot four times', detail: 'Labeled 100 to 500 sample skills per round and fixed the categories the model confused.' },
		{ title: 'Label everything', detail: `Froze version 3 and labeled every skill and repository. All runs together cost $${Math.round(totalCostUsd)} in API fees.` },
		{ title: 'Fix what review found', detail: 'Review found one systematic mistake, so version 4 relabeled those skills, changing the code of 4.3%.' }
	];

	// RQ3 is read by hand rather than counted, so it gets its own short walk-through.
	const rq3Steps = [
		{ title: 'Pick three tasks', detail: 'Commit messages, code review and unit tests: common tasks we expected to generalize well, in between and poorly. We wrote the expectations down first.' },
		{ title: 'Draw versions at random', detail: '10 versions per task, each from a different owner, from working repositories. A seed fixes the draw, and edited copies are skipped.' },
		{ title: 'Read them twice', detail: 'Two of us agreed on a checklist per task, then each judged every version alone: could one general skill replace it, as is, with a few settings, or not at all?' },
		{ title: 'Check on 600 more', detail: 'Claude coded 200 more versions per task with the same checklist and rules, after first showing it agrees with our verdicts on the 30 we read.' }
	];

	const more = [
		{ href: docUrl('rq3.md'), label: 'The RQ3 reading protocol', external: true },
		{ href: docUrl('process.md'), label: 'Every step in detail, and the timeline', external: true },
		{ href: docUrl('analysis.md'), label: 'The full analysis plan', external: true },
		{ href: docUrl('decisions.md'), label: 'Every decision and why we made it', external: true },
		{ href: '/taxonomy', label: 'The codebooks, exactly as the model sees them', external: false },
		{ href: '/runs', label: 'Every labeling run and its settings', external: false },
		{ href: '/explore', label: 'Explore the labels of any run', external: false }
	];
</script>

<div class="flex flex-col gap-12 sm:gap-16">
	<PageHeader title="How it works" description="From millions of skill files to answers, in five steps." />

	<Flow {steps} />

	{#if example && exampleCode && purpose}
		<section class="flex flex-col gap-5">
			<div class="flex max-w-3xl flex-col gap-1.5">
				<h2 class="text-xl font-bold tracking-[-0.02em]">What one label looks like</h2>
				<p class="text-sm leading-relaxed text-muted-foreground">
					The model reads the whole skill and fills in a fixed form. Here is a real one. We publish only the model's short summary, never the skill's text, because many repositories have no license.
				</p>
			</div>
			<div class="grid overflow-hidden rounded-2xl border bg-card md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
				<div class="flex min-w-0 flex-col gap-2 border-b p-5 md:border-r md:border-b-0">
					<span class="text-xs text-muted-foreground">The skill</span>
					<a class="inline-flex min-w-0 items-center gap-1.5 font-heading text-lg font-bold text-foreground-emphasis hover:underline" href={example.url} target="_blank" rel="noreferrer">
						<span class="truncate">{example.name ?? example.sha.slice(0, 10)}</span>
						<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" />
					</a>
					<span class="truncate text-sm text-muted-foreground">{example.repo}</span>
					<span class="text-sm text-foreground">The same file sits under {example.owners} GitHub owners.</span>
				</div>
				<dl class="grid min-w-0 grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 p-5 text-sm">
					<dt class="text-muted-foreground">Purpose</dt>
					<dd class="text-foreground-emphasis">
						{groupName(purpose.taxonomyId, exampleCode.slice(0, 1))} <span class="text-muted-foreground">›</span>
						{codeName(purpose.taxonomyId, exampleCode)} <span class="text-xs text-muted-foreground">{exampleCode}</span>
					</dd>
					<dt class="text-muted-foreground">Task</dt>
					<dd><Badge variant="secondary" class="max-w-full">{example.task}</Badge></dd>
					<dt class="text-muted-foreground">Summary</dt>
					<dd class="leading-relaxed">{example.summary}</dd>
					<dt class="text-muted-foreground">Confidence</dt>
					<dd>{example.confidence}</dd>
				</dl>
			</div>
		</section>
	{/if}

	<section class="grid gap-10 md:grid-cols-2">
		{#if purposeCodebook}
			<div class="flex min-w-0 flex-col gap-3">
				<h2 class="text-xl font-bold tracking-[-0.02em]">What a skill is for</h2>
				<p class="text-sm leading-relaxed text-muted-foreground">{codes} purpose codes in {groups} groups. Each unique skill gets one.</p>
				<ul class="flex flex-wrap gap-1.5">
					{#each purposeCodebook.groups as group (group.code)}<li><Badge variant="outline">{group.name}</Badge></li>{/each}
				</ul>
			</div>
		{/if}
		{#if contextCodebook}
			<div class="flex min-w-0 flex-col gap-3">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Where it lives</h2>
				<p class="text-sm leading-relaxed text-muted-foreground">{leaves(contextCodebook).length} kinds of repository. Each repository gets one, and every skill file in it inherits it.</p>
				<ul class="flex flex-wrap gap-1.5">
					{#each leaves(contextCodebook) as kind (kind.code)}<li><Badge variant="outline">{kind.name}</Badge></li>{/each}
				</ul>
			</div>
		{/if}
	</section>

	<section class="flex flex-col gap-5">
		<h2 class="text-xl font-bold tracking-[-0.02em]">How the categories were built</h2>
		<ol class="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
			{#each built as step (step.title)}
				<li class="flex min-w-0 flex-col gap-1 border-t pt-4">
					<h3 class="text-sm font-semibold text-foreground-emphasis">{step.title}</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
				</li>
			{/each}
		</ol>
		<div class="flex flex-wrap gap-2">
			<Button href="/checks">How we checked the labels <ArrowRight data-icon="inline-end" /></Button>
		</div>
	</section>

	<section class="flex flex-col gap-5">
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">RQ3: reading versions side by side</h2>
			<p class="text-sm leading-relaxed text-muted-foreground">
				RQ1 and RQ2 count labels. RQ3 asks whether different owners' versions of the same task could be one general skill, which takes reading them.
			</p>
		</div>
		<ol class="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
			{#each rq3Steps as step (step.title)}
				<li class="flex min-w-0 flex-col gap-1 border-t pt-4">
					<h3 class="text-sm font-semibold text-foreground-emphasis">{step.title}</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
				</li>
			{/each}
		</ol>
		<div class="flex flex-wrap gap-2">
			<Button href="/results" variant="outline">See the RQ3 results <ArrowRight data-icon="inline-end" /></Button>
		</div>
	</section>

	<section class="flex flex-col gap-4">
		<h2 class="text-xl font-bold tracking-[-0.02em]">More detail</h2>
		<ul class="flex flex-col divide-y rounded-2xl border bg-card">
			{#each more as link (link.href)}
				<li>
					<a class="flex items-center justify-between gap-3 px-5 py-3.5 text-sm text-foreground hover:bg-accent/60" href={link.href} target={link.external ? '_blank' : undefined} rel={link.external ? 'noreferrer' : undefined}>
						<span class="min-w-0">{link.label}</span>
						{#if link.external}<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" />{:else}<ArrowRight class="size-3.5 shrink-0 text-muted-foreground" />{/if}
					</a>
				</li>
			{/each}
		</ul>
		<p class="max-w-3xl text-xs leading-relaxed [overflow-wrap:anywhere] text-muted-foreground">
			Dataset: GitSkills, Destefanis et al., MSR 2027 (arXiv 2608.10906){dataset?.revision ? `, revision ${dataset.revision}` : ''}. Claude models label the data, and the pipeline and this site were built with help from Claude Code, disclosed per the course policy.
		</p>
	</section>
</div>
