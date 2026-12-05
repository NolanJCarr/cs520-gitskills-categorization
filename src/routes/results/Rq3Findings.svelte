<script lang="ts">
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import VerdictBars, { type VerdictTask } from '#lib/components/VerdictBars.svelte';
	import { wilsonInterval, type Rq3Agreement, type Rq3Results } from '#lib/data/index.ts';
	import { docUrl, researchQuestions } from '#lib/project.ts';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	let { rq3 }: { rq3: Rq3Results } = $props();

	const answer = researchQuestions.find((rq) => rq.id === 'RQ3')?.answer;
	const percent = (share: number) => `${Math.round(share * 100)}%`;
	const kappa = (a: Rq3Agreement) => `κ ${a.kappa.toFixed(2)}`;
	const range = (a: Rq3Agreement) => `${a.low.toFixed(2)}–${a.high.toFixed(2)}`;

	const model = $derived(rq3.model);
	const scale = $derived(model?.validation.passed ? model.scale : null);
	const scaleTasks = $derived<VerdictTask[]>(
		(scale?.tasks ?? []).map((t) => ({ key: t.key, name: t.name, expected: t.expected, versions: t.general.of, verdicts: t.verdicts, range: { low: t.general.low, high: t.general.high } }))
	);
	// The people's 30 get the same ranges, so it is plain how little 10 versions per task can say.
	const humanTasks = $derived<VerdictTask[]>(
		rq3.tasks.map((t) => ({ ...t, range: wilsonInterval(t.verdicts['as-is'] + t.verdicts.settings, t.versions) }))
	);
	const scaled = $derived(scale ? scale.tasks.reduce((sum, t) => sum + t.general.of, 0) : 0);
	const checklistAgreement = $derived(rq3.tasks.map((t) => t.agreement.checklist.agree / t.agreement.checklist.items));
	// How much more often the model called a version general than the readers did, on the 30 both coded.
	const lean = $derived(model ? (model.validation.modelGeneral - model.validation.humanGeneral) / model.validation.verdict.items : 0);
	const points = (share: number) => `${Math.round(share * 100)} points`;
	// Example general skills, kept in docs/ because they are long text.
	const examples = [
		{ file: 'rq3/examples/commit/SKILL.md', label: 'Write commit messages' },
		{ file: 'rq3/examples/review/SKILL.md', label: 'Review code changes' },
		{ file: 'rq3/examples/tests/SKILL.md', label: 'Write unit and integration tests' },
		{ file: 'rq3/examples/README.md', label: 'How the examples were built, and what they don’t show' }
	];
	const pValue = (p: number) => (p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`);
</script>

<section class="flex flex-col gap-10">
	<div class="flex max-w-3xl flex-col gap-1.5">
		<h2 class="text-2xl font-bold tracking-[-0.025em]">RQ3: Can it be generalized?</h2>
		{#if answer}<p class="text-[15px] leading-relaxed text-foreground">{answer}</p>{/if}
	</div>

	<div class="grid gap-10 lg:grid-cols-2">
		{#if scale && model}
			<div class="flex min-w-0 flex-col gap-4">
				<div class="flex flex-col gap-1">
					<h3 class="text-base font-semibold tracking-[-0.01em]">{scale.tasks.reduce((s, t) => s + t.coded, 0)} versions, coded by Claude</h3>
					<p class="text-sm leading-relaxed text-muted-foreground">
						Could one general skill replace each version? {scale.tasks.reduce((s, t) => s + t.offTask, 0)} versions that turned out to be about another task are left out, which leaves {scaled}. "With settings" means a general skill plus a few named settings, such as the commit types or the test framework. The bracket is the 95% range for the share that could be general.
					</p>
				</div>
				<VerdictBars tasks={scaleTasks} showExpected />
				<p class="text-sm leading-relaxed text-muted-foreground">
					The tasks differ: commit messages generalize more than code review and tests (χ² {scale.test.chiSquare.toFixed(1)}, df {scale.test.df}, {pValue(scale.test.p)}; Cramér's V {scale.test.v.toFixed(2)}). Few versions work with no settings at all: {scale.tasks.map((t) => percent(t.asIs.share)).join(', ')}.
				</p>
			</div>
		{/if}

		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">{rq3.tasks.reduce((s, t) => s + t.versions, 0)} versions, read by two of us</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Two readers judged every version alone, before discussing: the same verdict for {rq3.agreement.verdict.agree} of {rq3.agreement.verdict.items} ({kappa(rq3.agreement.verdict)}), and {percent(Math.min(...checklistAgreement))}–{percent(Math.max(...checklistAgreement))} agreement on the checklist. With 10 per task the ranges are wide, too wide to tell the tasks apart{scale ? ', which is why we coded more' : ''}.
				</p>
			</div>
			<VerdictBars tasks={humanTasks} />
		</div>
	</div>

	{#if model}
		<div class="flex max-w-3xl flex-col gap-1.5">
			<h3 class="text-base font-semibold tracking-[-0.01em]">Can the model's coding be trusted?</h3>
			<p class="text-sm leading-relaxed text-muted-foreground">
				Claude ({model.model}) used the readers' checklists and rules word for word. We fixed a pass mark before running it: on the 30 versions we read, at least κ 0.60 on verdicts and 90% on checklist items. It reached {model.validation.verdict.agree} of {model.validation.verdict.items} verdicts ({kappa(model.validation.verdict)}, likely between {range(model.validation.verdict)}) and {percent(model.validation.checklist.agree / model.validation.checklist.items)} of checklist items. Against each reader's own answers, before discussion, it agreed about as well as the two readers agreed with each other ({model.validation.byReader.map((a) => a.kappa.toFixed(2)).join(' and ')}, against {model.validation.readersOnSame.kappa.toFixed(2)}).
				{#if lean > 0}It leans toward calling versions general: on those 30 it called {model.validation.modelGeneral} general where we called {model.validation.humanGeneral}, about {points(lean)} more, so its shares may run that much high.{scale ? ` Even ${points(lean)} lower, every task would still be mostly general (${scale.tasks.map((t) => percent(Math.max(0, t.general.share - lean))).join(', ')}).` : ''}{/if}
				Its prompt was checked only on 9 separate calibration versions and was not changed after that.
			</p>
		</div>
	{/if}

	<div class="flex flex-col gap-4">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">What most versions share</h3>
			<p class="text-sm leading-relaxed text-muted-foreground">
				Every task has a shared core that a general skill would start from: {(scale?.tasks ?? rq3.tasks).map((t) => `${t.items.filter((i) => i.core).length} checklist items for ${t.name.toLowerCase()}`).join(', ')} appear in at least half the versions{scale ? ' Claude coded' : ''}. These are the five most common; the full lists are under "All RQ3 numbers" and the item wording is in <a class="underline" href={docUrl('rq3/checklists.md')}>docs/rq3/checklists.md</a>.
			</p>
		</div>
		<div class="grid gap-x-10 gap-y-8 md:grid-cols-3">
			{#each scale?.tasks ?? rq3.tasks as task (task.key)}
				<div class="flex min-w-0 flex-col gap-3">
					<h4 class="text-sm font-semibold text-foreground-emphasis">{task.name}</h4>
					<BarList compact wrap bars={task.items.slice(0, 5).map((i) => ({ key: i.id, label: i.label, value: i.share }))} format={percent} showShare={false} scale={1} />
				</div>
			{/each}
		</div>
	</div>

	<div class="flex flex-col gap-4">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">What a general skill could look like</h3>
			<p class="text-sm leading-relaxed text-muted-foreground">
				One example per task: the shared core as fixed steps, and the things versions most often configured as settings with a default. These are untested illustrations, not results; nobody has run them against the versions they would replace.
			</p>
		</div>
		<ul class="flex max-w-3xl flex-col divide-y rounded-2xl border bg-card">
			{#each examples as example (example.file)}
				<li>
					<a class="flex items-center justify-between gap-3 px-5 py-3.5 text-sm text-foreground hover:bg-accent/60" href={docUrl(example.file)} target="_blank" rel="noreferrer">
						<span class="min-w-0">{example.label}</span>
						<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" />
					</a>
				</li>
			{/each}
		</ul>
	</div>

	<Collapsible.Root class="flex flex-col gap-6">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button variant="outline" class="self-start" {...props}>All RQ3 numbers <ChevronDown data-icon="inline-end" /></Button>
			{/snippet}
		</Collapsible.Trigger>
		<Collapsible.Content class="flex flex-col gap-8">
			{#if scale}
				<div class="overflow-x-auto rounded-2xl border bg-card">
					<table class="sticky-first-col w-full min-w-[44rem] border-collapse text-sm">
						<thead>
							<tr class="border-b text-xs font-medium text-muted-foreground">
								<th class="px-4 py-3 text-left">Task, coded by Claude</th>
								<th class="px-3 py-3 text-right">As is</th>
								<th class="px-3 py-3 text-right">With settings</th>
								<th class="px-3 py-3 text-right">Not general</th>
								<th class="px-3 py-3 text-right">Off task</th>
								<th class="px-4 py-3 text-right">General, 95% range</th>
							</tr>
						</thead>
						<tbody>
							{#each scale.tasks as t (t.key)}
								<tr class="border-b last:border-b-0">
									<td class="px-4 py-2 whitespace-nowrap text-foreground">{t.name}</td>
									<td class="px-3 py-2 text-right tabular-nums">{t.verdicts['as-is']}</td>
									<td class="px-3 py-2 text-right tabular-nums">{t.verdicts.settings}</td>
									<td class="px-3 py-2 text-right tabular-nums">{t.verdicts.no}</td>
									<td class="px-3 py-2 text-right text-muted-foreground tabular-nums">{t.offTask}</td>
									<td class="px-4 py-2 text-right font-medium text-foreground-emphasis tabular-nums">{percent(t.general.share)} ({percent(t.general.low)}–{percent(t.general.high)})</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}

			<div class="overflow-x-auto rounded-2xl border bg-card">
				<table class="sticky-first-col w-full min-w-[46rem] border-collapse text-sm">
					<thead>
						<tr class="border-b text-xs font-medium text-muted-foreground">
							<th class="px-4 py-3 text-left">Task, read by two of us</th>
							<th class="px-3 py-3 text-right">As is</th>
							<th class="px-3 py-3 text-right">With settings</th>
							<th class="px-3 py-3 text-right">Not general</th>
							<th class="px-3 py-3 text-right">Same verdict</th>
							<th class="px-3 py-3 text-right">Verdict κ (95% range)</th>
							<th class="px-4 py-3 text-right">Checklist agreement, κ</th>
						</tr>
					</thead>
					<tbody>
						{#each rq3.tasks as t (t.key)}
							<tr class="border-b last:border-b-0">
								<td class="px-4 py-2 whitespace-nowrap text-foreground">{t.name}{#if t.replaced}<span class="ml-1 text-xs text-muted-foreground">({t.replaced} replaced)</span>{/if}</td>
								<td class="px-3 py-2 text-right tabular-nums">{t.verdicts['as-is']}</td>
								<td class="px-3 py-2 text-right tabular-nums">{t.verdicts.settings}</td>
								<td class="px-3 py-2 text-right tabular-nums">{t.verdicts.no}</td>
								<td class="px-3 py-2 text-right tabular-nums">{t.agreement.verdict.agree}/{t.agreement.verdict.items}</td>
								<td class="px-3 py-2 text-right tabular-nums">{t.agreement.verdict.kappa.toFixed(2)} ({range(t.agreement.verdict)})</td>
								<td class="px-4 py-2 text-right tabular-nums">{percent(t.agreement.checklist.agree / t.agreement.checklist.items)}, {t.agreement.checklist.kappa.toFixed(2)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<div class="grid gap-x-10 gap-y-8 md:grid-cols-3">
				{#each rq3.tasks as task (task.key)}
					{@const coded = scale?.tasks.find((t) => t.key === task.key)}
					<div class="flex min-w-0 flex-col gap-3">
						<h4 class="text-sm font-semibold text-foreground-emphasis">{task.name}: every checklist item{coded ? ', coded by Claude' : ''}</h4>
						<BarList compact bars={(coded ?? task).items.map((i) => ({ key: i.id, label: i.label, hint: i.id, value: i.share, title: i.label }))} format={percent} showShare={false} scale={1} />
						{#if task.settings.length}
							<h4 class="mt-2 text-sm font-semibold text-foreground-emphasis">Settings the readers named</h4>
							<ul class="flex list-disc flex-col gap-1 pl-4 text-sm text-muted-foreground">
								{#each task.settings as setting, i (i)}<li>{setting}</li>{/each}
							</ul>
						{/if}
					</div>
				{/each}
			</div>
		</Collapsible.Content>
	</Collapsible.Root>
</section>
