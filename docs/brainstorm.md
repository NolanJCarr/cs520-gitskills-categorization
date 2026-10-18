# Plan

Team One of the Groups: MSR
Final Project Plan
By. Nolan Carreiro, Walter Lloyd, Oleg Polin, Grigory Shvechkov


We chose the GitSkills dataset for our project because it sounded the most interesting and relevant to the future of AI optimization.

The research questions we are planning to answer are going to be: What do developers codify in skills, and in which contexts do skills appear, from operational projects to catalogs, templates, and demonstrations? A taxonomy of skill purposes does not yet exist. We are gonna focus on studying which repetitive tasks are being turned into skills most often and whether there could be a way to turn these repeated skills into one general skill that works across projects.

For our experiment, we will run SQL queries as well as a categorization model on the database and organize each skill into “categories” based on the types of tasks they achieve, as well as whether they are user-invoked or automatically invoked. Rudimentary repetitive tasks such as Git commands vs. more advanced tasks like a skill that does a code review. After that, we will look specifically at some skills that are closely related in what their goals are trying to achieve. And do some brainstorming as a team to see if some of these skills could be generalized to work for multiple different repositories. We believe many repetitive tasks can be optimized so a coder doesn't have to bloat their repositories with duplicate skills and, in the future, can just download one “master” skill that works for all of them.

One challenge we will likely face is that our dataset is in the millions, so parsing these different skills will be challenging to categorize. We can use a more optimized data format (through huggingface) and use optimized libraries to be able to parse the huge dataset. Also, most of these skills come from different types of GitHub repositories, so understanding what some skills are meant to achieve could be difficult. For the skills that are hardest to categorize, we will analyze them ourselves, and if we aren't completely sure, we will have an “unknown” category we can use.

## Brainstorm

Links:
https://huggingface.co/datasets/mvaccargiu/gitskills
https://github.com/giuseppedestefanis/gitskills-sample





Your project plan is a 1-page description of what you plan to do for your final project. Each team needs to submit only 1 project plan. Your plan should describe: 

• The dataset(s) and code repositories you will use. (Note, for example, that the MSR 2027 Mining Challenge has two different datasets, and you may use one, the other, or both. The Research paper replication and extension project may rely on data including in the paper’s replication repository but may require additional benchmarks or data.) 
This year’s challenge focuses on two datasets: GitSkills (a dataset of AI agents and their skills) and SpecMine (a dataset of spec-driven development artifacts). Your project may rely on either or both datasets
Im leaning toward choosing GitSkills; it seems much more interesting.

• The research questions you plan to answer. For the Research paper replication and extension project, list the research questions you will replicate from the paper, and which new ones you will extend to answer. 
selection occurs probabilistically at run time, and no compiler or type checker verifies whether the appropriate skill was selected
Maybe focusing in on the generalization of these skills and trying to find some that are very common that can be turned into one BEST skill that people can store on their PCs that can be shared between all Repos as opposed to needing to create inside of each of their repos.
Challenges
GitSkills
The GitSkills dataset opens up rich and timely research directions around the adoption, reuse, structure, authorship, maintenance, and security of agent skills. Example research questions include (but are not limited to):
1) Adoption and linguistic evolution.
How quickly does the format spread, and which projects adopt it first, in terms of programming language, popularity, age, and activity?
What do developers codify in skills, and in which contexts do skills appear, from operational projects to catalogs, templates, and demonstrations? A taxonomy of skill purposes does not yet exist.
Do the linguistic properties of newly written skills change across monthly cohorts, in structure and phrasing as well as in topic coverage and semantic diversity? Convergence toward formulaic templates would indicate an emerging genre; shrinking diversity may also reflect rising machine authorship.
How many skills do agents themselves create or maintain, and in which natural languages are skills written? A skill is read by a multilingual model, so a developer may state a procedure more precisely in their own language than in English.
2) Development of a shared format.
What proportion of skills use vendor-neutral rather than tool-specific locations, and how does this proportion change over time?
Do skill texts address one named tool, or any agent that implements the specification?
3) Reuse without a package manager. Skills have no central registry; reuse happens by copying folders, and 50.5% of the collected files are verbatim copies.
How concentrated is reuse: a long tail of rarely copied contents, or a small set of widely copied templates?
Through which mechanisms do skills move between repositories, such as direct addition, catalogs, or scaffolding tools?
Do skill copies follow the genealogy patterns known from code clones, such as consistent and inconsistent propagation of changes?
4) Software metrics for natural-language instructions.
Which established metrics, such as size, churn, age, clone coverage, and readability, have meaningful equivalents for skills, and how do their distributions compare with those of source code?
Can observable indicators of skill quality be defined and compared with proxies such as copy count and subsequent edits?
Which properties of the description, the text the agent matches against when deciding whether to load the skill, are associated with reuse and maintenance?
5) Maintenance and trust. Skills can instruct agents to run commands, access external resources, and execute bundled scripts, and they are copied between repositories without formal review.
How often do skills become outdated relative to the projects and tools they describe?
Do modified copies of widely reused skills introduce command execution or network access absent from the original, the analog of a supply-chain attack in an ecosystem without a registry?
How often do skills bundle executable files, and how widely are these skills copied?
We also suggest checking our preprint paper for more details on the collection pipeline and dataset construction: arXiv:2608.10906




• The experiments you plan to develop and execute to answer the research questions. 
Maybe create categories to group the skills and study which types of tasks turn into skills.
Going through each of the skills and looking into the repositories and seeing if these skills.MD files need to be constantly updated and maintained to continue working correctly.



• A set of things you anticipate may go wrong, and how you will mitigate these risks.

With just how many data points there are for the skills, I assume that for a majority of the skills that we will be interacting with, they will also be written by AI for AI.
A Alot of the skills might only make sense in the context of their larger Repos, so it might be hard to understand exactly what they want to do
