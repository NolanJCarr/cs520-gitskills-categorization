<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import AccuracyCard from '#lib/components/AccuracyCard.svelte';
	import VerdictBars from '#lib/components/VerdictBars.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { contextReview, headlineContext, loadResults, mainReview, rq1, rq2, rq3, weightedReview } from '#lib/data/index.ts';
	import { groupName } from '#lib/labels.ts';
	import { milestones, project, researchQuestions } from '#lib/project.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	const context = headlineContext ? await loadResults(headlineContext.id) : null;
	const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

	// The biggest purposes, as a share of unique skills.
	const purposes = (() => {
		if (!rq1) return [];
		const { purposeTaxonomyId, totals } = rq1;
		return [...rq1.groups]
			.sort((a, b) => b.unique - a.unique)
			.slice(0, 5)
			.map((g) => ({ key: g.group, label: groupName(purposeTaxonomyId, g.group), value: g.unique / totals.unique }));
	})();
	const top = rq1 ? [...rq1.groups].sort((a, b) => b.unique - a.unique)[0] : null;

	// Catalogs: their share of repositories against their share of skill files.
	const catalog = (() => {
		if (context?.task !== 'context') return null;
		const row = context.codes.find((c) => c.code === 'P2');
		if (!row) return null;
		const repos = context.codes.reduce((sum, c) => sum + c.n, 0);
		const files = context.codes.reduce((sum, c) => sum + c.files, 0);
		return { repos: row.n / repos, files: row.files / files };
	})();

	const copied = rq2 ? rq2.overall.copied / rq2.overall.unique : null;
	const copiedFiles = rq2 ? rq2.groups.reduce((sum, g) => sum + g.copiedFiles, 0) / rq2.groups.reduce((sum, g) => sum + g.files, 0) : null;


	// RQ3: the scaled coding when the model passed its check against our reading, else the 30 we read.
	const rq3Scale = rq3?.model?.validation.passed ? rq3.model.scale : null;
	const rq3Bars = rq3Scale
		? rq3Scale.tasks.map((t) => ({ key: t.key, name: t.name, versions: t.general.of, verdicts: t.verdicts, range: { low: t.general.low, high: t.general.high } }))
		: (rq3?.tasks ?? []);
	const rq3Share = (key: string) => {
		const t = rq3Scale?.tasks.find((t) => t.key === key);
		return t ? `${Math.round(t.general.share * 100)}%` : '';
	};

	const timelineDot: Record<string, string> = {
		done: 'bg-foreground-emphasis border-foreground-emphasis',
		active: 'bg-background border-foreground-emphasis',
		next: 'bg-background border-foreground-emphasis',
		later: 'bg-background border-border-emphasis'
	};
</script>

{#snippet finding(title: string, body: string)}
	<div class="flex max-w-xl flex-col gap-1.5">
		<h3 class="text-lg font-semibold tracking-[-0.015em]">{title}</h3>
		<p class="text-sm leading-relaxed text-muted-foreground">{body}</p>
	</div>
{/snippet}

<div class="flex flex-col gap-14 sm:gap-20">
	<section class="flex flex-col gap-5">
		<h1 class="max-w-3xl text-[2rem] leading-[1.1] font-bold tracking-[-0.035em] sm:text-[2.75rem]">{project.title}</h1>
		<p class="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">{project.summary}</p>
		<div class="flex flex-wrap gap-2">
			<Button href="/results">See the results <ArrowRight data-icon="inline-end" /></Button>
			<Button href="/process" variant="outline">How it works</Button>
			<Button href="/checks" variant="outline">How we checked it</Button>
		</div>
	</section>

	<section class="flex flex-col gap-8">
		<h2 class="text-xl font-bold tracking-[-0.02em]">What we found</h2>
		<ul class="flex flex-col divide-y border-y">
			{#if top && rq1}
				<li class="grid gap-5 py-7 md:grid-cols-2 md:gap-12">
					{@render finding(
						`${groupName(rq1.purposeTaxonomyId, top.group)} is the most common purpose.`,
						`About 1 in ${Math.round(rq1.totals.unique / top.unique)} unique skills (${percent(top.unique / rq1.totals.unique)}) helps an agent write code, and ${Math.round((top.owners / rq1.totals.owners) * 100)}% of GitHub owners with skills have at least one. These are the five biggest purposes.`
					)}
					<BarList compact bars={purposes} format={percent} showShare={false} />
				</li>
			{/if}
			{#if catalog}
				<li class="grid gap-5 py-7 md:grid-cols-2 md:gap-12">
					{@render finding(
						'A few big collections hold many of the files.',
						`Catalogs, repositories that collect skills for others to install, are only ${Math.round(catalog.repos * 100)}% of repositories by the model's count but hold ${Math.round(catalog.files * 100)}% of all skill files. Reviewers found some small catalogs the model missed, so the true share of repositories is probably a bit higher.`
					)}
					<BarList
						bars={[
							{ key: 'repos', label: 'Share of repositories', value: catalog.repos },
							{ key: 'files', label: 'Share of skill files', value: catalog.files }
						]}
						format={percent}
						showShare={false}
						scale={1}
					/>
				</li>
			{/if}
			{#if copied !== null && copiedFiles !== null}
				<li class="grid gap-5 py-7 md:grid-cols-2 md:gap-12">
					{@render finding(
						`About 1 in ${Math.round(1 / copied)} skills is copied unchanged.`,
						`${percent(copied)} of unique skills sit, byte for byte, under more than one GitHub owner, and those copies make up ${percent(copiedFiles)} of all skill files. Every purpose is copied at a similar rate.`
					)}
					<BarList
						bars={[
							{ key: 'unique', label: 'Unique skills under more than one owner', value: copied },
							{ key: 'files', label: 'Skill files that are such copies', value: copiedFiles }
						]}
						format={percent}
						showShare={false}
						scale={1}
					/>
				</li>
			{/if}
			{#if rq3}
				<li class="grid gap-5 py-7 md:grid-cols-2 md:gap-12">
					{@render finding(
						`Most versions of a common task could be one general skill.`,
						rq3Scale
							? `We asked whether different owners' versions of three common tasks could be replaced by one general skill, usually with a few settings such as the commit types or the test framework. Commit messages generalize most (${rq3Share('commit')}), code review (${rq3Share('review')}) and unit tests (${rq3Share('tests')}) less. Two of us read 30 versions, and Claude coded 600 more after matching our verdicts on those 30.`
							: `Two of us read 10 versions each of three common tasks, written by different owners, and judged whether one general skill could replace each.`
					)}
					<VerdictBars tasks={rq3Bars} />
				</li>
			{/if}
			{#if mainReview && contextReview}
				<li class="grid gap-5 py-7 md:grid-cols-2 md:gap-12">
					<div class="flex max-w-xl flex-col gap-3">
						{@render finding(
							'Most labels are right or close.',
							'People checked random labels and judged each one right, close (it fits, but another code fits better) or wrong. Before seeing the answer, each wrote down their own guess, and we measured how often that guess matched the model and how often two people matched each other. For skill purposes the two are about the same. For repositories the model misses some small ones, which hold few skill files, so the results barely change.'
						)}
						<a class="text-sm underline" href="/checks">How we checked it</a>
					</div>
					<div class="grid gap-8 sm:grid-cols-2 sm:gap-6">
						<AccuracyCard review={mainReview} title="Skill purposes" takeaway="About as good as a person." />
						<AccuracyCard review={contextReview} headline={weightedReview} title="Repository kinds" takeaway="Misses are mostly small repositories with few skill files." />
					</div>
				</li>
			{/if}
		</ul>
	</section>

	<section class="flex flex-col gap-6">
		<h2 class="text-xl font-bold tracking-[-0.02em]">Research questions</h2>
		<ol class="grid gap-x-10 gap-y-8 md:grid-cols-3">
			{#each researchQuestions as rq (rq.id)}
				<li class="flex min-w-0 flex-col gap-2">
					<div class="flex items-center justify-between gap-3">
						<span class="font-heading text-sm font-bold text-muted-foreground">{rq.id}</span>
						<StatusBadge status={rq.status} />
					</div>
					<h3 class="text-base font-semibold tracking-[-0.01em]">{rq.question}</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">{rq.answer}</p>
				</li>
			{/each}
		</ol>
	</section>

	<section class="flex flex-col gap-6">
		<h2 class="text-xl font-bold tracking-[-0.02em]">Where we are</h2>
		<ol class="grid gap-x-4 gap-y-4 sm:grid-cols-4 lg:grid-cols-8">
			{#each milestones as milestone (milestone.title)}
				<li class="flex min-w-0 gap-3 sm:flex-col sm:gap-2">
					<span class={['mt-1 size-[11px] shrink-0 rounded-full border-2 sm:mt-0', timelineDot[milestone.status]]} aria-hidden="true"></span>
					<div class="flex min-w-0 flex-col">
						<span class="text-xs text-muted-foreground tabular-nums">{milestone.date}</span>
						<span class={['text-sm leading-snug', milestone.status === 'done' ? 'text-foreground' : 'font-semibold text-foreground-emphasis']}>
							{milestone.title}<span class="sr-only">, {milestone.status === 'done' ? 'done' : milestone.status === 'next' ? 'next' : 'later'}</span>
						</span>
					</div>
				</li>
			{/each}
		</ol>
	</section>
</div>
