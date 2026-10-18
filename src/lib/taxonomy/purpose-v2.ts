import type { Taxonomy } from './types.ts';

// Second purpose codebook, revised from pilot 1 (100 sample skills labeled with purpose-v1).
// Codes keep their v1 meaning where possible so runs stay comparable; M7 is new.
export const purposeV2: Taxonomy = {
	id: 'purpose-v2',
	task: 'purpose',
	version: 2,
	promptVersion: 2,
	createdAt: '2026-10-18',
	changelog:
		'Revised after pilot 1. The model now writes its justification before choosing a code, because in pilot 1 several justifications named a better code than the one chosen. New M7 for professional domain practice (law, medicine, tax), which pilot 1 scattered over K1, J2 and M2. New content_quality facet so mass-generated domain boilerplate keeps its domain code instead of landing in Z1 or C4. H3 is limited to software work, M2 now covers marketing and strategy, F4 covers IT administration, J3 covers agent and LLM evaluation, and secondary codes need a substantial second purpose.',
	precedence: [
		'Label the main outcome the skill produces when it is used, not the topics it mentions in passing, and not the form of the text (a list of rules about spreadsheets is still about spreadsheets).',
		'Domain beats form: a skill written as rules, a persona or a checklist gets the code of the domain task it serves. J4 is only for how the agent should behave in general, across tasks.',
		'A skill that teaches how to use a specific framework, library, product or platform is A5, unless it targets one narrower activity (testing, deployment, security, ...) — then use that activity.',
		'H3 is for planning software work. Business plans, strategy canvases and financial models are M2; research and literature work is M3, even when it uses subagents.',
		'Security-focused review or hardening is G1, not B1. Threat models are G1.',
		'"Write tests, run them, fix failures" loops are C3; writing tests only is C1 or C2. Evaluating LLM or agent behaviour (evals, benchmarks of prompts, skills or memory) is J3, not C4.',
		'Investigating a specific bug or failure is D; setting up monitoring or alerts is F5. System and IT administration (Active Directory, servers, networks) is F4.',
		'Operating an external product through its API or CLI (Slack, Notion, Stripe, ...) is L1, unless the skill builds software on top of it (then A or J3). Office files (PDF, DOCX, XLSX, PPTX) are always L3.',
		'Skills about how the agent itself plans, delegates or remembers are J2; skills that create, audit or manage other skills, prompts, rules or agent configs are J1.',
		'Knowledge about one specific codebase (architecture notes, generated maps of its code areas, glossary, local conventions) is I2.',
		'Work in law, medicine, tax or accounting, and other regulated professions is M7. Science and engineering computation or methodology is K5.',
		'Mass-generated templates with generic bullets still get the code of their stated domain; mark them with content_quality "generic_boilerplate". Use Z2 only for empty, placeholder, test or broken files, and Z1 only for real skills that fit nothing.',
		'Give a secondary code only when a substantial part of the skill (roughly a third or more) serves a clearly different purpose. Most skills have none.'
	],
	groups: [
		{
			code: 'A',
			name: 'Code construction',
			description: 'Producing new or changed product code.',
			leaves: [
				{ code: 'A1', name: 'Feature implementation', definition: 'Implement features or changes end to end in an existing codebase, including plugins and extensions for a platform.', includes: 'implement feature, add endpoint and UI together, build a bot plugin', excludes: 'new project setup (A2); tests only (C1)' },
				{ code: 'A2', name: 'Project and module scaffolding', definition: 'Create new projects, packages, modules or boilerplate from a template or generator.', includes: 'create-app, new service skeleton, add a module with the standard layout' },
				{ code: 'A3', name: 'Frontend and UI development', definition: 'Build user interfaces: components, styling, layouts, design-system usage, client state, mobile UI.', includes: 'React/Vue/Svelte/Flutter components, Tailwind, shadcn', excludes: 'graphic design without code (M6)' },
				{ code: 'A4', name: 'Backend, API and data layer', definition: 'Server-side code: APIs, services, database schemas, migrations, ORMs, event handlers and projections.', includes: 'REST/GraphQL endpoints, Prisma/Drizzle schema, SQL migrations', excludes: 'analytical SQL for insight (K4)' },
				{ code: 'A5', name: 'Framework, library and platform usage', definition: 'Reference guidance for using a language, framework, library, product or platform correctly: idioms, APIs, configuration schemas, best practices.', includes: '"React best practices", "Go style guide", how to configure a workflow-builder node', excludes: 'conventions of one specific repo (I2)' },
				{ code: 'A6', name: 'Code migration and porting', definition: 'Move code between languages, frameworks or major versions; codemods; converting code from one platform to another.', includes: 'Vue 2 to 3, JS to TS, Python strategy to Pine Script', excludes: 'routine dependency bumps (B5)' }
			]
		},
		{
			code: 'B',
			name: 'Code quality and maintenance',
			description: 'Keeping existing code healthy.',
			leaves: [
				{ code: 'B1', name: 'Code review', definition: 'Review code or diffs for correctness, quality and style, producing findings, including audits of an implementation against its plan.', excludes: 'security review (G1); responding to review comments (E2)' },
				{ code: 'B2', name: 'Refactoring and tech debt', definition: 'Restructure or simplify code without changing behaviour; find, track and remove dead code and tech debt.' },
				{ code: 'B3', name: 'Linting, formatting and type fixes', definition: 'Run or fix linters, formatters, type checkers and static analysis findings.' },
				{ code: 'B4', name: 'Performance optimization', definition: 'Profile and improve speed, memory, bundle size or query performance.', excludes: 'cloud cost reduction (F4)' },
				{ code: 'B5', name: 'Dependency management', definition: 'Add, upgrade, audit or deduplicate packages and lockfiles.' }
			]
		},
		{
			code: 'C',
			name: 'Testing and verification',
			description: 'Checking that software works.',
			leaves: [
				{ code: 'C1', name: 'Unit and integration tests', definition: 'Write or improve unit and integration tests.' },
				{ code: 'C2', name: 'End-to-end and UI testing', definition: 'Browser, E2E, visual or UI tests and UI testing strategy (Playwright, Cypress, ...).', excludes: 'browser automation not for testing (L2)' },
				{ code: 'C3', name: 'Test-driven and fix-the-tests loops', definition: 'TDD workflows, or run tests and fix failures until green.' },
				{ code: 'C4', name: 'Verification and QA checklists', definition: 'Check software work before declaring it done: acceptance criteria, smoke checks, manual QA steps.', excludes: 'evaluating LLM or agent behaviour (J3); validating scientific results (K5)' }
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
				{ code: 'E2', name: 'Branches, pull requests and review responses', definition: 'Branching, worktrees, rebasing, opening or describing PRs, fetching and answering review comments, merging.' },
				{ code: 'E3', name: 'Issues and project tracking', definition: 'Create, triage or update issues and tickets (GitHub Issues, Jira, Linear).' },
				{ code: 'E4', name: 'Releases and changelogs', definition: 'Versioning, changelogs, release notes, tagging and publishing packages.' }
			]
		},
		{
			code: 'F',
			name: 'Build, CI/CD and operations',
			description: 'Getting software built, shipped and running.',
			leaves: [
				{ code: 'F1', name: 'Build and dev environment', definition: 'Build systems, local environment setup, running the project\'s own dev tooling and commands.' },
				{ code: 'F2', name: 'CI pipelines', definition: 'Configure or fix CI workflows (GitHub Actions, GitLab CI, ...).' },
				{ code: 'F3', name: 'Deployment and hosting', definition: 'Deploy to a platform (Vercel, Cloudflare, AWS, Fly, ...) and manage environments.' },
				{ code: 'F4', name: 'Infrastructure, IT administration and containers', definition: 'Infrastructure as code, Docker, Kubernetes, cloud resources and cost, servers, networks and directory services.', includes: 'Terraform, Active Directory, cloud cost optimization, running a service in a container' },
				{ code: 'F5', name: 'Monitoring and operations', definition: 'Observability setup, alerts, runbooks and routine operational tasks.' }
			]
		},
		{
			code: 'G',
			name: 'Security and compliance',
			description: 'Protecting systems and meeting obligations.',
			leaves: [
				{ code: 'G1', name: 'Security review and hardening', definition: 'Threat models, finding and fixing vulnerabilities, secure coding, secrets, auth and permission configuration.' },
				{ code: 'G2', name: 'Offensive security', definition: 'Penetration testing, red teaming, CTF challenges, exploit analysis.' },
				{ code: 'G3', name: 'Compliance, privacy and licensing', definition: 'Regulatory, privacy, licensing or accessibility compliance of software and data.', excludes: 'legal practice for clients (M7)' }
			]
		},
		{
			code: 'H',
			name: 'Requirements, design and planning',
			description: 'Deciding what software to build and how.',
			leaves: [
				{ code: 'H1', name: 'Specs and requirements', definition: 'Write or check PRDs, user stories, specifications, scope and acceptance criteria for software.' },
				{ code: 'H2', name: 'Architecture and system design', definition: 'Technical design, evaluating technical options, architecture decisions (ADRs), API and data model design.' },
				{ code: 'H3', name: 'Software task planning', definition: 'Turn software goals into implementation plans, slices, task lists, milestones or estimates.', excludes: 'business planning (M2); research (M3); how the agent plans its own turn (J2)' }
			]
		},
		{
			code: 'I',
			name: 'Documentation and project knowledge',
			description: 'Writing down and passing on knowledge about software.',
			leaves: [
				{ code: 'I1', name: 'Code and API documentation', definition: 'Write READMEs, docstrings, API references and user docs for software.' },
				{ code: 'I2', name: 'Project context and onboarding', definition: 'Knowledge about one specific codebase or organisation: architecture notes, generated maps of its code areas, domain glossary, local conventions, how to work in this repo.' },
				{ code: 'I3', name: 'Technical writing and diagrams', definition: 'Tutorials, technical articles, explanations and diagrams (Mermaid, PlantUML, ...).' }
			]
		},
		{
			code: 'J',
			name: 'Agent and AI engineering',
			description: 'Working on agents, prompts and LLM systems themselves.',
			leaves: [
				{ code: 'J1', name: 'Skill, prompt and agent configuration', definition: 'Create, improve, audit or manage skills, prompts, subagents, hooks, CLAUDE.md/AGENTS.md or rule files.' },
				{ code: 'J2', name: 'Agent workflow orchestration', definition: 'How the agent plans its own work, delegates to subagents, manages context and memory, hands off sessions or runs multi-agent loops.' },
				{ code: 'J3', name: 'LLM apps, evals and MCP development', definition: 'Build or evaluate software that uses LLMs: SDK integration, RAG, evals and benchmarks of prompts, agents or memory, MCP servers and clients.' },
				{ code: 'J4', name: 'Agent conduct and persona', definition: 'General behaviour rules for the agent across tasks: communication style, guardrails, meta-rules, role-play persona.' }
			]
		},
		{
			code: 'K',
			name: 'Data, ML and scientific computing',
			description: 'Working with data, models and science.',
			leaves: [
				{ code: 'K1', name: 'Data processing and ETL', definition: 'Clean, transform, convert or move datasets; pipelines and extraction of data for later analysis.' },
				{ code: 'K2', name: 'Data analysis and visualization', definition: 'Explore data, statistics, charts, dashboards and notebooks.' },
				{ code: 'K3', name: 'Machine learning', definition: 'Train, fine-tune, evaluate or deploy ML models (non-LLM-app work).' },
				{ code: 'K4', name: 'Analytical SQL and BI', definition: 'Query warehouses or databases to answer questions; BI tools.' },
				{ code: 'K5', name: 'Scientific and engineering computation', definition: 'Methods, simulations, analyses and validation in natural science, engineering disciplines and quantitative finance.', includes: 'bioinformatics, physics, civil engineering FEA, quantitative portfolio methods' }
			]
		},
		{
			code: 'L',
			name: 'Tool and service operation',
			description: 'Using existing software or services on the user\'s behalf.',
			leaves: [
				{ code: 'L1', name: 'SaaS and API operation', definition: 'Operate external products through their API or CLI: Slack, Notion, Google Workspace, Stripe, CRMs, payment and finance APIs, ...' },
				{ code: 'L2', name: 'Browser automation and scraping', definition: 'Drive a browser or fetch web pages to act or extract information.', excludes: 'UI tests (C2)' },
				{ code: 'L3', name: 'Office documents and file formats', definition: 'Create, read or edit PDF, DOCX, XLSX, PPTX and similar files, including rules for doing it reliably.' },
				{ code: 'L4', name: 'Media generation and processing', definition: 'Generate or edit images, audio, video or 3D assets.' },
				{ code: 'L5', name: 'OS and device automation', definition: 'Local files, shell utilities, desktop apps, devices and home automation.' }
			]
		},
		{
			code: 'M',
			name: 'Non-software knowledge work',
			description: 'Work outside software development.',
			leaves: [
				{ code: 'M1', name: 'Writing and content', definition: 'Articles, social posts, copywriting, editing and creative writing.' },
				{ code: 'M2', name: 'Business, marketing and strategy', definition: 'Sales, marketing and growth, product management, HR, operations, business plans, strategy and financial planning for a business.' },
				{ code: 'M3', name: 'Research and information gathering', definition: 'Search, read and synthesise information: web or literature research, knowledge bases, summaries, fact checks.' },
				{ code: 'M4', name: 'Education and tutoring', definition: 'Teach, quiz or explain concepts to a learner; lesson plans.' },
				{ code: 'M5', name: 'Personal productivity and lifestyle', definition: 'Notes, idea capture, calendars, email triage, health, cooking, travel, games and hobbies.' },
				{ code: 'M6', name: 'Visual and UX design', definition: 'Design critique, branding, UX research and visual design that is not UI code.' },
				{ code: 'M7', name: 'Professional domain practice', definition: 'Expert work in law, medicine and care, tax and accounting, and other regulated professions.', includes: 'client intake for lawyers, clinical rounds, tax and GST computations' }
			]
		},
		{
			code: 'Z',
			name: 'Residual',
			description: 'Skills that cannot be placed.',
			leaves: [
				{ code: 'Z1', name: 'Other', definition: 'A real, substantive skill that fits none of the codes above.' },
				{ code: 'Z2', name: 'Unclassifiable or stub', definition: 'Empty, placeholder, test fixture, template with unfilled blanks, corrupted or too little text to tell.' }
			]
		}
	]
};
