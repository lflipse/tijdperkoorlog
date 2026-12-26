import assert from "node:assert/strict";
import { test } from "node:test";
import { plainBalance } from "../src/balance.ts";
import { applyCommand } from "../src/commands.ts";
import { Age, type AgeIndex, type Difficulty, type TurretKey } from "../src/constants.ts";
import { createGame, step } from "../src/game.ts";
import type { Game, Unit } from "../src/state.ts";
import { placeTurret } from "../src/turrets.ts";
import { spawnUnit } from "../src/units.ts";

/* What the original Flash game does, measured in a running match. */

const STURDY = 1e6;

function originalGame(age: AgeIndex = Age.Cave): Game {
	const game = createGame({ balance: plainBalance("original"), mode: "online", seed: 1 });
	Object.assign(game.players[0], { age, gold: 1e6 });
	return game;
}

function runSeconds(game: Game, seconds: number, onTick?: () => void): void {
	for (let i = 0; i < Math.round(seconds * 60); i++) {
		step(game);
		onTick?.();
	}
}

/** An enemy that does nothing but take damage. */
function target(game: Game, x: number): Unit {
	const unit = spawnUnit(game, { side: 1, key: "cave_melee", x });
	const spec = { ...unit.spec, speed: 0, frameEvents: {} };
	Object.assign(unit, { spec, health: STURDY, maxHealth: STURDY });
	return unit;
}

test("hits once per swing, for the full damage minus at most 2", () => {
	// Given - a Club Man in front of an enemy
	const game = originalGame();
	const enemy = target(game, 1000);
	spawnUnit(game, { side: 0, key: "cave_melee", x: 920 });
	const hits: number[] = [];
	let before = enemy.health;

	// When - it fights for ten swings of one second
	runSeconds(game, 10, () => {
		if (enemy.health < before) hits.push(before - enemy.health);
		before = enemy.health;
	});

	// Then - every swing was one hit
	assert.equal(hits.length, 10);
	assert.ok(
		hits.every((damage) => damage > 14 && damage <= 16),
		String(hits),
	);
});

const damagePerSecond: Partial<Record<TurretKey, number>> = {
	cave_1: 8,
	cave_2: 18,
	knight_1: 11.4,
	medival_2: 20,
	miltary_3: 109,
	future_3: 240,
};

for (const [key, expected] of Object.entries(damagePerSecond)) {
	test(`${key} does about ${expected} damage per second`, () => {
		const game = originalGame();
		const enemy = target(game, 474);
		placeTurret(game, { side: 0, slot: 0, key: key as TurretKey });
		runSeconds(game, 60);

		const actual = (STURDY - enemy.health) / 60;
		assert.ok(Math.abs(actual - expected) < 0.05 * expected + 0.2, `${actual}`);
	});
}

test("the Ion Cannon hits the base only with shots that fly past a unit", () => {
	// Given - an Ion Cannon that sees nobody
	const game = originalGame();
	const { base } = game.players[1];
	base.health = STURDY;
	placeTurret(game, { side: 0, slot: 0, key: "future_3" });
	runSeconds(game, 5);
	assert.equal(base.health, STURDY);

	// When - it kills a unit while more shots are on their way
	spawnUnit(game, { side: 1, key: "future_range", x: 1100 }).health = 1;
	runSeconds(game, 5);

	// Then - those shots hit the base behind it
	assert.ok(base.health < STURDY);
});

test("throws an extra splinter when an explosive shell misses", () => {
	const pieces = [true, false].map((isHit) => {
		// Given - an Explosives Cannon and an enemy in its range
		const game = originalGame();
		const enemy = target(game, 800);
		placeTurret(game, { side: 0, slot: 0, key: "medival_3" });
		while (!game.projectiles.some(({ kind }) => kind === "shell")) step(game);

		// When - its first shell lands on the enemy or behind it
		if (!isHit) enemy.dying = true;
		const count = () => game.projectiles.filter(({ kind }) => kind === "shrapnel").length;
		while (count() === 0) step(game);
		return count();
	});

	assert.deepEqual(pieces, [3, 4]);
});

test("drops 22 meteors one by one in five seconds", () => {
	// Given - an empty field
	const game = originalGame();
	const meteors = new Set<unknown>();

	// When - the special is used
	applyCommand(game, 0, { type: "special" });
	const count = () => {
		for (const projectile of game.projectiles) {
			if (projectile.kind === "meteor") meteors.add(projectile);
		}
		return meteors.size;
	};
	runSeconds(game, 1, count);
	const afterOneSecond = count();
	runSeconds(game, 4, count);

	// Then - they are spread over that time
	assert.deepEqual([afterOneSecond, count()], [4, 22]);
});

test("heals an army without raising it above its normal health", () => {
	// Given - a hurt and a healthy unit in the Medieval age
	const game = originalGame(Age.Medieval);
	const [hurt, healthy] = [500, 700].map((x) =>
		spawnUnit(game, { side: 0, key: "medival_tank", x }),
	) as [Unit, Unit];
	const { maxHealth } = healthy;
	hurt.health = 100;

	// When - the healing special runs for one second
	applyCommand(game, 0, { type: "special" });
	runSeconds(game, 1);

	// Then - the hurt unit got 40 health
	assert.equal(Math.round(hurt.health), 140);
	assert.deepEqual([healthy.health, healthy.maxHealth], [maxHealth, maxHealth]);
});

for (const [difficulty, factor] of [1, 1.3, 2].entries()) {
	test(`makes the computer ${factor} times as strong at difficulty ${difficulty}`, () => {
		// Given - a match against the computer
		const balance = plainBalance("original");
		const game = createGame({
			balance,
			mode: "computer",
			seed: 1,
			difficulty: difficulty as Difficulty,
		});
		const own = spawnUnit(game, { side: 0, key: "cave_melee", x: 1000 });
		own.maxHealth = own.health = STURDY;

		// When - one of its units hits once
		const enemy = spawnUnit(game, { side: 1, key: "cave_melee", x: 1080 });
		const { health } = enemy;
		runSeconds(game, 0.9);

		// Then - its health and damage are both multiplied
		const damage = STURDY - own.health;
		assert.equal(health, 55 * factor);
		assert.ok(damage > 16 * factor - 2 && damage <= 16 * factor, `${damage}`);
	});
}

test("follows the fixed turret schedule and never has more than six units", () => {
	// Given - a match against the computer in which nobody can lose
	const balance = plainBalance("original");
	const game = createGame({ balance, mode: "computer", seed: 1 });
	const turrets = () => game.players[1].base.turrets.map((turret) => turret?.key ?? null);
	const seen: string[] = [];
	let mostUnits = 0;

	// When - it plays for two ages
	runSeconds(game, 399, () => {
		game.players[0].base.health = STURDY;
		const now = turrets().join();
		if (seen.at(-1) !== now) seen.push(now);
		mostUnits = Math.max(mostUnits, game.units.filter(({ dying }) => !dying).length);
	});

	// Then - it built what the original builds, in the same order
	assert.deepEqual(seen, [
		",,,",
		"cave_1,,,",
		"cave_2,,,",
		"cave_3,,,",
		"knight_1,,,",
		"knight_3,,,",
		"knight_3,knight_2,,",
	]);
	assert.equal(mostUnits, 6);
	assert.equal(game.players[1].age, Age.Knight);
});
