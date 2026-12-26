import assert from "node:assert/strict";
import { test } from "node:test";
import { playMatch } from "../lab/match.ts";
import { closePool, playAll } from "../lab/pool.ts";
import { auc, fitLogistic, nashMix } from "../lab/stats.ts";
import { personaOf } from "../lab/strategies.ts";
import { plainBalance } from "../src/balance.ts";
import { createRandom } from "../src/random.ts";

test("plays the same match again from the same seed, with a bot on each side", () => {
	// Given - one match between two strategies
	const random = createRandom(3);
	const players = [personaOf("push", random), personaOf("rush", random)] as const;
	const setup = { balance: plainBalance("balanced"), players, seed: 3 };

	// When - it is played twice
	const first = playMatch(setup);
	const second = playMatch(setup);

	// Then - both bots trained units and nothing differs
	assert.ok(first.samples.at(-1)?.every(({ kills }) => kills > 0));
	assert.deepEqual(second, first);
});

test("scores a perfect, a useless and a reversed metric", () => {
	const scores = (winner: number, loser: number) => [
		{ score: winner, won: true },
		{ score: loser, won: false },
	];

	assert.equal(auc(scores(2, 1)), 1);
	assert.equal(auc(scores(1, 1)), 0.5);
	assert.equal(auc(scores(1, 2)), 0);
	assert.throws(() => auc(scores(Number.NaN, 1)), RangeError);
});

test("gives weight to the feature that decides matches", () => {
	// Given - wins that follow the first feature, while the second is noise
	const random = createRandom(1);
	const examples = Array.from({ length: 500 }, () => {
		const features = [random() - 0.5, random() - 0.5] as const;
		return { features, won: features[0] > 0 };
	});

	// When / Then - only the first feature counts
	const [decisive = 0, noise = 0] = fitLogistic(examples);
	assert.ok(decisive > 10 * Math.abs(noise), `${decisive} against ${noise}`);
});

test("mixes rock, paper and scissors evenly and drops a losing strategy", () => {
	const mix = nashMix([
		[0.5, 0, 1, 1],
		[1, 0.5, 0, 1],
		[0, 1, 0.5, 1],
		[0, 0, 0, 0.5],
	]);

	const [losing = 1] = mix.slice(3);
	assert.ok(losing < 0.01);
	assert.ok(
		mix.slice(0, 3).every((share) => Math.abs(share - 1 / 3) < 0.05),
		String(mix),
	);
});

test("reuses its workers and keeps the results in order", async () => {
	// Given - matches of different lengths
	const setups = [1, 2, 3, 4].map((seed) => {
		const random = createRandom(seed);
		const players = [personaOf("push", random), personaOf("rush", random)] as const;
		return { balance: plainBalance("balanced"), players, seed };
	});

	// When - the pool plays them two times in a row
	const first = await playAll(setups);
	const second = await playAll(setups);
	await closePool();

	// Then - both rounds match the results of playing them one by one
	assert.deepEqual(first, setups.map(playMatch));
	assert.deepEqual(second, first);
});
