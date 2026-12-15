# cs520: What do developers codify in agent skills?

CS 520 (UMass Amherst, Fall 2026) final project for the [MSR 2027 Mining Challenge](https://2027.msrconf.org/track/msr-2027-mining-challenge), on the [GitSkills](https://huggingface.co/datasets/mvaccargiu/gitskills) dataset of 3.8M agent skill files (SKILL.md) from 282k GitHub repositories. Team: Nolan Carreiro, Walter Lloyd, Oleg Polin, Grigory Shvechkov.

Live at **[cs520.nolantatum6.workers.dev](https://cs520.nolantatum6.workers.dev)**: what we found, how the pipeline works, how the labels were checked, the taxonomy exactly as the model sees it, and an explorer for every classification run.

The longer write-ups live in `docs/`: [analysis.md](docs/analysis.md) (the full analysis plan and known limits), [process.md](docs/process.md) (every pipeline step and the timeline) and [decisions.md](docs/decisions.md) (every decision and why).

## Research questions

1. **What do developers codify?** A purpose taxonomy of skills and a context taxonomy of the repositories they live in (operational project, catalog, template, demo, product companion, personal configuration).
2. **How much is copied exactly?** How much each purpose appears as exact copies across GitHub owners, with and without catalogs.
3. **Can it be generalized?** For 3 common tasks, whether one general skill could replace the versions from different owners. Two of us read 30 versions, then Claude coded 600 more with the same rules.

## How it works

The web app (this SvelteKit site) documents the project and shows results. The categorization runs locally:

1. `pipeline/` loads GitSkills into a local DuckDB file (`data/gitskills.duckdb`, never committed): the authors' 13k-skill uniform sample, then metadata of the full dataset, then full text.
2. It fetches README excerpts, topics and template flags for repositories through the GitHub GraphQL API, using your `gh` login.
3. It classifies each unique skill (purpose) and each repository (context) with Claude Haiku 5.5, using the versioned codebooks in `src/lib/taxonomy/`. Small runs call the API directly; large runs use the Message Batches API.
4. A reviewer checks a random sample of labels (a blind guess first, then a verdict). The guess is the top-level group for skills and the exact code for repositories. Two people reviewed the same 50 random purpose labels, two the same 50 random repository labels, and one a draw of 40 catalogs and personal configurations weighted by file count. The Checks page shows the results and the known limits.
5. It exports small JSON summaries to `src/lib/data/`, which are committed and rendered by the deployed site.

## Reproduce the results

The results in the report come from JSON files in `src/lib/data/`, and each file has one command that writes it:

| Result | Command (`npm run pipeline:cli -- …`) | Output |
|---|---|---|
| RQ1: purposes, catalogs, projects against catalogs | `export rq1` | `rq1.json` |
| RQ1: repository types | `export` | `results/context-20261018-144151.json` |
| RQ2: exact copies | `export rq2` | `rq2.json` |
| Label checks: accuracy and Cohen's κ | `export reviews` | `reviews.json` |
| RQ3: reader agreement, model check, 600 coded versions, χ² | `rq3-analyze` | `rq3.json` |

### Quick check: no data, API key or cost

This recomputes every RQ3 number from the readers' forms and the model's codings in `docs/rq3/`:

```sh
npm i
npm run pipeline:cli -- rq3-analyze
```

Only the timestamp in `rq3.json` should change.

The label checks can be recomputed from `docs/review-labels.csv`, which has each reviewer's blind guess, their verdict and the model's code. Skill guesses are compared with the first letter of the model's code, repository guesses with the whole code.

### Full run

The other commands need the labeled database, which is too large for the repository. Rebuilding it takes about 33 GB of disk, $610 in Claude API fees and a day or more. GitSkills is [on Hugging Face](https://huggingface.co/datasets/mvaccargiu/gitskills), and `ingest` downloads it for you (we used revision `ebab174`).

> **Careful:** `export` overwrites the committed results with whatever is in your local database. Undo it with `git checkout src/lib/data`.

1. Meet the requirements under [Running the pipeline](#running-the-pipeline) and set your API key in `.env`, but don't start the server yet. Load the data:

   ```sh
   npm run pipeline:cli -- ingest sample
   npm run pipeline:cli -- ingest metadata
   npm run pipeline:cli -- ingest full
   npm run pipeline:cli -- github all
   ```

2. Start the server with `npm run pipeline`. In a second terminal (Bash), run these one at a time, waiting for each to finish. Run IDs are in each response and on the Control page.

   ```sh
   api=http://127.0.0.1:5174/api/runs

   # Label every skill and every repository with Claude Haiku 5.5
   curl $api -d '{"task":"purpose","scope":"all","taxonomyId":"purpose-v3","mode":"batch"}'
   curl $api -d '{"task":"context","scope":"all","mode":"batch"}'

   # Retry the items Haiku refused, for both runs: first on Sonnet 5.5, then on Opus 5.5
   curl $api/RUN_ID/fallback -d '{"model":"claude-sonnet-5-5"}'
   curl $api/RUN_ID/fallback -d '{"model":"claude-opus-5-5"}'

   # Relabel the less certain code construction skills, then merge them into the final labels
   curl $api -d '{"task":"purpose","scope":"rerun","fromRun":"PURPOSE_RUN_ID","codePrefix":"A","confidences":["medium","low"],"taxonomyId":"purpose-v4","mode":"batch"}'
   curl $api/merge -d '{"base":"PURPOSE_RUN_ID","override":"RELABEL_RUN_ID"}'
   ```

3. Stop the server and run `export rq1` and `export rq2`. A rebuilt database has no human reviews, so use the CSV above for those. To redraw the RQ3 samples, first put your own run IDs at the top of `pipeline/lib/rq3.ts`.

A new run won't match ours exactly, because the model doesn't always give the same label (81–85% of codes matched between two runs), and GitHub READMEs change.

## Running the pipeline

Requirements: Node 24+, the GitHub CLI logged in (`gh auth login`), and an Anthropic API key.

```sh
npm i
cp .env.example .env   # then set ANTHROPIC_API_KEY
npm run pipeline       # terminal 1: local pipeline server on 127.0.0.1:5174
npm run dev            # terminal 2: open http://localhost:5173/control
```

Long runs survive restarts. If the pipeline server stops (shutdown, sleep, crash), start it again with `npm run pipeline`: runs that were in progress resume on their own, download every batch that finished in the meantime (Anthropic keeps batch results for 29 days), and submit the rest. The server's output goes to the terminal; when started detached on Windows we redirect it to `data/pipeline*.log`.

On the Control page: load the sample and metadata, fetch GitHub signals, start runs, create review sets, and export. Commit `src/lib/data/` to publish results. The same steps work from the command line (stop `npm run pipeline` first; only one process can open the database):

```sh
npm run pipeline:cli -- ingest sample      # then: ingest metadata, ingest full
npm run pipeline:cli -- github sample      # or: github all (several hours)
npm run pipeline:cli -- run purpose sample 200
npm run pipeline:cli -- run context sample 200
npm run pipeline:cli -- review-set RUN_ID 50
npm run pipeline:cli -- review-set-weighted RUN_ID 20 P2,U1   # repository runs only
npm run pipeline:cli -- export             # or: export reviews, export rq1, export rq2 (only those summaries)
npm run pipeline:cli -- rq3-sample 1       # the RQ3 reading sample (docs/rq3.md); texts go to data/rq3/
npm run pipeline:cli -- rq3-scale-sample 2 # 200 more versions per task for the model (data/rq3-scale/)
npm run pipeline:cli -- rq3-code validation  # Claude codes a set (calibration, validation or scale) into docs/rq3/model-<set>.csv
npm run pipeline:cli -- rq3-compare validation  # the model against the readers
npm run pipeline:cli -- rq3-analyze       # RQ3 agreement and results from the forms, final.csv and the model codings
```

## Tech Stack

- **[Svelte](https://svelte.dev)** (Svelte 5) - frontend framework
- **[SvelteKit](https://svelte.dev/docs/kit)** (SvelteKit 3) - full-stack framework, with remote functions
- **[Tailwind CSS](https://tailwindcss.com)** (Tailwind 4) - styling
- **[shadcn-svelte](https://shadcn-svelte.com)** - UI components (built on **[bits-ui](https://bits-ui.com)**)
- **[Fontsource](https://fontsource.org)** - self-hosted Inter (body) and Plus Jakarta Sans (headings)
- **[mode-watcher](https://mode-watcher.sveltekit.io)** - dark mode, following the system theme by default
- **[Cloudflare Workers](https://developers.cloudflare.com/workers)** - hosting, deployed with GitHub Actions
- **[DuckDB](https://duckdb.org)** (`@duckdb/node-api`) - local analytical database for the pipeline
- **[Claude API](https://platform.claude.com/docs)** (`@anthropic-ai/sdk`) - Claude Haiku 5.5 for labels, Claude Opus 5.5 for the RQ3 coding
- **[Valibot](https://valibot.dev)** - validation of remote function arguments

## Getting Started

```sh
npm i
npm run dev
```

## Data and AI use

Skill texts stay in the local database because many source repositories have no license; only aggregates, metadata and model-written summaries are published. As the course's AI policy requires us to disclose: Claude Haiku 5.5 wrote the labels (Claude Sonnet 5.5 and Opus 5.5 labeled the few it refused), Claude Opus 5.5 coded the 600 extra RQ3 versions, and the pipeline and site were built with help from Claude Code.
