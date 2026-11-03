<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import StatTile from '#lib/components/StatTile.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { contextReview, headlinePurpose, loadResults, mainReview, reviewedTaxonomy, reviewKappa, reviews, runs, weightedReview, wilsonInterval } from '#lib/data/index.ts';
	import { codeName } from '#lib/labels.ts';
	import { researchQuestions, validationChecks } from '#lib/project.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	const rows = [
		{ key: 'count', label: 'What we count' },
		{ key: 'measure', label: 'What we measure' },
		{ key: 'compare', label: 'What we compare' },
		{ key: 'read', label: 'How we read it' },
		{ key: 'trust', label: 'How we check it' },
		{ key: 'soFar', label: 'So far' }
	] as const;

	// A merged final run has no repeat of its own, so the stability number comes from the full run under it.
	const baseRunId = headlinePurpose?.scope.startsWith('merge:') ? headlinePurpose.scope.slice(6).split('+')[0] : headlinePurpose?.id;
	const base = baseRunId ? await loadResults(baseRunId) : null;
	const comparison = base?.task === 'purpose' ? base.comparison : null;
	const promptHash = (id?: string) => runs.find((run) => run.id === id)?.promptHash;
	const repeat = comparison && promptHash(comparison.previousRunId) === promptHash(baseRunId) ? comparison : null;

	const percent = (share: number) => `${Math.round(share * 100)}%`;
	const verdict = (key: string) => mainReview?.verdicts.find((v) => v.key === key)?.n ?? 0;
	const kappa = mainReview ? reviewKappa(mainReview) : null;
	const correct = verdict('correct');
	const accuracy = mainReview ? wilsonInterval(correct, mainReview.reviewed) : null;
	const moved = reviews.find((review) => review.task === 'purpose' && review !== mainReview);
	const movedKappa = moved ? reviewKappa(moved) : null;
	const humans = mainReview?.agreement[0];

	const contextVerdict = (key: string) => contextReview?.verdicts.find((v) => v.key === key)?.n ?? 0;
	const contextKappa = contextReview ? reviewKappa(contextReview) : null;
	const contextCorrect = contextVerdict('correct');
	const contextAccuracy = contextReview ? wilsonInterval(contextCorrect, contextReview.reviewed) : null;

	const weightedLabels = [...new Set(weightedReview?.verdictsByCode.map((v) => v.code))].map((code) => {
		const cells = weightedReview?.verdictsByCode.filter((v) => v.code === code) ?? [];
		const count = (verdict: string) => cells.find((v) => v.verdict === verdict)?.n ?? 0;
		const n = cells.reduce((sum, v) => sum + v.n, 0);
		return { code, n, correct: count('correct'), partial: count('partial'), interval: wilsonInterval(count('correct'), n) };
	});
</script>

<div class="flex flex-col gap-12 sm:gap-16">
	<PageHeader
		title="Analysis"
		description="How the labels become answers: for each research question, what we count, what we compare and how we read the result, followed by how far the model's output can be trusted."
	>
		{#snippet actions()}
			<Button href="#validation" variant="outline">Validation</Button>
			<Button href="/results">See the results <ArrowRight data-icon="inline-end" /></Button>
		{/snippet}
	</PageHeader>

	<section class="flex flex-col gap-5">
		<h2 class="text-xl font-bold tracking-[-0.02em]">From labels to answers</h2>
		<div class="flex flex-col gap-4">
			{#each researchQuestions as rq (rq.id)}
				<Card.Root>
					<Card.Header>
						<Card.Title>{rq.id}: {rq.title}</Card.Title>
						<Card.Description>{rq.question}</Card.Description>
						<Card.Action><StatusBadge status={rq.status} /></Card.Action>
					</Card.Header>
					<Card.Content>
						<dl class="flex flex-col divide-y text-sm">
							{#each rows as row (row.key)}
								<div class="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
									<dt class="text-muted-foreground">{row.label}</dt>
									<dd class="leading-relaxed">{rq.analysis[row.key]}</dd>
								</div>
							{/each}
							{#if rq.analysis.definitions}
								<div class="grid gap-1 py-3 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
									<dt class="text-muted-foreground">Draft definitions</dt>
									<dd>
										<ul class="flex flex-col gap-1.5 leading-relaxed">
											{#each rq.analysis.definitions as definition (definition.term)}
												<li><span class="font-medium text-foreground-emphasis">{definition.term}:</span> {definition.meaning}</li>
											{/each}
										</ul>
									</dd>
								</div>
							{/if}
						</dl>
					</Card.Content>
				</Card.Root>
			{/each}
		</div>
	</section>

	<section id="validation" class="flex scroll-mt-20 flex-col gap-5">
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Validation</h2>
			<p class="text-sm leading-relaxed text-muted-foreground">
				What we have checked about the model's output, and what we haven't. Cohen's κ is agreement corrected for chance: 0 is what chance would give and 1 is perfect.
			</p>
		</div>

		<h3 class="text-base font-semibold tracking-[-0.01em]">Purpose labels</h3>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{#if mainReview && kappa}
				<StatTile
					label="Human vs model"
					value="κ {kappa.kappa.toFixed(2)}"
					caption="Top-level group, approx. 95% interval {kappa.low.toFixed(2)}–{kappa.high.toFixed(2)}. Blind guesses on {mainReview.reviewed} {reviewedTaxonomy(mainReview)} labels."
				/>
			{/if}
			{#if mainReview && accuracy}
				<StatTile
					label="Exact code accuracy"
					value={percent(correct / mainReview.reviewed)}
					caption="95% interval {percent(accuracy.low)}–{percent(accuracy.high)}; {percent((correct + verdict('partial')) / mainReview.reviewed)} exact or partly right. Judged after seeing the label."
				/>
			{/if}
			{#if repeat}
				<StatTile
					label="Repeat model runs"
					value="κ {repeat.kappaCode.toFixed(2)}"
					caption="{percent(repeat.sameCode / repeat.overlap)} same code on {repeat.overlap} skills with the same prompt. This is consistency, not correctness."
				/>
			{/if}
			{#if mainReview && humans}
				<StatTile
					label="Human vs human"
					value="κ {humans.kappa.toFixed(2)}"
					caption="Top-level group, approx. 95% interval {humans.low.toFixed(2)}–{humans.high.toFixed(2)}, which is wide at this size. Two reviewers' blind guesses on {humans.items} {reviewedTaxonomy(mainReview)} labels."
				/>
			{:else}
				<StatTile label="Human vs human" value="Not yet" caption="Every review so far is by one person." />
			{/if}
		</div>

		{#if moved && movedKappa}
			<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
				A separate blind review of {moved.reviewed} skills that {reviewedTaxonomy(moved)} moved out of code construction matched the model's group on {percent(moved.guessAgreement)} of them (κ {movedKappa.kappa.toFixed(2)}, approx. 95% interval {movedKappa.low.toFixed(2)}–{movedKappa.high.toFixed(2)}). These are harder skills than average, and the sample is small.
			</p>
		{/if}

		{#if contextReview && contextKappa && contextAccuracy}
			<h3 class="mt-3 text-base font-semibold tracking-[-0.01em]">Repository labels</h3>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<StatTile
					label="Human vs model"
					value="κ {contextKappa.kappa.toFixed(2)}"
					caption="Exact code, approx. 95% interval {contextKappa.low.toFixed(2)}–{contextKappa.high.toFixed(2)}, which is wide at this size. Blind guesses on {contextReview.reviewed} {reviewedTaxonomy(contextReview)} labels."
				/>
				<StatTile
					label="Exact code accuracy"
					value={percent(contextCorrect / contextReview.reviewed)}
					caption="95% interval {percent(contextAccuracy.low)}–{percent(contextAccuracy.high)}; {percent((contextCorrect + contextVerdict('partial')) / contextReview.reviewed)} exact or partly right. Judged after seeing the label."
				/>
			</div>
		{/if}

		{#if weightedReview && weightedLabels.length}
			<div class="mt-3 flex max-w-3xl flex-col gap-1.5">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Labels that hold the most files</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					A separate review picked repositories by skill file count, so large ones count more. It shows how far these labels can be trusted for file counts. It says nothing about repositories the model gave a different label, and these figures are not overall accuracy.
				</p>
			</div>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{#each weightedLabels as label (label.code)}
					<StatTile
						label="{label.code} {codeName(reviewedTaxonomy(weightedReview), label.code)}"
						value={percent(label.correct / label.n)}
						caption="Exact code correct on {label.correct} of {label.n}, approx. 95% interval {percent(label.interval.low)}–{percent(label.interval.high)}; {percent((label.correct + label.partial) / label.n)} exact or partly right. Judged after seeing the label."
					/>
				{/each}
			</div>
		{/if}

		<h3 class="mt-3 text-base font-semibold tracking-[-0.01em]">Still to do</h3>
		<ul class="divide-y rounded-2xl border bg-card">
			{#each validationChecks as check (check.title)}
				<li class="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6">
					<div class="flex min-w-0 flex-col gap-1.5">
						<h4 class="text-sm font-semibold text-foreground-emphasis">{check.title}</h4>
						<p class="text-sm leading-relaxed text-foreground">{check.gap}</p>
						<p class="text-sm leading-relaxed text-muted-foreground">{check.plan}</p>
					</div>
					<div class="sm:pt-0.5"><StatusBadge status={check.status} /></div>
				</li>
			{/each}
		</ul>
	</section>
</div>
