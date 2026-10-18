<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { dataset, runs, totalCostUsd } from '#lib/data/index.ts';
	import { decisions } from '#lib/project.ts';

	const steps = [
		{
			title: 'Load the dataset',
			body: 'GitSkills is loaded into a local DuckDB file in three stages. First the authors\' uniform sample of 13,000 unique skill contents (with every copy and repository they appear in), then the metadata of all 3.8M files and 282k repositories without skill text, then the text of all 1.88M unique contents. The sample flag is kept, so pilot runs stay comparable.'
		},
		{
			title: 'Fetch repository signals',
			body: 'The dataset has no READMEs. For each repository we fetch the README (first 8,000 characters), topics, and the template and archived flags from the GitHub GraphQL API, 50 repositories per query, with the local gh login.'
		},
		{
			title: 'Classify skill purpose',
			body: 'Claude Haiku 5.5 reads each unique skill (long files are cut to the first 12,000 and last 2,000 characters plus the headings in between) with the purpose codebook as a cached system prompt, and returns structured JSON: a primary and optional secondary purpose code, a one-line task summary, a normalized verb + object task, and facets (form, specificity, invocation, target agent, tech stack, tools, side effects, language, confidence).'
		},
		{
			title: 'Classify repository context',
			body: 'Each repository is classified once from a profile of its metadata, skill files and README excerpt (operational project, catalog, template, demo, product companion, personal configuration). Every skill copy inherits its repository\'s context, which gives the purpose-by-context table for RQ1.'
		},
		{
			title: 'Iterate the taxonomy',
			body: 'Pilot runs on the 13k sample show where the codebook fails: a high share of "Other", low-confidence labels and frequent secondary pairs. Each revision becomes a new taxonomy version; old runs keep the version they used.'
		},
		{
			title: 'Review',
			body: 'For a random set of ~100 labels per final run, a teammate first guesses the top-level group without seeing the model\'s answer, then judges the model\'s label as correct, partly correct or wrong. The blind guess gives an agreement rate that is not inflated by anchoring.'
		},
		{
			title: 'Scale up and analyze',
			body: 'The final taxonomy runs on all unique contents through the Message Batches API. Labels are joined to every copy for counts by unique content, by file and by owner. RQ2 compares exact copies, near copies and same-task skills written independently; RQ3 studies the most reinvented tasks.'
		}
	];
</script>

<div class="flex flex-col gap-10">
	<section class="flex flex-col gap-3">
		<h1 class="text-3xl font-semibold tracking-tight">Process</h1>
		<p class="max-w-3xl text-muted-foreground">
			How the categorization pipeline works, the decisions behind it, and how to run it. Everything here is reproducible from
			the repository: the taxonomy and prompts are versioned in <code>src/lib/taxonomy</code>, and every run records its model,
			settings, prompt hash and selected items.
		</p>
	</section>

	<section class="flex flex-col gap-4">
		<h2 class="text-xl font-semibold">Pipeline</h2>
		<ol class="grid gap-4 md:grid-cols-2">
			{#each steps as step, i (step.title)}
				<li>
					<Card.Root class="h-full">
						<Card.Header>
							<Card.Description>Step {i + 1}</Card.Description>
							<Card.Title>{step.title}</Card.Title>
						</Card.Header>
						<Card.Content class="text-sm text-muted-foreground">{step.body}</Card.Content>
					</Card.Root>
				</li>
			{/each}
		</ol>
	</section>

	<section class="flex flex-col gap-4">
		<h2 class="text-xl font-semibold">Decision log</h2>
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<Table.Head class="w-28">Date</Table.Head>
					<Table.Head class="w-40">Topic</Table.Head>
					<Table.Head>Decision and why</Table.Head>
					<Table.Head class="w-56">Alternatives considered</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each decisions as decision (decision.topic)}
					<Table.Row class="align-top">
						<Table.Cell class="whitespace-nowrap">{decision.date}</Table.Cell>
						<Table.Cell class="font-medium whitespace-normal">{decision.topic}</Table.Cell>
						<Table.Cell class="whitespace-normal">
							<p>{decision.decision}</p>
							<p class="mt-1 text-muted-foreground">{decision.why}</p>
						</Table.Cell>
						<Table.Cell class="whitespace-normal text-muted-foreground">{decision.alternatives}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</section>

	<section class="grid gap-6 md:grid-cols-2">
		<div class="flex flex-col gap-3">
			<h2 class="text-xl font-semibold">Run it locally</h2>
			<ol class="flex list-decimal flex-col gap-2 pl-5 text-sm">
				<li>Put an Anthropic API key in <code>.env</code> as <code>ANTHROPIC_API_KEY</code> (see <code>.env.example</code>), and log in with <code>gh auth login</code>.</li>
				<li>Start the pipeline server: <code>npm run pipeline</code>.</li>
				<li>Start the site: <code>npm run dev</code>, then open the Control page.</li>
				<li>Load the sample, fetch GitHub signals, start runs, then export. Commit the files in <code>src/lib/data</code> to publish them here.</li>
			</ol>
			<p class="text-sm text-muted-foreground">
				The same steps work without the site: <code>npm run pipeline:cli -- ingest sample</code>, <code>github sample</code>,
				<code>run purpose sample 200</code>, <code>export</code>.
			</p>
		</div>
		<div class="flex flex-col gap-3">
			<h2 class="text-xl font-semibold">Reproducibility</h2>
			<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
				<dt class="text-muted-foreground">Dataset</dt>
				<dd>GitSkills, Destefanis et al., MSR 2027 (arXiv 2608.10906), Zenodo 10.5281/zenodo.21875637</dd>
				<dt class="text-muted-foreground">Loaded revision</dt>
				<dd>{dataset?.revision ?? 'not exported yet'}</dd>
				<dt class="text-muted-foreground">Runs</dt>
				<dd>{runs.length} recorded · <a class="underline" href="/runs">see all</a></dd>
				<dt class="text-muted-foreground">API spend</dt>
				<dd>${totalCostUsd.toFixed(2)}</dd>
				<dt class="text-muted-foreground">AI use</dt>
				<dd>
					Claude Haiku 5.5 labels the data. The pipeline and this site were built with help from Claude Code.
					<Badge variant="outline">Disclosed per course policy</Badge>
				</dd>
			</dl>
		</div>
	</section>
</div>
