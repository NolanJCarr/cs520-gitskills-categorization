<script lang="ts">
	import DotGrid, { type Verdict } from '#lib/components/DotGrid.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ScaleChart, { type ScaleRow } from '#lib/components/ScaleChart.svelte';
	import { contextReview, headlinePurpose, loadResults, mainReview, reviewedTaxonomy, reviewKappa, runs, weightedReview, wilsonInterval, type ReviewSummary } from '#lib/data/index.ts';
	import { codeName } from '#lib/labels.ts';
	import { docUrl, limits } from '#lib/project.ts';

	// A merged final run has no repeat of its own, so the stability number comes from the full run under it.
	const baseRunId = headlinePurpose?.scope.startsWith('merge:') ? headlinePurpose.scope.slice(6).split('+')[0] : headlinePurpose?.id;
	const base = baseRunId ? await loadResults(baseRunId) : null;
	const comparison = base?.task === 'purpose' ? base.comparison : null;
	const promptHash = (id?: string) => runs.find((run) => run.id === id)?.promptHash;
	const repeat = comparison && promptHash(comparison.previousRunId) === promptHash(baseRunId) ? comparison : null;

	const percent = (share: number) => `${Math.round(share * 100)}%`;
	const counts = (review: ReviewSummary) => {
		const n = (key: Verdict) => review.verdicts.find((v) => v.key === key)?.n ?? 0;
		return { correct: n('correct'), partial: n('partial'), wrong: n('wrong') };
	};

	const samples = [
		mainReview && { title: 'Skill purposes', detail: `${mainReview.reviewed} random skills`, review: mainReview },
		contextReview && { title: 'Repository kinds', detail: `${contextReview.reviewed} random repositories`, review: contextReview },
		weightedReview && { title: 'The largest repositories', detail: `${weightedReview.reviewed} repositories, picked by how many skill files they hold`, review: weightedReview }
	]
		.filter((sample) => !!sample)
		.map((sample) => {
			const c = counts(sample.review);
			return { ...sample, counts: c, range: wilsonInterval(c.correct, sample.review.reviewed) };
		});

	// The file-weighted review only checked two labels, so its result reads best per label.
	const byLabel = (() => {
		if (!weightedReview) return [];
		const { verdictsByCode } = weightedReview;
		const taxonomy = reviewedTaxonomy(weightedReview);
		return [...new Set(verdictsByCode.map((v) => v.code))].map((code) => {
			const cells = verdictsByCode.filter((v) => v.code === code);
			return { name: codeName(taxonomy, code), right: cells.find((v) => v.verdict === 'correct')?.n ?? 0, n: cells.reduce((sum, v) => sum + v.n, 0) };
		});
	})();

	const purposeKappa = mainReview ? reviewKappa(mainReview) : null;
	const humans = mainReview?.agreement[0];
	const contextKappa = contextReview ? reviewKappa(contextReview) : null;
	const agreement: ScaleRow[] = [
		purposeKappa && { label: 'Purpose group: reviewer and model', value: purposeKappa.kappa, low: purposeKappa.low, high: purposeKappa.high },
		humans && { label: 'Purpose group: two reviewers', value: humans.kappa, low: humans.low, high: humans.high },
		contextKappa && { label: 'Repository kind: reviewer and model', value: contextKappa.kappa, low: contextKappa.low, high: contextKappa.high },
		repeat && { label: 'Exact purpose code: the model run twice', value: repeat.kappaCode }
	].filter((row) => !!row);
	const bands = [
		{ to: 0.4, label: 'Weak' },
		{ to: 0.6, label: 'Moderate' },
		{ to: 0.8, label: 'Substantial' },
		{ to: 1, label: 'Near perfect' }
	];
</script>

<div class="flex flex-col gap-12 sm:gap-16">
	<PageHeader
		title="How we checked it"
		description="A model (Claude Haiku 5.5) wrote every label, so people checked random samples of them. This page shows what they found, and what nobody has checked yet."
	/>

	<section class="flex flex-col gap-6">
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Were the labels right?</h2>
			<p class="text-sm leading-relaxed text-muted-foreground">
				A reviewer read each sampled skill or repository and judged the model's label: right, partly right (a close but different code) or wrong. Each dot is one label.
			</p>
		</div>
		<div class="grid gap-x-10 gap-y-8 md:grid-cols-3">
			{#each samples as sample (sample.title)}
				<div class="flex min-w-0 flex-col gap-3">
					<div class="flex flex-col gap-0.5">
						<h3 class="text-base font-semibold tracking-[-0.01em]">{sample.title}</h3>
						<p class="text-sm text-muted-foreground">{sample.detail}</p>
					</div>
					<DotGrid counts={sample.counts} />
					<p class="text-sm leading-relaxed text-foreground">
						<span class="font-semibold text-foreground-emphasis">{percent(sample.counts.correct / sample.review.reviewed)} right.</span>
						For all labels, likely between {percent(sample.range.low)} and {percent(sample.range.high)}.
						{#if sample.review === weightedReview && byLabel.length}
							{byLabel.map((l) => `${l.name}: ${l.right} of ${l.n}`).join('. ')}.
						{/if}
					</p>
				</div>
			{/each}
		</div>
		<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
			"Likely between" is a 95% range: with so few checks, the true rate for all labels could sit anywhere in it.
		</p>
	</section>

	{#if agreement.length}
		<section class="flex flex-col gap-6">
			<div class="flex max-w-3xl flex-col gap-1.5">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Did people agree without seeing the answer?</h2>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Before seeing the model's label, the reviewer wrote down their own guess, so the model's answer couldn't sway them. Agreement is measured with Cohen's κ (kappa), which takes out the agreement two people would reach by luck: 0 means no better than luck and 1 means they always agree. The line through each dot is its likely range.
				</p>
			</div>
			<div class="max-w-3xl">
				<ScaleChart rows={agreement} {bands} />
			</div>
			<p class="max-w-3xl text-sm leading-relaxed text-foreground">
				For purposes, the model agrees with a person about as well as two people agree with each other. Repository kinds are harder to guess blind, so agreement there is only moderate, even though most of those labels were judged right afterwards. Band names follow Landis and Koch (1977).
			</p>
		</section>
	{/if}

	<section class="flex flex-col gap-6">
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">What nobody has checked yet</h2>
			<p class="text-sm leading-relaxed text-muted-foreground">
				How each of these could be checked is in <a class="underline" href={docUrl('analysis.md')}>docs/analysis.md</a>.
			</p>
		</div>
		<ul class="grid gap-x-10 gap-y-5 md:grid-cols-2">
			{#each limits as limit (limit.title)}
				<li class="flex min-w-0 flex-col gap-1 border-t pt-4">
					<h3 class="text-sm font-semibold text-foreground-emphasis">{limit.title}</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">{limit.detail}</p>
				</li>
			{/each}
		</ul>
	</section>
</div>
