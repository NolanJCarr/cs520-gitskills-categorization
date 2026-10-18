// In-process registry of long-running jobs, so the web app can show live progress.
// Durable state (runs, batches, labels) lives in DuckDB; this only tracks what is running now.

export interface JobProgress {
	done: number;
	total: number;
	unit: string;
}

export interface Job {
	id: string;
	kind: string;
	title: string;
	status: 'running' | 'done' | 'failed' | 'cancelled';
	progress?: JobProgress;
	startedAt: string;
	finishedAt?: string;
	error?: string;
	log: string[];
}

export interface JobContext {
	signal: AbortSignal;
	log(message: string): void;
	progress(done: number, total: number, unit: string): void;
}

const jobs = new Map<string, Job>();
const controllers = new Map<string, AbortController>();
const MAX_LOG = 300;

export function listJobs(): Job[] {
	return [...jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export function isRunning(id: string): boolean {
	return jobs.get(id)?.status === 'running';
}

/** Starts `fn` in the background. Throws if a job with the same id is already running. */
export function startJob(id: string, kind: string, title: string, fn: (ctx: JobContext) => Promise<void>): Job {
	if (isRunning(id)) throw new Error(`${title} is already running`);
	const job: Job = { id, kind, title, status: 'running', startedAt: new Date().toISOString(), log: [] };
	const controller = new AbortController();
	jobs.set(id, job);
	controllers.set(id, controller);

	const ctx: JobContext = {
		signal: controller.signal,
		log(message) {
			const line = `${new Date().toISOString().slice(11, 19)} ${message}`;
			job.log.push(line);
			if (job.log.length > MAX_LOG) job.log.splice(0, job.log.length - MAX_LOG);
			console.log(`[${id}] ${message}`);
		},
		progress(done, total, unit) {
			job.progress = { done, total, unit };
		}
	};

	fn(ctx)
		.then(() => {
			job.status = controller.signal.aborted ? 'cancelled' : 'done';
		})
		.catch((error: unknown) => {
			job.status = controller.signal.aborted ? 'cancelled' : 'failed';
			job.error = error instanceof Error ? error.message : String(error);
			ctx.log(`ERROR ${job.error}`);
		})
		.finally(() => {
			job.finishedAt = new Date().toISOString();
			controllers.delete(id);
		});
	return job;
}

export function cancelJob(id: string): boolean {
	const controller = controllers.get(id);
	if (!controller) return false;
	controller.abort();
	return true;
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		const timer = setTimeout(resolve, ms);
		signal?.addEventListener('abort', () => {
			clearTimeout(timer);
			resolve();
		});
	});
}
