# AGENTS.md

Keep this file current: if a change makes anything here wrong or incomplete, update it in the same change.

## Tech Stack

See the Tech Stack section of `README.md`. If you add, remove, or change a core technology, update it in the same change.

Most of this tech stack had a recent major version, so your training data is likely stale. When unsure about an API, check the official docs instead of guessing.

## Deployment

The app runs on Cloudflare Workers through `@sveltejs/adapter-cloudflare`. The Worker is configured in `wrangler.jsonc`.

- GitHub Actions deploys every push to `main` to production (`.github/workflows/deploy-production.yml`).
- Every pull request from this repository gets its own Workers Preview named `pr-<number>`, shown on the pull request as a deployment (`.github/workflows/deploy-preview.yml`).
- Server code runs in the Workers runtime, not Node, so check that any dependency or Node API you add works there.
- Cloudflare bindings (env vars, KV, D1, R2 and so on) are declared in `wrangler.jsonc` and reached through `event.platform.env` in server code. Type them in `App.Platform` in `src/app.d.ts`.
- To try the production build in the Workers runtime locally, run `npm run build` and then `npx wrangler dev`.

## Skills

- Use the **svelte-code-writer** and **svelte-core-bestpractices** skills whenever you write or edit Svelte code. Remote functions are enabled, so use those. The enhanced-img plugin is added, so use that for images. Always check the official docs.
- Use the **shadcn-svelte** skill whenever you add or change UI. The component source lives in `src/lib/components/ui` and is ours to change: add components with the CLI as needed and edit existing ones freely.
- If a skill is missing, say so in your reply and ask the user to install it.
