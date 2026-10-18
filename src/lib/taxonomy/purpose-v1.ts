import type { Taxonomy } from './types.ts';

// Seed taxonomy for skill PURPOSE: what job the skill gets done when an agent uses it.
// Built from SWEBOK knowledge areas, the lifecycle stages of Cao et al. (arXiv 2607.09065),
// the skills.sh categories of Ling et al. (arXiv 2602.08004) and the context-file categories
// of Chatlatanagulchai et al. (arXiv 2511.12884). Later versions are revised from pilot runs.
export const purposeV1: Taxonomy = {
	id: 'purpose-v1',
	task: 'purpose',
	version: 1,
	promptVersion: 1,
	createdAt: '2026-10-18',
	changelog: 'Seed version drafted from prior taxonomies before any pilot run.',
	precedence: [
		'Label the main outcome the skill produces when it is used, not the topics it mentions in passing.',
		'A skill that teaches how to write code for a specific framework or library is A5, unless it targets one narrower activity (testing, deployment, security, ...) — then use that activity.',
		'Security-focused review or hardening is G1, not B1.',
		'"Write tests, run them, fix failures" loops are C3; writing tests only is C1 or C2.',
		'Investigating a specific bug or failure is D; setting up monitoring or alerts is F5.',
		'Operating an external product through its API or CLI (Slack, Notion, Stripe, ...) is L1, unless the skill builds software on top of it (then A or J3).',
		'Skills about how the agent itself should behave, plan, delegate or remember are J2/J4; skills that create other skills, prompts or agent configs are J1.',
		'Project-specific knowledge dumps ("how this repo works", domain glossary, conventions of this codebase) are I2.',
		'Use Z2 only for empty, placeholder, test or broken files; use Z1 for real skills that fit nothing.'
	],
	groups: [
		{
			code: 'A',
			name: 'Code construction',
			description: 'Producing new or changed product code.',
			leaves: [
				{ code: 'A1', name: 'Feature implementation', definition: 'Implement features or changes end to end in an existing codebase.', includes: 'implement feature, add endpoint and UI together, follow project conventions while coding', excludes: 'new project setup (A2); tests only (C1)' },
				{ code: 'A2', name: 'Project and module scaffolding', definition: 'Create new projects, packages, modules or boilerplate from a template or generator.', includes: 'create-app, new service skeleton, add a module with the standard layout' },
				{ code: 'A3', name: 'Frontend and UI development', definition: 'Build user interfaces: components, styling, layouts, design-system usage, client state.', includes: 'React/Vue/Svelte components, Tailwind, shadcn, accessibility fixes in UI code', excludes: 'graphic design without code (M6)' },
				{ code: 'A4', name: 'Backend, API and data layer', definition: 'Server-side code: APIs, services, database schemas, migrations, ORMs, queries inside applications.', includes: 'REST/GraphQL endpoints, Prisma/Drizzle schema, SQL migrations', excludes: 'analytical SQL for insight (K4)' },
				{ code: 'A5', name: 'Framework and language conventions', definition: 'Reference guidance so generated code follows the idioms or best practices of a language, framework or library.', includes: '"React best practices", "Go style guide", "how to use library X correctly"', excludes: 'conventions of one specific repo (I2)' },
				{ code: 'A6', name: 'Code migration and porting', definition: 'Move code between languages, frameworks or major versions; codemods.', includes: 'Vue 2 to 3, JS to TS, framework upgrade guides', excludes: 'routine dependency bumps (B5)' }
			]
		},
		{
			code: 'B',
			name: 'Code quality and maintenance',
			description: 'Keeping existing code healthy.',
			leaves: [
				{ code: 'B1', name: 'Code review', definition: 'Review code or diffs for correctness, quality and style, producing findings.', excludes: 'security review (G1); responding to review comments (E2)' },
				{ code: 'B2', name: 'Refactoring and simplification', definition: 'Restructure or simplify code without changing behaviour; remove dead code and tech debt.' },
				{ code: 'B3', name: 'Linting, formatting and type fixes', definition: 'Run or fix linters, formatters, type checkers and static analysis findings.' },
				{ code: 'B4', name: 'Performance optimization', definition: 'Profile and improve speed, memory, bundle size or query performance.' },
				{ code: 'B5', name: 'Dependency management', definition: 'Add, upgrade, audit or deduplicate packages and lockfiles.' }
			]
		},
		{
			code: 'C',
			name: 'Testing and verification',
			description: 'Checking that software works.',
			leaves: [
				{ code: 'C1', name: 'Unit and integration tests', definition: 'Write or improve unit and integration tests.' },
				{ code: 'C2', name: 'End-to-end and UI testing', definition: 'Browser, E2E, visual or UI tests (Playwright, Cypress, ...).', excludes: 'browser automation not for testing (L2)' },
				{ code: 'C3', name: 'Test-driven and fix-the-tests loops', definition: 'TDD workflows, or run tests and fix failures until green.' },
				{ code: 'C4', name: 'Verification and QA checklists', definition: 'Check work before declaring it done: acceptance criteria, smoke checks, manual QA steps.' }
			]
		},
		{
			code: 'D',
			name: 'Debugging and troubleshooting',
			description: 'Finding out why something is broken.',
			leaves: [
				{ code: 'D1', name: 'Systematic debugging', definition: 'Methodical root-cause analysis of bugs in code.', includes: 'reproduce, hypothesize, bisect, fix' },
				{ code: 'D2', name: 'Logs, errors and incident investigation', definition: 'Investigate production incidents, logs, traces, crash reports or error trackers.', excludes: 'setting up monitoring (F5)' }
			]
		},
		{
			code: 'E',
			name: 'Version control and collaboration',
			description: 'Git and team workflow around code.',
			leaves: [
				{ code: 'E1', name: 'Commits and commit messages', definition: 'Stage changes and write commit messages, e.g. conventional commits.' },
				{ code: 'E2', name: 'Branches, pull requests and review responses', definition: 'Branching, worktrees, rebasing, opening or describing PRs, answering review comments, merging.' },
				{ code: 'E3', name: 'Issues and project tracking', definition: 'Create, triage or update issues and tickets (GitHub Issues, Jira, Linear).' },
				{ code: 'E4', name: 'Releases and changelogs', definition: 'Versioning, changelogs, release notes, tagging and publishing packages.' }
			]
		},
		{
			code: 'F',
			name: 'Build, CI/CD and operations',
			description: 'Getting software built, shipped and running.',
			leaves: [
				{ code: 'F1', name: 'Build and dev environment', definition: 'Build systems, local environment setup, running and configuring the dev toolchain.' },
				{ code: 'F2', name: 'CI pipelines', definition: 'Configure or fix CI workflows (GitHub Actions, GitLab CI, ...).' },
				{ code: 'F3', name: 'Deployment and hosting', definition: 'Deploy to a platform (Vercel, Cloudflare, AWS, Fly, ...) and manage environments.' },
				{ code: 'F4', name: 'Infrastructure and containers', definition: 'Infrastructure as code, Docker, Kubernetes, cloud resources and networking.' },
				{ code: 'F5', name: 'Monitoring and operations', definition: 'Observability setup, alerts, runbooks and routine operational tasks.' }
			]
		},
		{
			code: 'G',
			name: 'Security and compliance',
			description: 'Protecting systems and meeting obligations.',
			leaves: [
				{ code: 'G1', name: 'Security review and hardening', definition: 'Find and fix vulnerabilities, secure coding, secrets, auth and permission configuration.' },
				{ code: 'G2', name: 'Offensive security', definition: 'Penetration testing, red teaming, CTF challenges, exploit analysis.' },
				{ code: 'G3', name: 'Compliance, privacy and licensing', definition: 'Regulatory, privacy, licensing or accessibility compliance checks and documentation.' }
			]
		},
		{
			code: 'H',
			name: 'Requirements, design and planning',
			description: 'Deciding what to build and how.',
			leaves: [
				{ code: 'H1', name: 'Specs and requirements', definition: 'Write PRDs, user stories, specifications or spec-driven development documents.' },
				{ code: 'H2', name: 'Architecture and system design', definition: 'Technical design, architecture decisions (ADRs), API and data model design.' },
				{ code: 'H3', name: 'Task planning and breakdown', definition: 'Turn goals into implementation plans, task lists or estimates.', excludes: 'how the agent itself plans its own turn (J2)' }
			]
		},
		{
			code: 'I',
			name: 'Documentation and project knowledge',
			description: 'Writing down and passing on knowledge about software.',
			leaves: [
				{ code: 'I1', name: 'Code and API documentation', definition: 'Write READMEs, docstrings, API references and user docs for software.' },
				{ code: 'I2', name: 'Project context and onboarding', definition: 'Knowledge about one specific codebase or organisation: architecture notes, domain glossary, local conventions, how to work in this repo.' },
				{ code: 'I3', name: 'Technical writing and diagrams', definition: 'Tutorials, technical articles, explanations and diagrams (Mermaid, PlantUML, ...).' }
			]
		},
		{
			code: 'J',
			name: 'Agent and AI engineering',
			description: 'Working on agents, prompts and LLM systems themselves.',
			leaves: [
				{ code: 'J1', name: 'Skill, prompt and agent authoring', definition: 'Create or improve skills, prompts, subagents, CLAUDE.md/AGENTS.md or rule files.' },
				{ code: 'J2', name: 'Agent workflow orchestration', definition: 'How the agent plans, delegates to subagents, manages context and memory, hands off sessions or runs multi-agent loops.' },
				{ code: 'J3', name: 'LLM apps and MCP development', definition: 'Build software that uses LLMs: SDK integration, RAG, evals, MCP servers and clients.' },
				{ code: 'J4', name: 'Agent conduct and persona', definition: 'General behaviour rules, communication style, guardrails or role-play persona for the agent.' }
			]
		},
		{
			code: 'K',
			name: 'Data, ML and scientific computing',
			description: 'Working with data and models.',
			leaves: [
				{ code: 'K1', name: 'Data processing and ETL', definition: 'Clean, transform, convert or move datasets; pipelines and scraping output processing.' },
				{ code: 'K2', name: 'Data analysis and visualization', definition: 'Explore data, statistics, charts, dashboards and notebooks.' },
				{ code: 'K3', name: 'Machine learning', definition: 'Train, fine-tune, evaluate or deploy ML models (non-LLM-app work).' },
				{ code: 'K4', name: 'Analytical SQL and BI', definition: 'Query warehouses or databases to answer questions; BI tools.' },
				{ code: 'K5', name: 'Scientific and domain computation', definition: 'Bioinformatics, chemistry, physics, quantitative finance and other domain computations.' }
			]
		},
		{
			code: 'L',
			name: 'Tool and service operation',
			description: 'Using existing software or services on the user\'s behalf.',
			leaves: [
				{ code: 'L1', name: 'SaaS and API operation', definition: 'Operate external products through their API or CLI: Slack, Notion, Google Workspace, Stripe, CRMs, ...' },
				{ code: 'L2', name: 'Browser automation and scraping', definition: 'Drive a browser or fetch web pages to act or extract information.', excludes: 'UI tests (C2)' },
				{ code: 'L3', name: 'Office documents and file formats', definition: 'Create, read or edit PDF, DOCX, XLSX, PPTX and similar files.' },
				{ code: 'L4', name: 'Media generation and processing', definition: 'Generate or edit images, audio, video or 3D assets.' },
				{ code: 'L5', name: 'OS and device automation', definition: 'Local files, shell utilities, desktop apps, devices and home automation.' }
			]
		},
		{
			code: 'M',
			name: 'Non-software knowledge work',
			description: 'Work outside software development.',
			leaves: [
				{ code: 'M1', name: 'Writing and content', definition: 'Marketing copy, articles, social posts, editing and creative writing.' },
				{ code: 'M2', name: 'Business functions', definition: 'Sales, finance, legal, HR, product management, strategy and operations work.' },
				{ code: 'M3', name: 'Research and information gathering', definition: 'Search, read and synthesise information: web or literature research, summaries, fact checks.' },
				{ code: 'M4', name: 'Education and tutoring', definition: 'Teach, quiz or explain concepts to a learner.' },
				{ code: 'M5', name: 'Personal productivity and lifestyle', definition: 'Notes, calendars, email triage, health, cooking, travel, games and hobbies.' },
				{ code: 'M6', name: 'Visual and UX design', definition: 'Design critique, branding, UX research and visual design that is not UI code.' }
			]
		},
		{
			code: 'Z',
			name: 'Residual',
			description: 'Skills that cannot be placed.',
			leaves: [
				{ code: 'Z1', name: 'Other', definition: 'A real, substantive skill that fits none of the codes above.' },
				{ code: 'Z2', name: 'Unclassifiable or stub', definition: 'Empty, placeholder, test, template-with-blanks, corrupted or too little text to tell.' }
			]
		}
	]
};
