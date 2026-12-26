import { type BaseRules, plainBalance } from "../src/balance.ts";
import { SIDES, type Side } from "../src/constants.ts";
import { createRandom } from "../src/random.ts";
import {
	MAX_SECONDS,
	type MatchResult,
	type MatchSetup,
	SAMPLE_SECONDS,
	type Sample,
} from "./match.ts";
import { playAll } from "./pool.ts";
import { auc, fitLogistic, mean, percent, sigmoid } from "./stats.ts";
import { personaOf, randomPersona, strategiesFor } from "./strategies.ts";

/** Compares two players; positive when the first one is ahead. */
type Metric = (mine: Sample, theirs: Sample) => number;

/** Prices grow about 300 times during a match, so gold only compares as a ratio. */
function goldRatio(goldOf: (sample: Sample) => number): Metric {
	return (mine, theirs) => Math.log((goldOf(mine) + 50) / (goldOf(theirs) + 50));
}

const METRICS = {
	wealth: goldRatio(({ gold, army, turrets }) => gold + army + turrets),
	"gold earned": goldRatio(({ goldEarned }) => goldEarned),
	"gold + army": goldRatio(({ gold, army }) => gold + army),
	"gold in hand": goldRatio(({ gold }) => gold),
	army: goldRatio(({ army }) => army),
	kills: (mine, theirs) => mine.kills - theirs.kills,
	"base health": (mine, theirs) => mine.base - theirs.base,
	"age + XP": (mine, theirs) => mine.age - theirs.age,
	"front line": (mine, theirs) => mine.front - theirs.front,
} as const satisfies Record<string, Metric>;

const FITTED = ["wealth", "gold earned", "age + XP", "base health", "front line"] as const;

function featuresOf(mine: Sample, theirs: Sample): number[] {
	return FITTED.map((name) => METRICS[name](mine, theirs));
}

function weighted(weights: readonly number[]): Metric {
	return (mine, theirs) =>
		featuresOf(mine, theirs).reduce((sum, value, i) => sum + value * (weights[i] ?? 0), 0);
}

/** Half named and half random strategies, so a metric cannot lean on one play style. */
function mixedSetups(base: BaseRules, count: number): MatchSetup[] {
	const random = createRandom(1);
	const names = strategiesFor(base);
	const nextPersona = () => {
		if (random() < 0.5) return randomPersona(base, random);
		return personaOf(names[Math.floor(random() * names.length)] ?? "push", random);
	};

	return Array.from({ length: count }, (_, seed) => ({
		balance: plainBalance(base),
		players: [nextPersona(), nextPersona()] as const,
		seed,
	}));
}

type Moment = {
	readonly minute: number;
	readonly pair: readonly [Sample, Sample];
	readonly winner: Side;
};

/** Every sampled moment of the matches with a winner. */
function momentsOf(results: readonly MatchResult[]): Moment[] {
	return results.flatMap(({ winner, samples }) => {
		if (winner === null) return [];
		return samples.map((pair, i) => ({ minute: ((i + 1) * SAMPLE_SECONDS) / 60, pair, winner }));
	});
}

function fitWeights(moments: readonly Moment[]): number[] {
	return fitLogistic(
		moments.map(({ pair, winner }) => ({
			features: featuresOf(...pair),
			won: winner === SIDES[0],
		})),
	);
}

type Prediction = { readonly minute: number; readonly score: number; readonly won: boolean };

/** Seen from both players, so the side cannot leak into the score. */
function predict(moments: readonly Moment[], metric: Metric): Prediction[] {
	return moments.flatMap(({ minute, pair: [left, right], winner }) => [
		{ minute, score: metric(left, right), won: winner === SIDES[0] },
		{ minute, score: metric(right, left), won: winner === SIDES[1] },
	]);
}

/** Scores each half with weights from the other, so no outcome is known in advance. */
function predictUnseen(results: readonly MatchResult[]): Prediction[] {
	const middle = Math.floor(results.length / 2);
	const first = momentsOf(results.slice(0, middle));
	const second = momentsOf(results.slice(middle));
	return [
		...predict(first, weighted(fitWeights(second))),
		...predict(second, weighted(fitWeights(first))),
	];
}

const MINUTES = [1, 2, 3, 5, 7, 10] as const;

function printRanking(predictions: ReadonlyMap<string, readonly Prediction[]>): void {
	const rows = [...predictions].map(([name, items]) => {
		const perMinute = MINUTES.map((at) => auc(items.filter(({ minute }) => minute === at)));
		return { name, perMinute, average: mean(perMinute) };
	});

	const table = rows
		.toSorted((a, b) => b.average - a.average)
		.map(({ name, perMinute, average }) => {
			const cells = MINUTES.map((minute, i) => [`${minute} min`, perMinute[i]?.toFixed(2)]);
			return [name, { average: average.toFixed(3), ...Object.fromEntries(cells) }];
		});
	console.log("Chance that the metric ranks the later winner higher; 0.50 is a coin flip");
	console.table(Object.fromEntries(table));
}

function printCalibration(name: string, predictions: readonly Prediction[]): void {
	const chances = predictions.map(({ score, won }) => ({ chance: sigmoid(score), won }));
	const buckets = [0.5, 0.6, 0.7, 0.8, 0.9].map((low) => {
		const inside = chances.filter(({ chance }) => chance >= low && chance < low + 0.1);
		const said = mean(inside.map(({ chance }) => chance));
		const won = mean(inside.map(({ won }) => Number(won)));
		return `said ${percent(said)}, won ${percent(won)}`;
	});
	console.log(`${name}: ${buckets.join(" | ")}`);
}

export async function reportMetric(base: BaseRules, matches: number): Promise<void> {
	const results = await playAll(mixedSetups(base, matches));
	const moments = momentsOf(results);
	const unseen = predictUnseen(results);

	const undecided = results.filter(({ winner }) => winner === null).length;
	console.log(`\n=== ${base}: ${matches} matches ===`);
	console.log(`${undecided} without a winner after ${MAX_SECONDS / 60} minutes, left out`);

	const single = Object.entries(METRICS).map(
		([name, metric]) => [name, predict(moments, metric)] as const,
	);
	printRanking(new Map([...single, ["win chance", unseen]]));

	const weights = fitWeights(moments);
	const terms = FITTED.map((name, i) => `${weights[i]?.toFixed(2)} * [${name}]`);
	console.log(`win chance = sigmoid(${terms.join(" + ")})`);
	printCalibration("win chance", unseen);
	// The sigmoid of a log ratio is a share, so this tests "my share of all wealth" as a win chance.
	printCalibration("share of all wealth", predict(moments, METRICS.wealth));
}
