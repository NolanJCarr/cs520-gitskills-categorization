import type { Taxonomy } from './types.ts';

// Seed taxonomy for repository CONTEXT: what kind of repository a skill lives in.
// Classified per repository, then joined to every skill copy in that repository.
// The GitSkills paper (arXiv 2608.10906) names operational projects, catalogs, templates
// and demonstrations; product companions and personal configuration are added from inspection.
export const contextV1: Taxonomy = {
	id: 'context-v1',
	task: 'context',
	version: 1,
	promptVersion: 1,
	createdAt: '2026-10-18',
	changelog: 'Seed version drafted before any pilot run.',
	precedence: [
		'Judge the repository as a whole, not one skill: why do these skills exist in this repository?',
		'A repository whose main content is many skills (or plugins, prompts, rules) for others to install is P2 even if it also has some code.',
		'GitHub template repositories (isTemplate) and starters meant to be copied are P3 unless they are mainly a skill collection (P2).',
		'Skills that teach users of this repository\'s own library, CLI or API are C1 (product companion), not P1.',
		'Personal dotfiles, synced ~/.claude folders and personal knowledge bases are U1, even when public.',
		'Use X1 only when the signals are too weak to choose.'
	],
	groups: [
		{
			code: 'P',
			name: 'Projects and collections',
			description: 'Why the skills are in the repository.',
			leaves: [
				{ code: 'P1', name: 'Operational project', definition: 'The repository develops its own software or content, and the skills help agents work on this repository.', includes: 'app or library repos with a few skills about building, testing or deploying this code' },
				{ code: 'P2', name: 'Catalog or collection', definition: 'The repository mainly distributes skills (or plugins, prompts, agents) for others: skill packs, awesome lists, marketplaces, registries, mirrors and scraped aggregations.', includes: 'many unrelated skills, names like awesome-*, *-skills, plugin marketplace layouts' },
				{ code: 'P3', name: 'Template or scaffold', definition: 'A starter, boilerplate or generator meant to be copied, which ships skills to the projects created from it.', includes: 'isTemplate flag, "starter", "boilerplate", "template" in name or description' },
				{ code: 'P4', name: 'Demo, tutorial or experiment', definition: 'Examples, workshops, course material, blog companions, hackathon or learning repos and experiments.' }
			]
		},
		{
			code: 'C',
			name: 'Product companions',
			description: 'Skills shipped for downstream users.',
			leaves: [
				{ code: 'C1', name: 'Product companion', definition: 'The repository is a library, tool, API or service, and its skills teach agents of its users how to use that product.', includes: '"use our SDK", "how to call this CLI", skills under a docs or integrations folder' }
			]
		},
		{
			code: 'U',
			name: 'Personal configuration',
			description: 'An individual\'s own setup.',
			leaves: [
				{ code: 'U1', name: 'Personal configuration', definition: 'Dotfiles, personal agent setups, synced home folders, personal notes or knowledge bases.' }
			]
		},
		{
			code: 'X',
			name: 'Unknown',
			description: 'Not enough signal.',
			leaves: [{ code: 'X1', name: 'Unknown', definition: 'The signals do not allow a choice.' }]
		}
	]
};
