import assert from "node:assert/strict";
import { test } from "node:test";
import { plainBalance } from "@tijdperk/sim/balance";
import { LocalMatch } from "../src/match/local-match.ts";

for (const gameSpeed of [0.5, 1, 1.5, 3]) {
	test(`plays ${gameSpeed} seconds of the match per second at ${gameSpeed}x speed`, () => {
		// Given - a match at that speed on a slow screen
		const balance = { ...plainBalance("balanced"), knobs: { gameSpeed } };
		const match = new LocalMatch({ balance, difficulty: 0 });
		const framesPerSecond = 20;

		// When - two seconds of frames pass
		for (let frame = 0; frame < 2 * framesPerSecond; frame++) match.update(1 / framesPerSecond);

		// Then - the match has moved on by the speed, give or take two steps
		assert.ok(Math.abs(match.time - 2 * gameSpeed) < 2 / 60 + 1e-6, `time is ${match.time}`);
	});
}
