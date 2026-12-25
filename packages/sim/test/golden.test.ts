import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { type BalanceConfig, plainBalance } from "../src/balance.ts";
import { applyCommand, commandSchema } from "../src/commands.ts";
import { createGame, step } from "../src/game.ts";
import type { Animation, Game, Projectile } from "../src/state.ts";
import { type Driver, play, SCENARIOS, type Scenario, type Snapshot } from "./scenarios.ts";

const golden: Record<string, string[]> = JSON.parse(readFileSync(new URL("./golden.json", import.meta.url), "utf8"));

/** The legacy "bal" rules wrongly included the range nerf of the school rules. */
const LEGACY_BALANCED: BalanceConfig = {
	...plainBalance("balanced"),
	units: {
		cave_range: { damage: 5 },
		knight_range: { damage: 6 },
		medival_range: { damage: 19 },
		miltary_range: { damage: 39 },
		future_range: { damage: 77 },
	},
};
const BALANCE = { orig: plainBalance("original"), bal: LEGACY_BALANCED, tech: plainBalance("school") };

const PROJECTILE_KINDS: Record<Projectile["kind"], string> = {
	shell: "p",
	shrapnel: "o",
	bomb: "b",
	meteor: "c",
	arrow: "a",
	plane: "plane",
	lasers: "lasers",
};

function toCommand(name: string, [first = 0, second = 0]: number[]): unknown {
	switch (name) {
		case "unit":
			return { type: "train", unit: first === 3 ? "super_soldier" : first };
		case "turret":
			return { type: "buildTurret", tier: first, slot: second };
		case "sell":
			return { type: "sellTurret", slot: first };
		case "slot":
			return { type: "buySlot" };
		case "research":
			return { type: "research", unit: first, kind: second ? "defense" : "attack" };
		default:
			return { type: name };
	}
}

const anim = (a: Animation | undefined) => (a ? [a.name, a.frame, a.time, a.playing] : null);

function splitKey(key: string): [age: string, unit: string] {
	const at = key.indexOf("_");
	return [key.slice(0, at), key.slice(at + 1)];
}

/** Describes the new state in the shape that legacy.ts records. */
function snapshot(game: Game): Snapshot {
	return {
		winner: game.winner ?? -1,
		players: game.players.map((p) => [
			p.gold,
			p.xp,
			p.age,
			p.base.health,
			p.base.maxHealth,
			p.base.slots,
			p.base.turrets.map((t) => (t ? [t.key, anim(t.anim), t.rotation, t.targets.map((u) => u.id)] : null)),
			p.queue.map((q) => [splitKey(q.key)[1], q.seconds, splitKey(q.key)[0]]),
			p.training,
			p.waitingForSpace,
			p.trainElapsed,
			p.trainDuration,
			p.specialCooldown,
			p.healing,
			p.healSeconds,
			p.school,
			p.schoolBuildLeft,
			p.attackResearch,
			p.defenseResearch,
			p.researchPerAge,
			p.idleSeconds,
			p.workshop,
		]),
		units: game.units.map((u) => [
			u.id,
			u.side,
			u.key,
			u.x,
			u.health,
			u.maxHealth,
			u.state,
			anim(u.anim),
			u.dying,
			u.corpseTime ?? -1,
			u.origin,
		]),
		projectiles: game.projectiles.map((p) => [
			PROJECTILE_KINDS[p.kind],
			p.side,
			p.kind === "lasers" ? null : p.x,
			p.kind === "lasers" ? null : p.y,
			"rotation" in p ? p.rotation : null,
			"timeLeft" in p ? p.timeLeft : null,
			"image" in p ? `i:${p.image}` : null,
			"anim" in p ? anim(p.anim) : null,
		]),
	};
}

function driver(scenario: Scenario): Driver {
	const game = createGame({
		balance: BALANCE[scenario.rules],
		mode: scenario.mode === "ai" ? "computer" : "online",
		seed: scenario.seed,
		difficulty: scenario.difficulty,
	});
	return {
		command: (side, name, ...args) => {
			applyCommand(game, side, commandSchema.parse(toCommand(name, args)));
		},
		grant(side, gold, xp) {
			game.players[side].gold += gold;
			game.players[side].xp += xp;
		},
		step: () => step(game),
		isOver: () => game.winner !== null,
		snapshot: () => snapshot(game),
	};
}

for (const scenario of SCENARIOS) {
	test(`plays ${scenario.name} exactly like the original JavaScript sim`, () => {
		// Given - a seeded match and the hashes recorded from the original
		const expected = golden[scenario.name] ?? [];

		// When - the same commands are played on the new sim
		const actual = play(scenario, driver(scenario));

		// Then - no second of the match differs
		const firstDifference = expected.findIndex((hash, second) => hash !== actual[second]);
		assert.equal(firstDifference, -1, `differs from second ${firstDifference + 1}`);
		assert.equal(actual.length, expected.length);
	});
}
