// Small statistics helpers for the exported analyses.

/** Ranks from 1, largest value first; ties share their average rank. */
export function averageRanks(values: number[]): number[] {
	const order = values.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value);
	const ranks = new Array<number>(values.length);
	for (let start = 0; start < order.length; ) {
		let end = start;
		while (end + 1 < order.length && order[end + 1].value === order[start].value) end++;
		for (let i = start; i <= end; i++) ranks[order[i].index] = (start + end) / 2 + 1;
		start = end + 1;
	}
	return ranks;
}

/** Spearman rank correlation: the Pearson correlation of the average ranks. */
export function spearman(a: number[], b: number[]): number {
	const ra = averageRanks(a);
	const rb = averageRanks(b);
	const mean = (ra.length + 1) / 2;
	let covariance = 0;
	let varianceA = 0;
	let varianceB = 0;
	for (let i = 0; i < ra.length; i++) {
		covariance += (ra[i] - mean) * (rb[i] - mean);
		varianceA += (ra[i] - mean) ** 2;
		varianceB += (rb[i] - mean) ** 2;
	}
	return covariance / Math.sqrt(varianceA * varianceB);
}

export interface Association {
	chiSquare: number;
	df: number;
	n: number;
	/** Cramér's V: 0 is no association, 1 is complete. */
	v: number;
}

/** Chi-square and Cramér's V of a table of counts. Empty rows and columns don't count. */
export function association(table: number[][]): Association {
	const rowTotals = table.map((row) => row.reduce((sum, value) => sum + value, 0));
	const columnTotals = (table[0] ?? []).map((_, column) => table.reduce((sum, row) => sum + row[column], 0));
	const n = rowTotals.reduce((sum, value) => sum + value, 0);
	let chiSquare = 0;
	table.forEach((row, r) =>
		row.forEach((observed, c) => {
			const expected = (rowTotals[r] * columnTotals[c]) / n;
			if (expected > 0) chiSquare += (observed - expected) ** 2 / expected;
		})
	);
	const rows = rowTotals.filter(Boolean).length;
	const columns = columnTotals.filter(Boolean).length;
	const smaller = Math.min(rows, columns) - 1;
	return { chiSquare, df: (rows - 1) * (columns - 1), n, v: smaller > 0 && n > 0 ? Math.sqrt(chiSquare / (n * smaller)) : 0 };
}

/** Whether a chi-square value has p < 0.001, by the Wilson-Hilferty normal approximation. */
export function chiSquarePBelow001({ chiSquare, df }: Pick<Association, 'chiSquare' | 'df'>): boolean {
	if (df < 1) return false;
	const scale = 2 / (9 * df);
	return (Math.cbrt(chiSquare / df) - (1 - scale)) / Math.sqrt(scale) > 3.09;
}

/** A small seeded random generator (mulberry32), so bootstrap intervals are reproducible. */
export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Draws from a Poisson distribution with mean 1, the weight of one cluster in a Poisson bootstrap. */
export function poissonOne(random: () => number): number {
	const limit = Math.exp(-1);
	let draws = 0;
	let product = random();
	while (product > limit) {
		draws++;
		product *= random();
	}
	return draws;
}

/** Linear-interpolation percentile of unsorted values; q runs from 0 to 1. */
export function percentile(values: ArrayLike<number>, q: number): number {
	const sorted = Float64Array.from(values).sort();
	const position = q * (sorted.length - 1);
	const low = Math.floor(position);
	const high = Math.ceil(position);
	return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}
