# AGENTS.md

Keep this file current: if a change makes anything here wrong or incomplete, update it in the same change.

## Tech Stack

See the Tech Stack section of `README.md`. If you add, remove, or change a core technology, update it in the same change.

Most of this tech stack had a recent major version, so your training data is likely stale. When unsure about an API, check the official docs instead of guessing.

## Deployment

The app runs on Cloudflare Workers, configured in `wrangler.jsonc` and deployed by the GitHub Actions workflows in `.github/workflows/`.

## Project layout

- `pipeline/` is the local categorization pipeline (Node 24 running TypeScript directly through type stripping, so use only erasable syntax and `.ts` import extensions). It is never deployed. `pipeline/server.ts` is the control server (`npm run pipeline`), `pipeline/cli.ts` the CLI (`npm run pipeline:cli -- <command>`). Type-check it with `npm run check`.
- `src/lib/taxonomy/` holds the versioned codebooks, system prompts and output schemas. Both the pipeline and the site import it, so keep it free of runtime imports other than its own files. Never change a published taxonomy version in place: add a new version file and register it in `index.ts`. Bump `PROMPT_VERSION` when the prompt wording changes.
- `src/lib/data/` holds the JSON summaries the pipeline exports. They are the only pipeline data the deployed site sees; do not hand-edit them.
- `src/lib/project.ts` is the short, plain-language narrative the site shows (research questions with their answers so far, known limits, milestones). Keep it short: the full analysis plan is in `docs/analysis.md`, the process and timeline in `docs/process.md`, and the decision log in `docs/decisions.md`. Update these when the project moves or a decision is made, newest decision first.
- The site is for a TA and classmates: lead with plain answers and charts, explain each statistic in words next to it, and put full tables behind an "All numbers" collapsible or in `docs/`.
- `src/routes/layout.css` defines every color as a token for light (`:root`) and dark (`.dark`). Use the semantic classes (`bg-card`, `text-muted-foreground`, `bg-data` for chart bars) and never `dark:` color overrides. mode-watcher (`<ModeWatcher>` in `src/routes/+layout.svelte`) follows the system theme until the visitor toggles it, and sets the `.dark` class before paint.
- Pages must work at phone width (375px) without horizontal page scroll. Wide tables get their own scroll container or a card list below `md`, and grid items holding long unbreakable text need `min-w-0`.
- `src/lib/pipeline.remote.ts` proxies the local-only Control and Review pages to the pipeline server and does nothing outside `npm run dev`.

## Data rules

- `data/` (the DuckDB file and raw downloads) is gitignored and must stay that way: it is several GB, and many skill texts come from repositories without a license. Only aggregates, metadata and short model-written summaries may be exported to `src/lib/data/`.
- Only one process can open the DuckDB file. Stop `npm run pipeline` before running CLI commands, and the other way round.
- `sample` is a reserved word in DuckDB; quote it when used as a column alias.

## Gotchas

- `npm install` (including the one the shadcn-svelte CLI runs) deletes the generated `node_modules/$app` folder. Run `npx svelte-kit sync` afterwards, or type checks fail with "File '$app/tsconfig' not found".
- The shadcn-svelte CLI cannot resolve `"extends": "$app/tsconfig"`. To add components, temporarily point `extends` in `tsconfig.json` at `./node_modules/$app/tsconfig.json`, run the CLI, then restore it.
- `$app/environment` and `$env/*` are deprecated in SvelteKit 3; use `$app/env`.
- Every `data-closed:animate-out` needs `data-closed:fill-mode-forwards` next to it, or the element flashes fully visible for a frame after its exit animation (bits-ui defers the unmount through `tick()`, which waits a frame under Svelte async mode; see huntabyte/bits-ui#2167). Components added with the shadcn-svelte CLI come without it, so add it by hand.

## Skills

- Use the **svelte-code-writer** and **svelte-core-bestpractices** skills whenever you write or edit Svelte code. Remote functions are enabled, so use those. The enhanced-img plugin is added, so use that for images. Always check the official docs.
- Use the **shadcn-svelte** skill whenever you add or change UI. The component source lives in `src/lib/components/ui` and is ours to change: add components with the CLI as needed and edit existing ones freely.
- Use the **claude-api** skill when changing how the pipeline calls Claude.
- If a skill is missing, say so in your reply and ask the user to install it.
