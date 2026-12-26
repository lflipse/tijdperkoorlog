import { type BalanceConfig, balanceChanges } from "../src/balance.ts";
import type { Side } from "../src/constants.ts";
import { createRandom } from "../src/random.ts";
import { type MatchResult, type MatchSetup, SAMPLE_SECONDS } from "./match.ts";
import { playAll } from "./pool.ts";
import { effectiveCount, margin, mean, median, nashMix, percent } from "./stats.ts";
import { personaOf, strategiesFor } from "./strategies.ts";

type Pairing = {
	readonly row: number;
	readonly column: number;
	/** The side that the row strategy plays. */
	readonly side: Side;
	readonly setup: MatchSetup;
};

type RowAndColumn = Pick<Pairing, "row" | "column">;

function pairsOf(count: number): RowAndColumn[] {
	const indexes = Array.from({ length: count }, (_, i) => i);
	return indexes.flatMap((row) => indexes.slice(row + 1).map((column) => ({ row, column })));
}

/** Every pair plays each match twice with the sides swapped, so a side cannot favour a strategy. */
function planMatches(balance: BalanceConfig, names: readonly string[], matches: number): Pairing[] {
	const pairs = pairsOf(names.length);
	const rounds = Math.max(1, Math.round(matches / pairs.length / 2));

	return pairs.flatMap(({ row, column }, pair) =>
		Array.from({ length: rounds }, (_, round) => {
			const seed = pair * 1000 + round;
			const random = createRandom(seed);
			const first = personaOf(names[row] ?? "", random);
			const second = personaOf(names[column] ?? "", random);
			return [
				{ row, column, side: 0, setup: { balance, players: [first, second], seed } },
				{ row, column, side: 1, setup: { balance, players: [second, first], seed } },
			] satisfies Pairing[];
		}).flat(),
	);
}

/** 1 for a win, 0.5 when the time ran out. */
function pointsFor(side: Side, { winner }: MatchResult): number {
	return winner === null ? 0.5 : Number(winner === side);
}

type Played = Pairing & { readonly result: MatchResult };

/** `payoff[a][b]` is how often strategy a beats strategy b. */
function payoffOf(played: readonly Played[], count: number): number[][] {
	const payoff = Array.from({ length: count }, () => Array.from({ length: count }, () => 0.5));
	for (const { row, column } of pairsOf(count)) {
		const own = played.filter((match) => match.row === row && match.column === column);
		const rate = mean(own.map(({ side, result }) => pointsFor(side, result)));
		payoff[row]?.splice(column, 1, rate);
		payoff[column]?.splice(row, 1, 1 - rate);
	}
	return payoff;
}

const LEAD_MINUTE = 3;

/** How often the player who earned the most gold in the first minutes still loses. */
function comebackRate(results: readonly MatchResult[]): number {
	const outcomes = results.flatMap(({ winner, samples }) => {
		const early = samples[(LEAD_MINUTE * 60) / SAMPLE_SECONDS - 1];
		if (winner === null || !early) return [];

		const [left, right] = early;
		if (left.goldEarned === right.goldEarned) return [];

		const leader = left.goldEarned > right.goldEarned ? 0 : 1;
		return [Number(winner !== leader)];
	});
	return mean(outcomes);
}

type Standings = {
	readonly names: readonly string[];
	readonly winRates: readonly number[];
	readonly payoff: readonly (readonly number[])[];
	/** Shares of the mix that no strategy beats. */
	readonly mix: readonly number[];
};

function standingsOf(played: readonly Played[], names: readonly string[]): Standings {
	const payoff = payoffOf(played, names.length);
	const winRates = payoff.map((row, own) => mean(row.filter((_, other) => other !== own)));
	return { names, winRates, payoff, mix: nashMix(payoff) };
}

function printMatrix({ names, winRates, payoff, mix }: Standings): void {
	const order = names.map((_, i) => i).toSorted((a, b) => (winRates[b] ?? 0) - (winRates[a] ?? 0));
	const rows = order.map((row) => {
		const cells = order.map((column) => {
			const rate = payoff[row]?.[column] ?? 0;
			return [names[column], row === column ? "" : percent(rate)];
		});
		const totals = { all: percent(winRates[row] ?? 0), "in mix": percent(mix[row] ?? 0) };
		return [names[row], { ...totals, ...Object.fromEntries(cells) }];
	});
	console.table(Object.fromEntries(rows));
}

function printFacts({ names, winRates, mix }: Standings, results: readonly MatchResult[]): void {
	const highest = Math.max(...winRates);
	const spread = Math.sqrt(mean(winRates.map((rate) => (rate - 0.5) ** 2)));
	const leftRate = mean(results.map((result) => pointsFor(0, result)));
	const undecided = results.filter(({ winner }) => winner === null).length / results.length;
	const minutes = median(results.map(({ seconds }) => seconds / 60));

	const facts = [
		`spread ${(100 * spread).toFixed(1)}`,
		`best ${names[winRates.indexOf(highest)]} ${percent(highest)}`,
		`variety ${effectiveCount(mix).toFixed(1)} of ${names.length}`,
		`left side ${percent(leftRate)} ±${percent(margin(leftRate, results.length))}`,
		`comebacks ${percent(comebackRate(results))}`,
		`median ${minutes.toFixed(1)} min`,
		`undecided ${percent(undecided)}`,
	];
	console.log(facts.join(" | "));
}

/** Prints the full matrix for the first balance and one line for each of the others. */
export async function reportVersus(
	variants: readonly BalanceConfig[],
	matches: number,
): Promise<void> {
	for (const [i, balance] of variants.entries()) {
		const names = strategiesFor(balance.base);
		const planned = planMatches(balance, names, matches);
		const results = await playAll(planned.map(({ setup }) => setup));
		const played = results.flatMap((result, match) => {
			const pairing = planned[match];
			return pairing ? [{ ...pairing, result }] : [];
		});
		const standings = standingsOf(played, names);

		const changes = balanceChanges(balance).map(({ key, from, to }) => `${key} ${from} to ${to}`);
		console.log(`\n=== ${[balance.base, ...changes].join(", ")}: ${results.length} matches ===`);
		if (i === 0) printMatrix(standings);
		printFacts(standings, results);
	}
}
