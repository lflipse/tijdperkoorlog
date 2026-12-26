import assert from "node:assert/strict";
import { test } from "node:test";
import { type BalanceConfig, plainBalance } from "../src/balance.ts";
import { applyCommand } from "../src/commands.ts";
import type { ClassIndex } from "../src/constants.ts";
import { createGame, forfeit, step, takeEvents } from "../src/game.ts";
import type { Game, GameEvent } from "../src/state.ts";
import { matchSummarySchema, summarize, wealthOf } from "../src/summary.ts";
import { spawnUnit } from "../src/units.ts";

type Duel = { readonly units: readonly [ClassIndex, ClassIndex]; readonly balance?: BalanceConfig };

/** Lets one unit of each side fight until one of them falls. */
function duel({ units, balance = plainBalance("balanced") }: Duel): {
	game: Game;
	events: GameEvent[];
} {
	const game = createGame({ balance, mode: "online", seed: 1 });
	applyCommand(game, 0, { type: "train", unit: units[0] });
	applyCommand(game, 1, { type: "train", unit: units[1] });

	const events: GameEvent[] = [];
	for (let tick = 0; tick < 60 * 60 && !game.units.some(({ dying }) => dying); tick++) {
		step(game);
		events.push(...takeEvents(game));
	}

	return { game, events };
}
const counters = (events: GameEvent[]) => events.filter((event) => event.type === "counter");

test("reports hits by the class that beats the other, once per hit", () => {
	// When - melee fights range
	const { game, events } = duel({ units: [0, 1] });

	// Then - only melee counters, with fewer reports than one per animation frame
	const reports = counters(events);
	assert.ok(reports.length > 0 && reports.length < 10, `${reports.length} reports`);

	const range = game.units.find(({ side }) => side === 1);
	assert.ok(reports.every(({ unit }) => unit === range?.id));
});

test("reports no counters between equal classes or in the original rules", () => {
	assert.equal(counters(duel({ units: [0, 0] }).events).length, 0);
	assert.equal(
		counters(duel({ units: [0, 1], balance: plainBalance("original") }).events).length,
		0,
	);
});

test("counts gold, turrets and the remaining health of units as wealth", () => {
	// Given - a turret and a unit with half of its health
	const balance = plainBalance("balanced");
	const game = createGame({ balance, mode: "online", seed: 1 });
	const turretKey = "cave_1";
	const unitKey = "cave_melee";
	game.players[0].gold = 1000;
	applyCommand(game, 0, { type: "buildTurret", tier: 1, slot: 0 });
	const unit = spawnUnit(game, { side: 0, key: unitKey, x: 400 });
	unit.health = unit.maxHealth / 2;

	// When - the wealth is measured
	const wealth = wealthOf(game, 0);

	// Then - the turret counts in full and the unit for half
	const { turrets, units } = game.rules;
	assert.deepEqual(wealth, {
		gold: 1000 - turrets[turretKey].cost,
		army: units[unitKey].cost / 2,
		turrets: turrets[turretKey].cost,
	});
});

test("leaves barbarians and overkill out of the wealth", () => {
	// Given - a barbarian and a unit that was hit to below zero this tick
	const game = createGame({ balance: plainBalance("school"), mode: "online", seed: 1 });
	spawnUnit(game, { side: 0, key: "cave_melee", x: 400, origin: "barbarian" });
	spawnUnit(game, { side: 0, key: "cave_melee", x: 500 }).health = -5;

	// Then - neither counts
	assert.equal(wealthOf(game, 0).army, 0);
});

test("summarizes kills, earned gold and army value in real time", () => {
	// Given - a duel at double speed that melee wins, without other income
	const { game } = duel({
		units: [0, 1],
		balance: { ...plainBalance("balanced"), knobs: { gameSpeed: 2 } },
	});

	assert.equal(summarize(game), null);

	const { gold, stats } = game.players[0];

	// When - the match ends
	forfeit(game, 1);

	const summary = summarize(game);

	// Then - the reward counts as earned, the start gold does not
	assert.ok(summary);

	const [winner, loser] = summary.players;
	assert.deepEqual([winner.kills, loser.kills, loser.goldEarned], [1, 0, 0]);
	assert.equal(winner.goldEarned, gold - (250 - 15));

	assert.deepEqual(
		[winner.army[0], Math.max(...winner.army), Math.max(...loser.army)],
		[0, 15, 25],
	);

	assert.equal(summary.seconds, game.time / 2);
	assert.equal(summary.sampleSeconds, 2.5);
	assert.equal(stats.army.length, Math.ceil(game.tick / 300));
	assert.equal(winner.wealth.length, winner.army.length);
	assert.equal(winner.wealth[0], 250 - 15);
	assert.deepEqual(matchSummarySchema.parse(JSON.parse(JSON.stringify(summary))), summary);
});
