// Command-line entry for the pipeline. The same steps can be started from the
// web app's Control page while `npm run pipeline` (the local server) is running;
// only one of the two can have the DuckDB file open at a time.
//
//   npm run pipeline:cli -- ingest sample|metadata|full
//   npm run pipeline:cli -- github sample|all
//   npm run pipeline:cli -- run purpose|context sample|all [limit] [direct|batch]
//   npm run pipeline:cli -- review-set <run id> <size> [seed]
//   npm run pipeline:cli -- review-set-weighted <run id> <size per code> <code,code> [seed]
//   npm run pipeline:cli -- export [reviews|rq1|rq2]
//   npm run pipeline:cli -- rq3-sample [seed]
//   npm run pipeline:cli -- rq3-analyze
//   npm run pipeline:cli -- rq3-scale-sample [seed]
//   npm run pipeline:cli -- rq3-code calibration|validation|scale [limit]
//   npm run pipeline:cli -- rq3-compare calibration|validation
//   npm run pipeline:cli -- sql "SELECT count(*) FROM skills"
import { all } from './lib/db.ts';
import { exportAll, exportReviews, exportRq1, exportRq2 } from './lib/export.ts';
import { fetchGithub } from './lib/github.ts';
import { ingestFull, ingestMetadata, ingestSample } from './lib/ingest.ts';
import { listJobs, startJob, type Job } from './lib/jobs.ts';
import { createFileWeightedReviewSet, createReviewSet } from './lib/review.ts';
import { createRq3Sample, createRq3ScaleSample } from './lib/rq3.ts';
import { analyzeRq3, compareRq3Model } from './lib/rq3-analysis.ts';
import { codeRq3, type Rq3ModelSet } from './lib/rq3-model.ts';
import { createRun } from './lib/runs.ts';

const [command, ...args] = process.argv.slice(2);

async function waitFor(job: Job) {
	let last = '';
	while (job.status === 'running') {
		await new Promise((resolve) => setTimeout(resolve, 2000));
		const p = job.progress;
		const line = p ? `${p.done}/${p.total} ${p.unit}` : '';
		if (line && line !== last) console.log(`[${job.id}] ${line}`);
		last = line;
	}
	if (job.status === 'failed') {
		console.error(job.error);
		process.exitCode = 1;
	}
}

const INGEST = { sample: ingestSample, metadata: ingestMetadata, full: ingestFull } as const;

switch (command) {
	case 'ingest': {
		const step = (args[0] ?? 'sample') as keyof typeof INGEST;
		if (!INGEST[step]) throw new Error('ingest sample|metadata|full');
		await waitFor(startJob('ingest', 'ingest', `Load dataset (${step})`, INGEST[step]));
		break;
	}
	case 'github':
		await waitFor(startJob('github', 'github', 'Fetch GitHub signals', (ctx) => fetchGithub(args[0] === 'all' ? 'all' : 'sample', ctx)));
		break;
	case 'run': {
		const [task, scope, limit, mode] = args;
		const created = await createRun({
			task: task === 'context' ? 'context' : 'purpose',
			scope: scope === 'all' ? 'all' : 'sample',
			limit: limit ? Number(limit) : undefined,
			mode: mode === 'direct' || mode === 'batch' ? mode : 'auto'
		});
		console.log(`Started ${created.id} (${created.item_count} items, ${created.mode})`);
		await waitFor(listJobs().find((job) => job.id === `run:${created.id}`)!);
		break;
	}
	case 'review-set':
		console.log(await createReviewSet(args[0], Number(args[1]), args[2] ? Number(args[2]) : undefined));
		break;
	case 'review-set-weighted':
		console.log(await createFileWeightedReviewSet(args[0], Number(args[1]), (args[2] ?? '').split(',').filter(Boolean), args[3] ? Number(args[3]) : undefined));
		break;
	case 'export':
		await waitFor(startJob('export', 'export', 'Export JSON summaries', args[0] === 'reviews' ? exportReviews : args[0] === 'rq1' ? exportRq1 : args[0] === 'rq2' ? exportRq2 : exportAll));
		break;
	case 'rq3-sample':
		console.log(await createRq3Sample(args[0] ? Number(args[0]) : undefined));
		break;
	case 'rq3-analyze':
		analyzeRq3();
		break;
	case 'rq3-scale-sample':
		console.log(await createRq3ScaleSample(args[0] ? Number(args[0]) : undefined));
		break;
	case 'rq3-code':
		await codeRq3(args[0] as Rq3ModelSet, args[1] ? Number(args[1]) : undefined);
		break;
	case 'rq3-compare':
		compareRq3Model(args[0] === 'validation' ? 'validation' : 'calibration');
		break;
	case 'sql':
		console.table(await all(args.join(' ')));
		break;
	default:
		console.log('Commands: ingest <step> | github <scope> | run <task> <scope> [limit] [mode] | review-set <run id> <size> [seed] | review-set-weighted <run id> <size per code> <code,code> [seed] | export [reviews|rq1|rq2] | rq3-sample [seed] | rq3-analyze | rq3-code <set> [limit] | rq3-compare <set> | sql <query>');
}
