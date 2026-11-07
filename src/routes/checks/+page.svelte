<script lang="ts">
	import AccuracyCard from '#lib/components/AccuracyCard.svelte';
	import DotGrid, { type Verdict } from '#lib/components/DotGrid.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ScaleChart, { type ScaleRow } from '#lib/components/ScaleChart.svelte';
	import { contextReview, headlinePurpose, loadResults, mainReview, reviewedTaxonomy, reviews, runs, shareRightOrClose, weightedReview, wilsonInterval, type Count, type ReviewSummary } from '#lib/data/index.ts';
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
		return { counts, total, ok: counts.correct + counts.partial, range: wilsonInterval(counts.correct + counts.partial, total) };
	};

	// The other purpose review checked skills the second labeling pass (purpose-v4) moved, which the main review never saw.
	const fixReview = reviews.find((review) => review.task === 'purpose' && review !== mainReview);

	// The file-weighted review only checked two labels, so its result also reads per label.
	const byLabel = (() => {
		if (!weightedReview) return [];
		const { verdictsByCode } = weightedReview;
		const taxonomy = reviewedTaxonomy(weightedReview);
		return [...new Set(verdictsByCode.map((v) => v.code))].map((code) => {
			const cells = verdictsByCode.filter((v) => v.code === code);
			return { name: codeName(taxonomy, code), right: cells.filter((v) => v.verdict !== 'wrong').reduce((sum, v) => sum + v.n, 0), n: cells.reduce((sum, v) => sum + v.n, 0) };
		});
	})();

	type Sample = { title: string; what: string; why: string; review: ReviewSummary };
	// Every reviewer's verdicts are shown, because the share judged right depends on who judges.
	const judged = (list: (Sample | false | undefined)[]) =>
		list.filter((sample) => !!sample).map((sample) => ({ ...sample, judges: sample.review.verdictsByReviewer.map((r) => ({ name: r.reviewer, ...tally(r.verdicts) })) }));
	const sampleGroups = [
		{
			title: 'Skill purposes',
			samples: judged([
				mainReview && { title: 'Random skills', what: `${mainReview.reviewed} skills picked at random.`, why: 'Shows how often a typical purpose label is right.', review: mainReview },
				fixReview && {
					title: 'Skills moved out of writing code',
					what: `${fixReview.reviewed} of the skills a second labeling pass moved out of writing code, picked at random.`,
					why: 'The random review found the model filed too much under writing code, such as a slide deck built with JSX, so a second pass relabeled the unsure ones. This checks those moves. The skills were unsure to begin with, so expect a lower score.',
					review: fixReview
				}
			])
		},
		{
			title: 'Repository kinds',
			samples: judged([
				contextReview && { title: 'Random repositories', what: `${contextReview.reviewed} repositories picked at random.`, why: 'Most repositories are small, so this mostly checks small ones.', review: contextReview },
				weightedReview && {
					title: 'Catalogs and personal setups, by size',
					what: `${weightedReview.reviewed} repositories labeled catalog or personal configuration. The more skill files a repository holds, the likelier it was picked.`,
					why: 'These two kinds hold most skill files, and the results count files, so this checks the labels the results lean on most. The 95% at the top of the page comes from here.',
					review: weightedReview
				}
			])
		}
	].filter((group) => group.samples.length);

	// Each reviewer against the model, then the reviewers against each other.
	const rows = (review: ReviewSummary | undefined): ScaleRow[] =>
		review
			? [
					...review.modelAgreement.map((a) => ({ label: `${a.reviewers[0]} and the model`, value: a.kappa, low: a.low, high: a.high })),
					...review.agreement.map((a) => ({ label: `${a.reviewers[0]} and ${a.reviewers[1]}`, value: a.kappa, low: a.low, high: a.high }))
				]
			: [];
	const fixRows = (fixReview?.modelAgreement ?? []).map((a) => ({ label: `${a.reviewers[0]} and the model, skills moved out of writing code`, value: a.kappa, low: a.low, high: a.high }));
	const purposeRows = [...rows(mainReview), ...fixRows, ...(repeat ? [{ label: 'The model run twice (exact code)', value: repeat.kappaCode }] : [])];
	const contextRows = rows(contextReview);
	// The repository card leads with the file-weighted review, so the random sample's range is named next to it.
	const contextVerdictRange = (() => {
		const shares = contextReview ? shareRightOrClose(contextReview).map((v) => Math.round(v * 100)) : [];
		if (!shares.length) return null;
		const [low, high] = [Math.min(...shares), Math.max(...shares)];
		return low === high ? `${low}%` : `${low}–${high}%`;
	})();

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

	{#if mainReview || contextReview}
		<section aria-label="In short" class="-mt-4 grid divide-y rounded-2xl border bg-card md:grid-cols-2 md:divide-x md:divide-y-0 sm:-mt-8">
			{#if mainReview}
				<div class="min-w-0 p-5 sm:p-6">
					<AccuracyCard review={mainReview} title="Skill purposes" takeaway="The model is about as good as a person." />
				</div>
			{/if}
			{#if contextReview}
				<div class="min-w-0 p-5 sm:p-6">
					<AccuracyCard review={contextReview} headline={weightedReview} title="Repository kinds" takeaway="Misses are mostly small repositories with few skill files." />
				</div>
			{/if}
		</section>
		<p class="-mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:-mt-10">
			Close means the label fits but the reviewer saw a code that fits better. κ (Cohen's kappa) is agreement with luck taken out. Within each card, people and the model are compared at the same level: the top-level group for skill purposes, the exact kind for repositories. {#if weightedReview && contextVerdictRange}The repository number comes from the sample picked by skill files, because the results count files; on random repositories it was {contextVerdictRange}.{/if} The rest of the page shows every reviewer, sample and range behind these numbers.
		</p>
	{/if}

	<section class="flex flex-col gap-6">
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Were the labels right?</h2>
			<p class="text-sm leading-relaxed text-muted-foreground">
				A reviewer read each sampled skill or repository and judged the model's label: right, close (it fits, but another code fits better) or wrong. Each dot is one label, and the percentages count right and close together. Where two people judged the same sample, both are shown, because the result depends on who judges.
			</p>
		</div>
		<div class="flex flex-col gap-12">
			{#each sampleGroups as group (group.title)}
				<div class="flex min-w-0 flex-col gap-5">
					<h3 class="border-b pb-2 text-base font-semibold tracking-[-0.01em]">{group.title}</h3>
					<!-- Subgrid rows keep both samples' dots level however long their text runs. -->
					<div class="grid gap-x-10 gap-y-10 sm:grid-cols-2 sm:gap-y-3 lg:gap-x-16">
						{#each group.samples as sample (sample.title)}
							<div class="flex min-w-0 flex-col gap-3 sm:row-span-3 sm:grid sm:grid-rows-subgrid">
								<div class="flex flex-col gap-0.5">
									<h4 class="text-sm font-semibold text-foreground-emphasis">{sample.title}</h4>
									<p class="text-sm text-foreground">{sample.what}</p>
								</div>
								<p class="text-sm leading-relaxed text-muted-foreground">{sample.why}</p>
								<div class="flex flex-col gap-5 pt-1">
									{#each sample.judges as judge (judge.name)}
										<div class="flex flex-col gap-3">
											<DotGrid counts={judge.counts} />
											<p class="text-sm leading-relaxed text-foreground">
												<span class="font-semibold text-foreground-emphasis">{judge.name}: {percent(judge.ok / judge.total)} right or close.</span>
												Likely between {percent(judge.range.low)} and {percent(judge.range.high)} for all labels.
											</p>
										</div>
									{/each}
									{#if sample.review === weightedReview && byLabel.length}
										<p class="text-sm leading-relaxed text-muted-foreground">{byLabel.map((l) => `${l.name}: ${l.right} of ${l.n} right or close`).join('. ')}.</p>
									{/if}
								</div>
							</div>
						{/each}
					</div>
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
							On random skills, the model agrees with each person about as well as the two people agree with each other. The skills moved out of writing code were harder: their first label was unsure, which is why they were relabeled, and only {fixReview?.reviewed ?? 15} were checked, so their range is wide.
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
