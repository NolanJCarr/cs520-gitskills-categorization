// Shapes returned by the local pipeline server (pipeline/server.ts) to the Control and Review pages.

export interface PipelineJob {
	id: string;
	kind: string;
	title: string;
	status: 'running' | 'done' | 'failed' | 'cancelled';
	progress?: { done: number; total: number; unit: string };
	startedAt: string;
	finishedAt?: string;
	error?: string;
	log: string[];
}

export interface PipelineRun {
	id: string;
	task: 'purpose' | 'context';
	taxonomy_id: string;
	model: string;
	effort: string;
	thinking: string;
	mode: 'direct' | 'batch';
	scope: string;
	item_limit: number | null;
	note: string | null;
	status: string;
	item_count: number;
	done: number;
	errors: number;
	submitted: number;
	created_at: string;
	finished_at: string | null;
	costUsd: number;
}

export interface ReviewSetRow {
	id: string;
	run_id: string;
	size: number;
	created_at: string;
	task: 'purpose' | 'context';
	reviews: number;
	reviewers: number;
}

export type PipelineStatus =
	| { online: false; reason: 'deployed' | 'not-running' }
	| {
			online: true;
			stage: 'none' | 'sample' | 'metadata' | 'full';
			revision: string | null;
			counts: {
				files: number;
				skills: number;
				withText: number;
				sample: number;
				repos: number;
				githubFetched: number;
				sampleRepos: number;
				sampleReposFetched: number;
			};
			apiKey: boolean;
			githubUser: string | null;
			jobs: PipelineJob[];
			runs: PipelineRun[];
			reviewSets: ReviewSetRow[];
	  };

export interface LabelRow {
	item_id: string;
	name: string;
	primary_code: string | null;
	secondary_code: string | null;
	confidence: string | null;
	error: string | null;
	summary: string | null;
	justification: string | null;
}

export type ReviewItem =
	| { done: true; progress: { done: number; total: number }; task: 'purpose' | 'context'; taxonomyId: string }
	| {
			done: false;
			progress: { done: number; total: number };
			task: 'purpose' | 'context';
			taxonomyId: string;
			itemId: string;
			position: number;
			name: string | null;
			url: string | null;
			input: string;
			label: Record<string, unknown> | null;
	  };
