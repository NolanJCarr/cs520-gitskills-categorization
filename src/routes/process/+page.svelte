<script lang="ts">
	import { Input } from '#lib/components/ui/input/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { dataset, runs, totalCostUsd } from '#lib/data/index.ts';
	import { decisions } from '#lib/project.ts';
	import Search from '@lucide/svelte/icons/search';

	const steps = [
		{
			title: 'Load the dataset',
			body: "GitSkills is loaded into a local DuckDB file in three stages: the authors' uniform sample of 13,000 unique skill contents (with every copy and repository they appear in), then the metadata of all 3.8M files and 282k repositories, then the text of all 1.88M unique contents. The sample flag is kept, so pilot runs stay comparable."
		},
		{
			title: 'Fetch repository signals',
			body: 'The dataset has no READMEs. For each repository we fetch the README (first 8,000 characters), topics, and the template and archived flags from the GitHub GraphQL API, 50 repositories per query, with the local gh login.'
		},
		{
			title: 'Classify skill purpose',
			body: 'Claude Haiku 5.5 reads each unique skill (long files are cut to the first 12,000 and last 2,000 characters plus the headings in between) with the purpose codebook as a cached system prompt. It writes a short justification first, then a primary and optional secondary code, a one-line task summary, a normalized verb and object, and facets such as form, specificity, target agent, tools, side effects and language.'
		},
		{
			title: 'Classify repository context',
			body: "Each repository is classified once from a profile of its metadata, skill files and README excerpt: operational project, catalog, template, demo, product companion or personal configuration. Every skill copy inherits its repository's context, which gives the purpose-by-context table for RQ1."
		},
		{
			title: 'Iterate the codebook',
			body: 'Pilots on the 13k sample show where the codebook fails: a high share of "Other", low-confidence labels, frequent secondary pairs and justifications that argue for another code. Each revision becomes a new version; old runs keep the version they used, and a repeat run measures run-to-run noise.'
		},
		{
			title: 'Run everything, then review',
			body: "The frozen codebook runs on all unique contents and repositories through the Message Batches API; Haiku's safety refusals are retried on Sonnet 5.5 and Opus 5.5. A reviewer then checks random labels, guessing before seeing the model's answer (the top-level group for skills, the exact code for repositories) so the agreement isn't inflated by anchoring. Systematic errors found there are fixed by relabeling the affected subset and merging it into the final labels."
		},
		{
			title: 'Analyze reuse',
			body: 'Labels are joined to every copy for counts by unique content, by file and by owner. RQ2 separates exact copies, near copies and same-task skills written independently by unrelated owners; RQ3 studies the most reinvented tasks.'
		}
	];

	let query = $state('');
	const sorted = [...decisions].sort((a, b) => b.date.localeCompare(a.date));
	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return sorted;
		return sorted.filter((d) => [d.topic, d.decision, d.why, d.alternatives].some((text) => text.toLowerCase().includes(q)));
	});
</script>

<div class="flex flex-col gap-12 sm:gap-16">
	<PageHeader
		title="Process"
		description="How the categorization works, every decision behind it, and how to run it. The codebooks and prompts are versioned in the repository, and every run records its model, settings, prompt hash and selected items. The Analysis page covers how the labels answer the research questions."
	/>

	<section class="flex flex-col gap-6">
		<h2 class="text-xl font-bold tracking-[-0.02em]">Pipeline</h2>
		<ol class="grid gap-x-10 gap-y-8 md:grid-cols-2">
			{#each steps as step, i (step.title)}
				<li class="flex gap-4">
					<span class="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-muted font-heading text-xs font-bold text-muted-foreground tabular-nums">
						{i + 1}
					</span>
					<div class="flex flex-col gap-1.5">
						<h3 class="text-base font-semibold tracking-[-0.01em]">{step.title}</h3>
						<p class="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
					</div>
				</li>
			{/each}
		</ol>
	</section>

	<section class="flex flex-col gap-6">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
			<div class="flex flex-col gap-1.5">
				<h2 class="text-xl font-bold tracking-[-0.02em]">Decision log</h2>
				<p class="text-sm text-muted-foreground">{decisions.length} decisions, newest first.</p>
			</div>
			<label class="relative w-full sm:w-72">
				<span class="sr-only">Search decisions</span>
				<Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input bind:value={query} placeholder="Search decisions" class="pl-9" />
			</label>
		</div>

		<ol class="flex flex-col divide-y rounded-2xl border bg-card">
			{#each shown as decision (decision.topic)}
				<li class="grid gap-3 p-5 md:grid-cols-[11rem_1fr] md:gap-8 md:p-6">
					<div class="flex flex-row gap-3 md:flex-col md:gap-1">
						<span class="text-sm font-semibold text-foreground-emphasis">{decision.topic}</span>
						<span class="text-xs text-muted-foreground tabular-nums">{decision.date}</span>
					</div>
					<div class="flex max-w-3xl flex-col gap-2">
						<p class="text-[15px] leading-relaxed font-medium text-foreground-emphasis">{decision.decision}</p>
						<p class="text-sm leading-relaxed text-foreground">{decision.why}</p>
						<p class="text-sm leading-relaxed text-muted-foreground">
							<span class="font-medium">Considered:</span>
							{decision.alternatives}
						</p>
					</div>
				</li>
			{:else}
				<li class="p-8 text-center text-sm text-muted-foreground">No decision mentions "{query}".</li>
			{/each}
		</ol>
	</section>

	<section class="grid gap-10 md:grid-cols-2">
		<div class="flex flex-col gap-4">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Run it locally</h2>
			<ol class="flex list-decimal flex-col gap-2.5 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
				<li>Put an Anthropic API key in <code>.env</code> as <code>ANTHROPIC_API_KEY</code> (see <code>.env.example</code>) and log in with <code>gh auth login</code>.</li>
				<li>Start the pipeline server: <code>npm run pipeline</code>.</li>
				<li>Start the site with <code>npm run dev</code> and open the Control page.</li>
				<li>Load the sample, fetch GitHub signals, start runs, then export. Commit <code>src/lib/data</code> to publish the results here.</li>
			</ol>
			<p class="text-sm leading-relaxed text-muted-foreground">
				The same steps work from the command line: <code>npm run pipeline:cli -- ingest sample</code>, <code>github sample</code>,
				<code>run purpose sample 200</code>, <code>export</code>.
			</p>
		</div>
		<div class="flex flex-col gap-4">
			<h2 class="text-xl font-bold tracking-[-0.02em]">Reproducibility</h2>
			<dl class="flex flex-col divide-y rounded-2xl border bg-card text-sm">
				<div class="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
					<dt class="text-muted-foreground">Dataset</dt>
					<dd>GitSkills, Destefanis et al., MSR 2027 (arXiv 2608.10906), Zenodo 10.5281/zenodo.21875637</dd>
				</div>
				<div class="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
					<dt class="text-muted-foreground">Loaded revision</dt>
					<dd class="break-all">{dataset?.revision ?? 'Not exported yet'}</dd>
				</div>
				<div class="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
					<dt class="text-muted-foreground">Runs</dt>
					<dd>{runs.length} recorded · <a class="underline" href="/runs">see all</a></dd>
				</div>
				<div class="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
					<dt class="text-muted-foreground">API spend</dt>
					<dd class="tabular-nums">${totalCostUsd.toFixed(2)}</dd>
				</div>
				<div class="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
					<dt class="text-muted-foreground">AI use</dt>
					<dd>Claude models label the data. The pipeline and this site were built with help from Claude Code, disclosed per the course policy.</dd>
				</div>
			</dl>
		</div>
	</section>
</div>
