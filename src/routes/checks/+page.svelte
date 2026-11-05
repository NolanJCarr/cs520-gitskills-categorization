<script lang="ts">
	import DotGrid, { type Verdict } from '#lib/components/DotGrid.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ScaleChart, { type ScaleRow } from '#lib/components/ScaleChart.svelte';
	import { contextReview, headlinePurpose, loadResults, mainReview, reviewedTaxonomy, reviews, runs, weightedReview, wilsonInterval, type Count, type ReviewSummary } from '#lib/data/index.ts';
	import { codeName } from '#lib/labels.ts';
	import { docUrl, limits } from '#lib/project.ts';

	// A merged final run has no repeat of its own, so the stability number comes from the full run under it.
	const baseRunId = headlinePurpose?.scope.startsWith('merge:') ? headlinePurpose.scope.slice(6).split('+')[0] : headlinePurpose?.id;
	const base = baseRunId ? await loadResults(baseRunId) : null;
	const comparison = base?.task === 'purpose' ? base.comparison : null;
	const promptHash = (id?: string) => runs.find((run) => run.id === id)?.promptHash;
	const repeat = comparison && promptHash(comparison.previousRunId) === promptHash(baseRunId) ? comparison : null;

	const percent = (share: number) => `${Math.round(share * 100)}%`;
	const tally = (verdicts: Count[]) => {
		const n = (key: Verdict) => verdicts.find((v) => v.key === key)?.n ?? 0;
		const counts = { correct: n('correct'), partial: n('partial'), wrong: n('wrong') };
		const total = counts.correct + counts.partial + counts.wrong;
		return { counts, total, range: wilsonInterval(counts.correct, total) };
	};

	// The other purpose review checked skills the purpose-v4 fix moved, the part of the final labels the main review never saw.
	const fixReview = reviews.find((review) => review.task === 'purpose' && review !== mainReview);

	// Every reviewer's verdicts are shown, because the share judged right depends on who judges.
	const samples = [
		mainReview && { title: 'Skill purposes', detail: `${mainReview.reviewed} random skills`, review: mainReview },
		fixReview && { title: 'Skills the final fix moved', detail: `${fixReview.reviewed} skills that ${reviewedTaxonomy(fixReview)} moved out of code construction`, review: fixReview },
		contextReview && { title: 'Repository kinds', detail: `${contextReview.reviewed} random repositories`, review: contextReview },
		weightedReview && { title: 'The largest repositories', detail: `${weightedReview.reviewed} repositories, picked by how many skill files they hold`, review: weightedReview }
	]
		.filter((sample) => !!sample)
		.map((sample) => ({ ...sample, judges: sample.review.verdictsByReviewer.map((r) => ({ name: r.reviewer, ...tally(r.verdicts) })) }));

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

	// Each reviewer against the model, then the reviewers against each other.
	const rows = (review: ReviewSummary | undefined): ScaleRow[] =>
		review
			? [
					...review.modelAgreement.map((a) => ({ label: `${a.reviewers[0]} and the model`, value: a.kappa, low: a.low, high: a.high })),
					...review.agreement.map((a) => ({ label: `${a.reviewers[0]} and ${a.reviewers[1]}`, value: a.kappa, low: a.low, high: a.high }))
				]
			: [];
	const fixRows = (fixReview?.modelAgreement ?? []).map((a) => ({ label: `${a.reviewers[0]} and the model, skills the fix moved`, value: a.kappa, low: a.low, high: a.high }));
	const purposeRows = [...rows(mainReview), ...fixRows, ...(repeat ? [{ label: 'The model run twice (exact code)', value: repeat.kappaCode }] : [])];
	const contextRows = rows(contextReview);
	// The one-glance verdict at the top: the spread of "right" across judges, and blind agreement with the model against agreement between people.
	const spread = (values: number[]) => {
		const low = Math.min(...values);
		const high = Math.max(...values);
		return low === high ? low.toFixed(2) : `${low.toFixed(2)}–${high.toFixed(2)}`;
	};
	const verdict = (review: ReviewSummary | undefined) => {
		if (!review) return null;
		const right = review.verdictsByReviewer.map((r) => tally(r.verdicts)).map((t) => Math.round((t.counts.correct / t.total) * 100));
		return {
			right: Math.min(...right) === Math.max(...right) ? `${right[0]}%` : `${Math.min(...right)}–${Math.max(...right)}%`,
			model: review.modelAgreement.length ? spread(review.modelAgreement.map((a) => a.kappa)) : null,
			people: review.agreement[0]?.kappa.toFixed(2) ?? null
		};
	};
	const purposeVerdict = verdict(mainReview);
	const contextVerdict = verdict(contextReview);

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

	{#if purposeVerdict || contextVerdict}
		<section aria-label="In short" class="-mt-4 grid divide-y rounded-2xl border bg-card md:grid-cols-2 md:divide-x md:divide-y-0 sm:-mt-8">
			{#if purposeVerdict}
				<div class="flex min-w-0 flex-col gap-1.5 p-5">
					<h2 class="text-base font-semibold tracking-[-0.01em]">Skill purposes: about as good as a person</h2>
					<p class="text-sm leading-relaxed text-muted-foreground">
						{purposeVerdict.right} of labels exactly right, depending on who judges.
						{#if purposeVerdict.model && purposeVerdict.people}Guessing blind, each person agrees with the model (κ {purposeVerdict.model}) about as well as the two people agree with each other (κ {purposeVerdict.people}).{/if}
					</p>
				</div>
			{/if}
			{#if contextVerdict}
				<div class="flex min-w-0 flex-col gap-1.5 p-5">
					<h2 class="text-base font-semibold tracking-[-0.01em]">Repository kinds: weaker than a person</h2>
					<p class="text-sm leading-relaxed text-muted-foreground">
						{contextVerdict.right} of labels exactly right, depending on who judges.
						{#if contextVerdict.model && contextVerdict.people}Guessing blind, the two people agree with each other (κ {contextVerdict.people}) more than with the model (κ {contextVerdict.model}).{/if}
						The misses are small repositories, so the results, which count skill files, barely change.
					</p>
				</div>
			{/if}
		</section>
	{/if}

	<section class="flex flex-col gap-6">
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Were the labels right?</h2>
			<p class="text-sm leading-relaxed text-muted-foreground">
				A reviewer read each sampled skill or repository and judged the model's label: right, partly right (a close but different code) or wrong. Each dot is one label. Where two people judged the same sample, both are shown, because the share judged right depends on who judges.
			</p>
		</div>
		<div class="grid gap-x-10 gap-y-10 md:grid-cols-2 xl:grid-cols-4">
			{#each samples as sample (sample.title)}
				<div class="flex min-w-0 flex-col gap-4">
					<div class="flex flex-col gap-0.5">
						<h3 class="text-base font-semibold tracking-[-0.01em]">{sample.title}</h3>
						<p class="text-sm text-muted-foreground">{sample.detail}</p>
					</div>
					{#each sample.judges as judge (judge.name)}
						<div class="flex flex-col gap-3">
							<DotGrid counts={judge.counts} />
							<p class="text-sm leading-relaxed text-foreground">
								<span class="font-semibold text-foreground-emphasis">{judge.name}: {percent(judge.counts.correct / judge.total)} right.</span>
								Likely between {percent(judge.range.low)} and {percent(judge.range.high)} for all labels.
							</p>
						</div>
					{/each}
					{#if sample.review === weightedReview && byLabel.length}
						<p class="text-sm leading-relaxed text-muted-foreground">{byLabel.map((l) => `${l.name}: ${l.right} of ${l.n}`).join('. ')}.</p>
					{/if}
				</div>
			{/each}
		</div>
		<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
			"Likely between" is a 95% range: with so few checks, the true rate for all labels could sit anywhere in it.
		</p>
	</section>

	{#if purposeRows.length || contextRows.length}
		<section class="flex flex-col gap-8">
			<div class="flex max-w-3xl flex-col gap-1.5">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Did people agree without seeing the answer?</h2>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Before seeing the model's label, each reviewer wrote down their own guess, so the model's answer couldn't sway them. Agreement is measured with Cohen's κ (kappa), which takes out the agreement two people would reach by luck: 0 means no better than luck and 1 means they always agree. The line through each dot is its likely range. Band names follow Landis and Koch (1977).
				</p>
			</div>
			<div class="grid gap-x-12 gap-y-10 lg:grid-cols-2">
				{#if purposeRows.length}
					<div class="flex min-w-0 flex-col gap-4">
						<h3 class="text-base font-semibold tracking-[-0.01em]">Skill purposes, top-level group</h3>
						<ScaleChart rows={purposeRows} {bands} />
						<p class="text-sm leading-relaxed text-foreground">
							On random skills, the model agrees with each person about as well as the two people agree with each other. The skills the final fix moved were harder: they were picked because the first labels were unsure, and only {fixReview?.reviewed ?? 15} were checked, so their range is wide.
						</p>
					</div>
				{/if}
				{#if contextRows.length}
					<div class="flex min-w-0 flex-col gap-4">
						<h3 class="text-base font-semibold tracking-[-0.01em]">Repository kinds, exact kind</h3>
						<ScaleChart rows={contextRows} {bands} />
						<p class="text-sm leading-relaxed text-foreground">
							Here the two people agree with each other more than either agrees with the model. All 12 repositories where they agreed with each other but not with the model hold 6 skill files or fewer: small repositories made to share a skill, teach or start a project, which the model mostly called operational projects. They hold few files, so the file counts in RQ1 barely move, but the model probably counts too few catalogs and demos among repositories.
						</p>
					</div>
				{/if}
			</div>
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
