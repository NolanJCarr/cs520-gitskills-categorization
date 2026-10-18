<script lang="ts">
	import { dev } from '$app/env';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { cancelJob, cancelRun, createReviewSet, liveStatus, retryRun, startExport, startGithub, startIngest } from '#lib/pipeline.remote.ts';
	import LabelBrowser from './LabelBrowser.svelte';
	import RunForm from './RunForm.svelte';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Download from '@lucide/svelte/icons/download';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import FileJson from '@lucide/svelte/icons/file-json';

	// The pipeline only exists on a developer's machine; the deployed site never connects.
	const status = dev ? liveStatus() : null;
	const first = status ? await status : null;
	const current = $derived(status ? (status.current ?? first) : ({ online: false, reason: 'deployed' } as const));
	let message = $state('');
	let browsing = $state<string | null>(null);

	async function act(fn: () => Promise<unknown>) {
		message = '';
		try {
			await fn();
		} catch (error) {
			message = error instanceof Error ? error.message : String(error);
		}
	}

	const stages = ['none', 'sample', 'metadata', 'full'];
	const stageText: Record<string, string> = {
		none: 'Nothing loaded',
		sample: 'Pilot sample (13k skills with text)',
		metadata: 'Sample text + metadata of the full dataset',
		full: 'Full dataset with text'
	};
</script>

<div class="flex flex-col gap-6">
	<section class="flex flex-col gap-2">
		<h1 class="text-3xl font-semibold tracking-tight">Control</h1>
		<p class="max-w-3xl text-muted-foreground">
			Runs the local pipeline: load data, fetch GitHub signals, classify, review and export. This page only works under
			<code>npm run dev</code> with <code>npm run pipeline</code> running in a second terminal.
		</p>
	</section>

	{#if message}
		<Alert.Root variant="destructive">
			<CircleAlert />
			<Alert.Title>Something went wrong</Alert.Title>
			<Alert.Description>{message}</Alert.Description>
		</Alert.Root>
	{/if}

	{#if !current}
		<p class="text-sm text-muted-foreground">Connecting to the pipeline…</p>
	{:else if !current.online}
		<Alert.Root>
			<CircleAlert />
			<Alert.Title>{current.reason === 'deployed' ? 'Local only' : 'Pipeline server is not running'}</Alert.Title>
			<Alert.Description>
				{#if current.reason === 'deployed'}
					The control panel runs on a teammate's machine. See the Process page for how to run it.
				{:else}
					Start it in another terminal with <code>npm run pipeline</code>; this page reconnects automatically.
				{/if}
			</Alert.Description>
		</Alert.Root>
	{:else}
		{@const s = current}
		{@const running = (kind: string) => s.jobs.some((job) => job.kind === kind && job.status === 'running')}

		<section class="flex flex-wrap gap-2">
			<Badge variant={s.apiKey ? 'secondary' : 'destructive'}>{s.apiKey ? 'Anthropic API key set' : 'ANTHROPIC_API_KEY missing in .env'}</Badge>
			<Badge variant={s.githubUser ? 'secondary' : 'destructive'}>{s.githubUser ? `GitHub: ${s.githubUser}` : 'gh not logged in'}</Badge>
			<Badge variant="outline">{s.revision ?? 'no dataset revision'}</Badge>
		</section>

		<section class="grid gap-4 lg:grid-cols-3">
			<Card.Root>
				<Card.Header>
					<Card.Title>Dataset</Card.Title>
					<Card.Description>{stageText[s.stage]}</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-col gap-1 text-sm tabular-nums">
					<span>{s.counts.files.toLocaleString()} files · {s.counts.skills.toLocaleString()} unique contents</span>
					<span>{s.counts.withText.toLocaleString()} with text · {s.counts.sample.toLocaleString()} in the sample</span>
					<span>{s.counts.repos.toLocaleString()} repositories</span>
				</Card.Content>
				<Card.Footer class="flex flex-wrap gap-2">
					<Button size="sm" variant={s.stage === 'none' ? 'default' : 'outline'} disabled={running('ingest')} onclick={() => act(() => startIngest('sample'))}>
						<Download data-icon="inline-start" /> Sample
					</Button>
					<Button size="sm" variant={s.stage === 'sample' ? 'default' : 'outline'} disabled={running('ingest') || s.stage === 'none'} onclick={() => act(() => startIngest('metadata'))}>
						<Download data-icon="inline-start" /> Metadata
					</Button>
					<Button
						size="sm"
						variant="outline"
						disabled={running('ingest') || stages.indexOf(s.stage) < 1}
						onclick={() => confirm('Download ~6.5 GB of parquet and load all 1.88M skill texts?') && act(() => startIngest('full'))}
					>
						<Download data-icon="inline-start" /> Full text (6.5 GB)
					</Button>
				</Card.Footer>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title>GitHub signals</Card.Title>
					<Card.Description>README excerpt, topics and template flag per repository.</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-col gap-2 text-sm tabular-nums">
					<span>Sample repositories: {s.counts.sampleReposFetched.toLocaleString()} / {s.counts.sampleRepos.toLocaleString()}</span>
					<Progress value={s.counts.sampleReposFetched} max={Math.max(1, s.counts.sampleRepos)} />
					<span>All repositories: {s.counts.githubFetched.toLocaleString()} / {s.counts.repos.toLocaleString()}</span>
					<Progress value={s.counts.githubFetched} max={Math.max(1, s.counts.repos)} />
				</Card.Content>
				<Card.Footer class="flex flex-wrap gap-2">
					<Button size="sm" variant="outline" disabled={running('github') || !s.githubUser} onclick={() => act(() => startGithub('sample'))}>
						<GitBranch data-icon="inline-start" /> Sample repos
					</Button>
					<Button size="sm" variant="outline" disabled={running('github') || !s.githubUser || s.stage === 'sample'} onclick={() => act(() => startGithub('all'))}>
						<GitBranch data-icon="inline-start" /> All repos (hours)
					</Button>
				</Card.Footer>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title>Publish</Card.Title>
					<Card.Description>Write JSON summaries to <code>src/lib/data</code>, then commit them so the deployed site shows them.</Card.Description>
				</Card.Header>
				<Card.Footer>
					<Button size="sm" disabled={running('export')} onclick={() => act(() => startExport())}>
						<FileJson data-icon="inline-start" /> Export summaries
					</Button>
				</Card.Footer>
			</Card.Root>
		</section>

		{#if s.jobs.length}
			<section class="flex flex-col gap-3">
				<h2 class="text-xl font-semibold">Jobs</h2>
				{#each s.jobs.slice(0, 8) as job (job.id + job.startedAt)}
					<Card.Root size="sm">
						<Card.Header>
							<Card.Title>{job.title}</Card.Title>
							<Card.Description>started {job.startedAt.slice(11, 19)}{job.finishedAt ? ` · finished ${job.finishedAt.slice(11, 19)}` : ''}</Card.Description>
							<Card.Action class="flex items-center gap-2">
								<StatusBadge status={job.status} />
								{#if job.status === 'running' && job.kind !== 'run'}
									<Button size="xs" variant="outline" onclick={() => act(() => cancelJob(job.id))}>Cancel</Button>
								{/if}
							</Card.Action>
						</Card.Header>
						<Card.Content class="flex flex-col gap-2">
							{#if job.progress}
								<Progress value={job.progress.done} max={Math.max(1, job.progress.total)} />
								<span class="text-xs text-muted-foreground tabular-nums">{job.progress.done.toLocaleString()} / {job.progress.total.toLocaleString()} {job.progress.unit}</span>
							{/if}
							{#if job.error}<p class="text-sm text-destructive">{job.error}</p>{/if}
							<Collapsible.Root>
								<Collapsible.Trigger class="text-xs text-muted-foreground underline-offset-4 hover:underline">Log ({job.log.length} lines)</Collapsible.Trigger>
								<Collapsible.Content>
									<pre class="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">{job.log.slice(-60).join('\n')}</pre>
								</Collapsible.Content>
							</Collapsible.Root>
						</Card.Content>
					</Card.Root>
				{/each}
			</section>
		{/if}

		<RunForm
			stage={s.stage}
			sampleSkills={s.counts.sample}
			sampleRepos={s.counts.sampleRepos}
			purposeRuns={s.runs.filter((r) => r.task === 'purpose' && r.done > 0).map((r) => ({ id: r.id, done: r.done }))}
			onerror={(m) => (message = m)}
		/>

		<section class="flex flex-col gap-3">
			<h2 class="text-xl font-semibold">Runs</h2>
			<div class="overflow-x-auto">
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head>Run</Table.Head>
							<Table.Head>Status</Table.Head>
							<Table.Head>Progress</Table.Head>
							<Table.Head class="text-right">Cost</Table.Head>
							<Table.Head class="text-right">Actions</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each s.runs as run (run.id)}
							<Table.Row>
								<Table.Cell>
									<span class="font-medium">{run.id}</span>
									<span class="block text-xs text-muted-foreground">{run.taxonomy_id} · {run.scope}{run.item_limit ? ` ${run.item_limit}` : ''} · {run.mode} · effort {run.effort}{run.note ? ` · ${run.note}` : ''}</span>
								</Table.Cell>
								<Table.Cell><StatusBadge status={run.status} /></Table.Cell>
								<Table.Cell class="min-w-48">
									<Progress value={run.done + run.errors} max={Math.max(1, run.item_count)} />
									<span class="text-xs text-muted-foreground tabular-nums">
										{run.done.toLocaleString()} done{run.errors ? ` · ${run.errors} errors` : ''}{run.submitted ? ` · ${run.submitted.toLocaleString()} in batches` : ''} / {run.item_count.toLocaleString()}
									</span>
								</Table.Cell>
								<Table.Cell class="text-right tabular-nums">${run.costUsd.toFixed(3)}</Table.Cell>
								<Table.Cell class="text-right">
									<div class="flex justify-end gap-2">
										<Button size="xs" variant="outline" onclick={() => (browsing = browsing === run.id ? null : run.id)}>Labels</Button>
										{#if run.status === 'done'}
											<Button size="xs" variant="outline" onclick={() => act(() => createReviewSet({ runId: run.id, size: 100, seed: 1 }))}>Review set</Button>
										{/if}
										{#if run.errors > 0 && run.status !== 'running'}
											<Button size="xs" variant="outline" onclick={() => act(() => retryRun(run.id))}>Retry {run.errors} errors</Button>
										{/if}
										{#if run.status === 'running'}
											<Button size="xs" variant="destructive" onclick={() => confirm(`Cancel ${run.id}?`) && act(() => cancelRun(run.id))}>Cancel</Button>
										{/if}
									</div>
								</Table.Cell>
							</Table.Row>
							{#if browsing === run.id}
								<Table.Row>
									<Table.Cell colspan={5}>
										<svelte:boundary>
											<LabelBrowser runId={run.id} taxonomyId={run.taxonomy_id} />
											{#snippet pending()}<p class="text-sm text-muted-foreground">Loading labels…</p>{/snippet}
										</svelte:boundary>
									</Table.Cell>
								</Table.Row>
							{/if}
						{/each}
					</Table.Body>
				</Table.Root>
			</div>
		</section>

		{#if s.reviewSets.length}
			<section class="flex flex-col gap-3">
				<h2 class="text-xl font-semibold">Review sets</h2>
				<ul class="flex flex-col gap-2 text-sm">
					{#each s.reviewSets as set (set.id)}
						<li class="flex flex-wrap items-center gap-3">
							<a class="font-medium underline-offset-4 hover:underline" href="/review?set={set.id}">{set.id}</a>
							<span class="text-muted-foreground">{set.reviews} reviews by {set.reviewers} reviewer{set.reviewers === 1 ? '' : 's'} · {set.size} items</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>
