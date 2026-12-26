import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { balanceChanges, balanceSchema, plainBalance, resolveRules } from "../src/balance.ts";
import { applyCommand, type Command } from "../src/commands.ts";
import { Age, ENTRANCE_X, SCHOOL, WORLD_WIDTH } from "../src/constants.ts";
import { spawnPoint } from "../src/economy.ts";
import { createGame, forfeit, step } from "../src/game.ts";
import type { Game } from "../src/state.ts";

function onlineGame(base: "original" | "balanced" | "school"): Game {
	return createGame({ balance: plainBalance(base), mode: "online", seed: 1 });
}

function runSeconds(game: Game, seconds: number): void {
	for (let i = 0; i < seconds * 60; i++) step(game);
}

describe("balance", () => {
	test("weakens range units only in the school rules", () => {
		// Given - the rule sets
		const damageIn = (base: "balanced" | "school") =>
			resolveRules(plainBalance(base)).units.knight_range.damage;

		// When / Then - the 10% nerf applies to school only
		assert.equal(damageIn("balanced"), 7);
		assert.equal(damageIn("school"), 6);
	});

	test("applies overrides on top of the base rules", () => {
		// Given - one changed knob and one changed unit stat
		const startGold = 999;
		const cost = 42;
		const config = {
			...plainBalance("balanced"),
			knobs: { startGold },
			units: { cave_tank: { cost } },
		};

		// When - the rules are resolved
		const rules = resolveRules(config);

		// Then - only those values differ
		assert.equal(rules.knobs.startGold, startGold);
		assert.equal(rules.units.cave_tank.cost, cost);

		assert.deepEqual(
			balanceChanges(config).map(({ key }) => key),
			["startGold", "cave_tank"],
		);
	});

	for (const [name, config] of Object.entries({
		"a knob out of range": { base: "balanced", knobs: { trainTime: 0 } },
		"an unknown unit": { base: "balanced", units: { wizard: { cost: 1 } } },
		"an unknown knob": { base: "balanced", knobs: { cheat: 1 } },
		"a fractional price": { base: "balanced", units: { cave_melee: { cost: 1.5 } } },
		"infinite health": {
			base: "balanced",
			units: { cave_melee: { health: Number.POSITIVE_INFINITY } },
		},
	})) {
		test(`rejects ${name}`, () => {
			assert.equal(balanceSchema.safeParse(config).success, false);
		});
	}
});

describe("commands", () => {
	const schoolCommands: Command[] = [
		{ type: "school" },
		{ type: "research", unit: 0, kind: "attack" },
		{ type: "workshop" },
		{ type: "sellSchool" },
	];

	test("lets the second player build a school and research", () => {
		// Given - a school match with a rich second player and a busy field
		const game = onlineGame("school");
		const guest = game.players[1];

		Object.assign(guest, { gold: 10_000, xp: 100_000 });
		applyCommand(game, 1, { type: "train", unit: 0 });

		// When - the guest builds a school, waits and researches
		const built = applyCommand(game, 1, { type: "school" });

		runSeconds(game, 36);

		const researched = applyCommand(game, 1, { type: "research", unit: 2, kind: "defense" });

		// Then - both work for side 1
		assert.deepEqual([built.ok, researched.ok], [true, true]);
		assert.equal(guest.school, 1);
		assert.deepEqual(guest.defenseResearch, [0, 0, 1]);
	});

	for (const command of schoolCommands) {
		test(`rejects ${command.type} without the school rules`, () => {
			const game = onlineGame("balanced");
			game.players[0].gold = 1e6;
			assert.deepEqual(applyCommand(game, 0, command), { ok: false, reason: "unavailable" });
		});
	}

	test("does not charge for a unit when the queue is full", () => {
		// Given - a player with plenty of gold and a full queue
		const game = onlineGame("original");
		const player = game.players[0];

		player.gold = 1000;
		for (let i = 0; i < 5; i++) applyCommand(game, 0, { type: "train", unit: 0 });

		const goldBefore = player.gold;

		// When - one more unit is ordered
		const result = applyCommand(game, 0, { type: "train", unit: 0 });

		// Then - it is refused for free
		assert.deepEqual(result, { ok: false, reason: "queueFull" });
		assert.equal(player.gold, goldBefore);
	});
});

for (const mode of ["computer", "online"] as const) {
	test(`spawns both players at the door of their own building in ${mode} matches`, () => {
		// Given - players in different ages, whose buildings have different doors
		const game = createGame({ balance: plainBalance("original"), mode, seed: 1 });
		game.players[0].age = Age.Knight;
		game.players[1].age = Age.Future;

		// When / Then - each unit appears at the door of that age, mirrored for side 1
		assert.equal(spawnPoint(game, 0), ENTRANCE_X[Age.Knight]);
		assert.equal(spawnPoint(game, 1), WORLD_WIDTH - ENTRANCE_X[Age.Future]);
	});
}

describe("barbarians", () => {
	const barbarianDelay = 10;
	const barbarianGrace = 20;
	const emptySchoolGame = (startGold: number) =>
		createGame({
			balance: { ...plainBalance("school"), knobs: { startGold, barbarianDelay, barbarianGrace } },
			mode: "online",
			seed: 1,
		});

	const origins = (game: Game) => new Set(game.units.map(({ origin }) => origin));

	test("stay away until the quiet start and the countdown are over", () => {
		// Given - a match in which nobody trains a unit
		const game = emptySchoolGame(400);

		// When - it runs until just before the end of the countdown
		runSeconds(game, barbarianGrace + barbarianDelay - 1);

		// Then - the field is still empty
		assert.equal(game.units.length, 0);
	});

	test("attack once the quiet start and the countdown are over", () => {
		const game = emptySchoolGame(400);
		runSeconds(game, barbarianGrace + barbarianDelay + 1);
		assert.deepEqual(origins(game), new Set(["barbarian"]));
	});

	test("do not delay the militia of a player without gold", () => {
		const game = emptySchoolGame(0);
		runSeconds(game, SCHOOL.militiaSeconds + 1);
		assert.deepEqual(origins(game), new Set(["militia"]));
	});
});

test("gives the win to the opponent when a player forfeits", () => {
	const game = onlineGame("original");
	forfeit(game, 0);
	assert.equal(game.winner, 1);
});

test("runs two matches with different balance side by side", () => {
	// Given - an original and a school match
	const original = onlineGame("original");
	const school = onlineGame("school");

	// When - both run interleaved
	for (let i = 0; i < 60; i++) {
		step(original);
		step(school);
	}

	// Then - neither leaks into the other
	assert.equal(original.rules.units.knight_range.damage, 12);
	assert.equal(school.rules.units.knight_range.damage, 6);
});
