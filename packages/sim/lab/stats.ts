export function mean(values: readonly number[]): number {
	return values.reduce((total, value) => total + value, 0) / Math.max(1, values.length);
}

export function median(values: readonly number[]): number {
	return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

export function percent(rate: number): string {
	return `${Math.round(100 * rate)}%`;
}

/** Half the width of the 95% confidence interval of a win rate. */
export function margin(rate: number, count: number): number {
	// At 0% or 100% the usual formula claims to be certain, so the variance has a minimum.
	const variance = Math.max(rate * (1 - rate), 0.25 / count);
	return 1.96 * Math.sqrt(variance / count);
}

export function sigmoid(value: number): number {
	return 1 / (1 + Math.exp(-value));
}

export type Labelled = { readonly score: number; readonly won: boolean };

/** Chance that a random winner scores higher than a random loser: 0.5 is a coin flip. */
export function auc(items: readonly Labelled[]): number {
	if (items.some(({ score }) => Number.isNaN(score))) throw new RangeError("A score is NaN");

	const sorted = items.toSorted((a, b) => a.score - b.score);
	const winners = items.filter(({ won }) => won).length;
	const losers = items.length - winners;

	let rankSum = 0;
	for (let start = 0; start < sorted.length; ) {
		let end = start;
		while (end < sorted.length && sorted[end]?.score === sorted[start]?.score) end++;

		// Equal scores share the average of their ranks.
		const tiedWinners = sorted.slice(start, end).filter(({ won }) => won).length;
		rankSum += tiedWinners * ((start + 1 + end) / 2);
		start = end;
	}

	return (rankSum - (winners * (winners + 1)) / 2) / (winners * losers);
}

type Example = { readonly features: readonly number[]; readonly won: boolean };

function dot(a: readonly number[], b: readonly number[]): number {
	return a.reduce((total, value, index) => total + value * (b[index] ?? 0), 0);
}

/** Typical size of each feature, so gold and base health learn at the same speed. */
function featureScales(examples: readonly Example[]): number[] {
	const [first] = examples;
	if (!first) return [];
	return first.features.map((_, i) =>
		Math.sqrt(mean(examples.map(({ features }) => (features[i] ?? 0) ** 2)) || 1),
	);
}

/** Logistic regression without intercept, because swapping the players must flip the outcome. */
export function fitLogistic(examples: readonly Example[], rounds = 400): number[] {
	const scales = featureScales(examples);
	const scaled = examples.map(({ features, won }) => ({
		features: features.map((value, i) => value / (scales[i] ?? 1)),
		won,
	}));

	let weights = scales.map(() => 0);
	for (let round = 0; round < rounds; round++) {
		const gradient = weights.map(() => 0);
		for (const { features, won } of scaled) {
			const error = Number(won) - sigmoid(dot(weights, features));
			for (const [i, value] of features.entries()) gradient[i] = (gradient[i] ?? 0) + error * value;
		}
		weights = weights.map((weight, i) => weight + (gradient[i] ?? 0) / examples.length);
	}

	return weights.map((weight, i) => weight / (scales[i] ?? 1));
}

/**
 * The mix that no strategy beats, by fictitious play: every round adds the best answer to all
 * rounds before it. `payoff[a][b]` is how often a beats b.
 */
export function nashMix(payoff: readonly (readonly number[])[], rounds = 20_000): number[] {
	const played = payoff.map(() => 0);
	let totals = payoff.map(() => 0);

	for (let round = 0; round < rounds; round++) {
		const best = totals.indexOf(Math.max(...totals));
		played[best] = (played[best] ?? 0) + 1;
		totals = totals.map((total, row) => total + (payoff[row]?.[best] ?? 0));
	}

	return played.map((count) => count / rounds);
}

/** How many options a mix effectively uses: 1 when one option has it all. */
export function effectiveCount(shares: readonly number[]): number {
	const used = shares.filter((share) => share > 0);
	return Math.exp(-used.reduce((total, share) => total + share * Math.log(share), 0));
}
