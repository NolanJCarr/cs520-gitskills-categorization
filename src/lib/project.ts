// Hand-maintained project narrative, kept short: the site shows it in plain language.
// The full analysis plan, process and decision log live in docs/ (analysis.md, process.md, decisions.md).

export type Status = 'done' | 'active' | 'next' | 'later';

export const project = {
	title: 'What do developers codify in agent skills?',
	course: 'CS 520, UMass Amherst, Fall 2026',
	track: 'MSR 2027 Mining Challenge: GitSkills dataset',
	team: ['Nolan Carreiro', 'Walter Lloyd', 'Oleg Polin', 'Grigory Shvechkov'],
	repository: 'https://github.com/NolanJCarr/cs520-gitskills-categorization',
	summary:
		'Agent skills are instruction files (SKILL.md) that coding agents load when a task needs them. Developers share them by copying files between repositories, since there is no package manager. We labeled every unique skill on GitHub to find out what skills are for, where they live and how often they are copied.'
};

/** A link to one of the markdown files in docs/. */
export const docUrl = (file: string) => `${project.repository}/blob/main/docs/${file}`;

/** Each question with its answer so far, in one or two plain sentences. The full plan is in docs/analysis.md. */
export const researchQuestions: { id: string; title: string; question: string; answer: string; status: Status }[] = [
	{
		id: 'RQ1',
		title: 'What do developers codify?',
		question: 'What are skills for, and what kinds of repositories hold them?',
		answer: 'Writing code is the biggest purpose, about 1 in 6 unique skills. Skill collections (catalogs) hold 43% of all skill files while the model counts only 11% of repositories as catalogs, probably too few, and their mix of purposes differs only a little from real projects.',
		status: 'done'
	},
	{
		id: 'RQ2',
		title: 'How much is copied exactly?',
		question: 'How much does each purpose appear as exact copies across GitHub owners?',
		answer: 'About 1 in 8 unique skills (12.3%) sits unchanged under more than one owner, and those copies make up about half of all skill files. Every purpose is copied at a similar rate.',
		status: 'done'
	},
	{
		id: 'RQ3',
		title: 'Can it be generalized?',
		question: 'For a few common tasks, could the different versions be one general skill?',
		answer: 'Not started. Two of us will read about 10 versions from different owners for each of 3 common tasks, such as writing commit messages, and record what they share.',
		status: 'next'
	}
];

/** What nobody has checked yet, one line each. How each could be checked is in docs/analysis.md. */
export const limits: { title: string; detail: string }[] = [
	{ title: 'Small catalogs and demos the model missed', detail: 'Both repository reviewers called some small repositories catalogs, demos or templates that the model labeled operational projects. File counts barely move, but the share of repositories that are catalogs is probably too low.' },
	{ title: 'Exact purpose codes', detail: 'The two reviewers were compared on top-level groups only, not on the exact codes.' },
	{ title: 'The second labeling pass was only spot-checked', detail: 'The random purpose review checked the labels before a second pass (purpose-v4) changed the code of 4.3% of skills. Only 15 of the skills it moved out of writing code were reviewed.' },
	{ title: 'Edited copies', detail: 'RQ2 counts identical files only. Edited copies and most forks are missing, so its shares are a lower bound on copying.' },
	{ title: 'No ranges on the RQ2 shares', detail: "A skill's copies do not split cleanly by owner, so the copied shares have no intervals." },
	{ title: 'Facets', detail: 'Form, specificity, target agent and the other extra fields on the Explore page have no human check.' }
];

export const milestones: { date: string; title: string; status: Status }[] = [
	{ date: 'Sep 24', title: 'Project chosen', status: 'done' },
	{ date: 'Oct 19', title: 'Every skill and repository labeled', status: 'done' },
	{ date: 'Nov 3', title: 'Labels checked by people', status: 'done' },
	{ date: 'Nov 3', title: 'RQ1 answered', status: 'done' },
	{ date: 'Nov 4', title: 'RQ2 answered', status: 'done' },
	{ date: 'Nov 12', title: 'Mid-point check-in', status: 'next' },
	{ date: 'Nov–Dec', title: 'RQ3 case study', status: 'later' },
	{ date: 'Dec 15', title: 'Final report', status: 'later' }
];
