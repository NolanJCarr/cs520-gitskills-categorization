<script lang="ts">
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import BarList from '#lib/components/BarList.svelte';
	import VerdictBars from '#lib/components/VerdictBars.svelte';
	import type { Rq3Agreement, Rq3Results } from '#lib/data/index.ts';
	import { docUrl, researchQuestions } from '#lib/project.ts';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let { rq3 }: { rq3: Rq3Results } = $props();

	const answer = researchQuestions.find((rq) => rq.id === 'RQ3')?.answer;
	const percent = (share: number) => `${Math.round(share * 100)}%`;
	const kappa = (a: Rq3Agreement) => `κ ${a.kappa.toFixed(2)}`;
	const range = (a: Rq3Agreement) => `${a.low.toFixed(2)}–${a.high.toFixed(2)}`;
	const checklistAgreement = $derived(rq3.tasks.map((t) => t.agreement.checklist.agree / t.agreement.checklist.items));
	const total = $derived(rq3.tasks.reduce((sum, t) => sum + t.versions, 0));
</script>

<section class="flex flex-col gap-10">
	<div class="flex max-w-3xl flex-col gap-1.5">
		<h2 class="text-2xl font-bold tracking-[-0.025em]">RQ3: Can it be generalized?</h2>
		{#if answer}<p class="text-[15px] leading-relaxed text-foreground">{answer}</p>{/if}
	</div>

	<div class="grid gap-10 lg:grid-cols-2">
		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Could one general skill replace each version?</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Two readers read {total} skills, 10 per task from 10 different owners, and judged each one. "With settings" means a general skill plus a few named settings, such as the commit types or the test framework. We wrote down what we expected for each task before reading.
				</p>
			</div>
			<VerdictBars tasks={rq3.tasks} showExpected />
		</div>

		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h3 class="text-base font-semibold tracking-[-0.01em]">Did the readers agree?</h3>
				<p class="text-sm leading-relaxed text-muted-foreground">
					Each reader judged every version alone, before any discussion. They gave the same verdict for {rq3.agreement.verdict.agree} of {rq3.agreement.verdict.items} ({kappa(rq3.agreement.verdict)}, likely between {range(rq3.agreement.verdict)}), and agreed on {percent(Math.min(...checklistAgreement))}–{percent(Math.max(...checklistAgreement))} of the checklist items. A third teammate settled the rest.
				</p>
			</div>
			<BarList
				compact
				bars={rq3.tasks.map((t) => ({ key: t.key, label: t.name, value: t.agreement.verdict.agree / t.agreement.verdict.items, hint: kappa(t.agreement.verdict) }))}
				format={(v) => `${Math.round(v * 10)} of 10`}
				showShare={false}
				scale={1}
			/>
			<p class="text-sm leading-relaxed text-muted-foreground">
				With 10 versions per task, a single disagreement moves κ a lot, so the per-task ranges are wide. The verdicts that weren't general came from versions built around one project's workflow, such as a commit step that runs the project's own release checks, or tests tied to one app's fixtures.
			</p>
		</div>
	</div>

	<div class="flex flex-col gap-4">
		<div class="flex max-w-3xl flex-col gap-1">
			<h3 class="text-base font-semibold tracking-[-0.01em]">What most versions share</h3>
			<p class="text-sm leading-relaxed text-muted-foreground">
				Every task has a shared core that a general skill would start from: {rq3.tasks.map((t) => `${t.items.filter((i) => i.core).length} items for ${t.name.toLowerCase()}`).join(', ')} appear in at least half the versions. These are the five most common; the full lists are under "All RQ3 numbers" and the item wording is in <a class="underline" href={docUrl('rq3/checklists.md')}>docs/rq3/checklists.md</a>.
			</p>
		</div>
		<div class="grid gap-x-10 gap-y-8 md:grid-cols-3">
			{#each rq3.tasks as task (task.key)}
				<div class="flex min-w-0 flex-col gap-3">
					<h4 class="text-sm font-semibold text-foreground-emphasis">{task.name}</h4>
					<BarList compact wrap
						bars={task.items.slice(0, 5).map((i) => ({ key: i.id, label: i.label, value: i.share }))} format={percent} showShare={false} scale={1} />
				</div>
			{/each}
		</div>
	</div>

	<Collapsible.Root class="flex flex-col gap-6">
		<Collapsible.Trigger>
			{#snippet child({ props })}
				<Button variant="outline" class="self-start" {...props}>All RQ3 numbers <ChevronDown data-icon="inline-end" /></Button>
			{/snippet}
		</Collapsible.Trigger>
		<Collapsible.Content class="flex flex-col gap-8">
			<div class="overflow-x-auto rounded-2xl border bg-card">
				<table class="sticky-first-col w-full min-w-[46rem] border-collapse text-sm">
					<thead>
						<tr class="border-b text-xs font-medium text-muted-foreground">
							<th class="px-4 py-3 text-left">Task</th>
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
					<div class="flex min-w-0 flex-col gap-3">
						<h4 class="text-sm font-semibold text-foreground-emphasis">{task.name}: every checklist item</h4>
						<BarList compact bars={task.items.map((i) => ({ key: i.id, label: i.label, hint: i.id, value: i.share, title: i.label }))} format={percent} showShare={false} scale={1} />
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
