import assert from "node:assert/strict";
import { test } from "node:test";
import { plainBalance } from "@tijdperk/sim/balance";
import { createGame } from "@tijdperk/sim/game";
import type { GameAudio } from "../src/game/audio.ts";
import { Effects } from "../src/game/effects.ts";
import type { MatchView } from "../src/match/match-view.ts";

const METEORS = 25;

function meteorShower(): MatchView {
	const game = createGame({ balance: plainBalance("balanced"), mode: "computer", seed: 1 });
	const meteor = { kind: "meteor", side: 0, x: 500, y: 100 } as const;
	return { ...game, projectiles: Array.from({ length: METEORS }, () => meteor) };
}

for (const gameSpeed of [0.5, 1, 3]) {
	for (const framesPerSecond of [30, 60, 144]) {
		test(`draws equally thick meteor smoke at ${gameSpeed}x speed and ${framesPerSecond} frames per second`, () => {
			// Given - a meteor shower
			const effects = new Effects({} as GameAudio);
			const view = meteorShower();

			// When - it falls for two seconds of game time
			const frames = (2 * framesPerSecond) / gameSpeed;

			for (let frame = 0; frame < frames; frame++) {
				effects.update(gameSpeed / framesPerSecond, view);
			}

			// Then - every meteor trails about as much smoke as at normal speed on a 60 Hz screen
			const smokePerMeteor = effects.list.length / METEORS;
			assert.ok(smokePerMeteor > 25 && smokePerMeteor < 33, `${smokePerMeteor} puffs per meteor`);
		});
	}
}
