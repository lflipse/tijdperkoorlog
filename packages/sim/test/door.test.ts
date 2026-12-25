import assert from "node:assert/strict";
import { test } from "node:test";
import { plainBalance } from "../src/balance.ts";
import { applyCommand } from "../src/commands.ts";
import { MAX_FIELD_UNITS, type Side } from "../src/constants.ts";
import { createGame, step } from "../src/game.ts";
import type { Game, Unit } from "../src/state.ts";
import { spawnUnit } from "../src/units.ts";

/** A match in which an immortal unit stands right outside the door of the given side. */
function siegedGame(side: Side): { game: Game; besieger: Unit } {
	const game = createGame({ balance: plainBalance("balanced"), mode: "online", seed: 1 });
	const x = side === 0 ? 330 : 2132 - 330;
	const besieger = spawnUnit(game, { side: side === 0 ? 1 : 0, key: "cave_melee", x });
	besieger.health = besieger.maxHealth = 1e9;

	return { game, besieger };
}
function runSeconds(game: Game, seconds: number): void {
	for (let i = 0; i < seconds * 60; i++) step(game);
}
const unitsOf = (game: Game, side: Side) =>
	game.units.filter((unit) => unit.side === side && !unit.dying);

for (const side of [0, 1] as const) {
	test(`lets units of side ${side} overlap at the door and spread out once there is room`, () => {
		// Given - a besieged player who trains five sturdy units
		const { game, besieger } = siegedGame(side);
		for (const unit of [0, 1, 0, 1, 0] as const) applyCommand(game, side, { type: "train", unit });

		for (let i = 0; i < 6 * 60; i++) {
			step(game);
			for (const unit of unitsOf(game, side)) unit.health = unit.maxHealth;
		}

		// Then - all of them left the queue, although the row is full
		assert.equal(unitsOf(game, side).length, 5);
		assert.equal(game.players[side].queue.length, 0);

		// When - the besieger is gone
		besieger.health = 0;
		runSeconds(game, 12);

		// Then - they walk in a row without overlap
		const row = unitsOf(game, side).sort((a, b) => a.x - b.x);
		assert.equal(row.length, 5);

		for (const [index, unit] of row.entries()) {
			const next = row[index + 1];
			if (!next) continue;

			const room = (unit.spec.collider.width + next.spec.collider.width) / 2;
			assert.ok(
				next.x - unit.x >= room - 0.02,
				`${next.x - unit.x} between units that need ${room}`,
			);
		}
	});
}

test("lets only the first ranged unit of a pile attack", () => {
	// Given - three ranged units on the same spot with an enemy in range
	const { game } = siegedGame(0);
	for (let i = 0; i < 3; i++) spawnUnit(game, { side: 0, key: "cave_range", x: 219 });

	// When - the fight has started
	runSeconds(game, 0.5);

	// Then - the units behind the first one wait
	assert.deepEqual(
		unitsOf(game, 0).map(({ state }) => state === "idle"),
		[false, true, true],
	);
});

test("keeps units in the queue when the field holds the maximum", () => {
	// Given - a player with the maximum number of units
	const { game } = siegedGame(0);
	for (let i = 0; i < MAX_FIELD_UNITS; i++) spawnUnit(game, { side: 0, key: "cave_tank", x: 219 });

	// When - one more is trained
	applyCommand(game, 0, { type: "train", unit: 0 });
	runSeconds(game, 2);

	// Then - it waits
	assert.equal(unitsOf(game, 0).length, MAX_FIELD_UNITS);
	assert.equal(game.players[0].waitingForSpace, true);
});
