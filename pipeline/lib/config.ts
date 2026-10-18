import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Local secrets (ANTHROPIC_API_KEY). The file is gitignored; see .env.example.
for (const file of ['.env', '.env.local']) {
	const path = join(ROOT, file);
	if (existsSync(path)) process.loadEnvFile(path);
}

/** Everything large or license-restricted stays here and is never committed. */
export const DATA_DIR = join(ROOT, 'data');
export const RAW_DIR = join(DATA_DIR, 'raw');
export const DB_PATH = join(DATA_DIR, 'gitskills.duckdb');
/** Small JSON summaries that are committed and rendered by the web app. */
export const EXPORT_DIR = join(ROOT, 'src', 'lib', 'data');

export const PIPELINE_PORT = Number(process.env.PIPELINE_PORT ?? 5174);

export const DATASET = {
	hfRepo: 'mvaccargiu/gitskills',
	sampleZipUrl: 'https://github.com/giuseppedestefanis/gitskills-sample/raw/main/agent_skills_sample.zip',
	paper: 'https://arxiv.org/abs/2608.10906',
	zenodoDoi: '10.5281/zenodo.21875637'
};

export const DEFAULT_MODEL = 'claude-haiku-5-5';

export function ensureDir(path: string): string {
	mkdirSync(path, { recursive: true });
	return path;
}
