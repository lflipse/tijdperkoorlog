import assert from "node:assert/strict";
import { test } from "node:test";
import { plainBalance } from "@tijdperk/sim/balance";
import type { UnitKey } from "@tijdperk/sim/constants";
import { createGame } from "@tijdperk/sim/game";
import { spawnUnit } from "@tijdperk/sim/units";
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

for (const [key, damage, drops] of [
	["cave_melee", 10, 5],
	["cave_melee", 1000, 14],
	["miltary_tank", 10, 0],
] as const satisfies readonly [UnitKey, number, number][]) {
	test(`shows ${drops} drops of blood when ${key} takes ${damage} damage`, () => {
		// Given - a unit
		const game = createGame({ balance: plainBalance("original"), mode: "online", seed: 1 });
		const unit = spawnUnit(game, { side: 0, key, x: 1000 });
		const effects = new Effects({} as GameAudio);
		const bloodDrops = () => effects.list.filter(({ kind }) => kind === "blood").length;
		effects.update(0.01, game);

		// When - it and its base are hit
		unit.health -= damage;
		game.players[0].base.health -= damage;
		effects.update(0.01, game);

		// Then - only the unit bleeds, and the drops fall to the ground
		assert.equal(bloodDrops(), drops);
		for (let i = 0; i < 100; i++) effects.update(0.01, game);
		assert.equal(bloodDrops(), 0);
	});
}
