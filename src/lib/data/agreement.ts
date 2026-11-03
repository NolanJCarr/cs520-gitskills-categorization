// Shared by the pipeline's export and the web app, so keep this file free of runtime imports.

/** Cohen's kappa, (observed - expected) / (1 - expected), with an approximate 95% interval. Cells count the items two raters coded as `a` and `b`. */
export function kappaInterval(cells: { a: string; b: string; n: number }[]) {
	const n = cells.reduce((sum, cell) => sum + cell.n, 0);
	if (n === 0) return { kappa: 0, low: 0, high: 0 };
	const left = new Map<string, number>();
	const right = new Map<string, number>();
	let agree = 0;
	for (const { a, b, n: count } of cells) {
		if (a === b) agree += count;
		left.set(a, (left.get(a) ?? 0) + count);
		right.set(b, (right.get(b) ?? 0) + count);
	}
	const observed = agree / n;
	let expected = 0;
	for (const [code, count] of left) expected += (count / n) * ((right.get(code) ?? 0) / n);
	if (expected === 1) return { kappa: 1, low: 1, high: 1 };
	const kappa = (observed - expected) / (1 - expected);
	const margin = (1.96 * Math.sqrt((observed * (1 - observed)) / n)) / (1 - expected);
	return { kappa, low: kappa - margin, high: Math.min(kappa + margin, 1) };
}
