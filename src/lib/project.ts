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
		'Agent skills are instruction files (SKILL.md) that coding agents load when a task needs them. Developers share them by copying files between repositories, since there is no package manager. We labeled every unique skill on GitHub to find out what skills are for, where they live and how often they are copied, and read versions of three common tasks to see whether one general skill could replace them.'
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
		answer: 'Mostly, but how much depends on the task. Across 600 versions coded by Claude after it matched our own reading of 30, about 89% of commit-message skills could be one general skill, against 73% for code review and 71% for unit tests. Most need a few settings, such as the commit types or the test framework.',
		status: 'done'
	}
];

/** What nobody has checked yet, one line each. How each could be checked is in docs/analysis.md. */
export const limits: { title: string; detail: string }[] = [
	{ title: 'Small catalogs and demos the model missed', detail: 'Both repository reviewers called some small repositories catalogs, demos or templates that the model labeled operational projects. File counts barely move, but the share of repositories that are catalogs is probably too low.' },
	{ title: 'Exact purpose codes', detail: 'The two reviewers were compared on top-level groups only, not on the exact codes.' },
	{ title: 'Labels changed after the review', detail: 'A second labeling pass changed 4.3% of skills after the random review; only 15 of them were spot-checked.' },
	{ title: 'Edited copies', detail: 'RQ2 counts identical files only. Edited copies and most forks are missing, so its shares are a lower bound on copying.' },
	{ title: 'No ranges on the RQ2 shares', detail: "A skill's copies do not split cleanly by owner, so the copied shares have no intervals." },
	{ title: 'RQ3 covers three tasks', detail: 'The shares describe versions of these three tasks in working repositories, not every task. 600 of the 630 versions were coded by Claude, which matched our reading on 27 of 30 verdicts but called 25 of them general where we called 23, so its shares may run about 7 points high.' },
	{ title: 'Facets', detail: 'Form, specificity, target agent and the other extra fields on the Explore page have no human check.' }
];

export const milestones: { date: string; title: string; status: Status }[] = [
	{ date: 'Sep 24', title: 'Project chosen', status: 'done' },
	{ date: 'Oct 19', title: 'Every skill and repository labeled', status: 'done' },
	{ date: 'Nov 3', title: 'Labels checked by people', status: 'done' },
	{ date: 'Nov 4', title: 'RQ1 and RQ2 answered', status: 'done' },
	{ date: 'Nov 12', title: 'Mid-point check-in', status: 'done' },
	{ date: 'Dec 1', title: 'RQ3 answered', status: 'done' },
	{ date: 'Dec 10–15', title: 'Final presentation and report', status: 'next' }
];
