// Shared by the web app and the local pipeline (pipeline/), so keep this file
// free of runtime imports: Node runs the pipeline with plain type stripping.

export interface Leaf {
	/** Stable code stored in the database, e.g. "A1". Never reuse a code for a different meaning. */
	code: string;
	name: string;
	definition: string;
	/** Typical cues that point to this leaf. */
	includes?: string;
	/** Near misses, naming the leaf they belong to instead. */
	excludes?: string;
}

export interface Group {
	code: string;
	name: string;
	description: string;
	leaves: Leaf[];
}

export interface Taxonomy {
	/** e.g. "purpose-v1" */
	id: string;
	task: 'purpose' | 'context';
	version: number;
	/** Version of the prompt template and output schema in index.ts; recorded with every run. */
	promptVersion: number;
	createdAt: string;
	/** What changed compared with the previous version, and why. */
	changelog: string;
	groups: Group[];
	/** Tie-breaking rules the model applies when two codes seem to fit. */
	precedence: string[];
}

export function leaves(taxonomy: Taxonomy): (Leaf & { group: Group })[] {
	return taxonomy.groups.flatMap((group) => group.leaves.map((leaf) => ({ ...leaf, group })));
}

export function groupOf(taxonomy: Taxonomy, code: string): Group | undefined {
	return taxonomy.groups.find((group) => group.leaves.some((leaf) => leaf.code === code));
}
