import { plainBalance } from "../src/balance.ts";
import { applyCommand, commandSchema } from "../src/commands.ts";
import { createGame, step } from "../src/game.ts";
import type { Animation, Game, Projectile } from "../src/state.ts";
import type { Driver, Scenario, Snapshot } from "./scenarios.ts";

const BALANCE = {
	orig: plainBalance("original"),
	bal: plainBalance("balanced"),
	tech: plainBalance("school"),
};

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

const anim = (animation: Animation | undefined) =>
	animation ? [animation.name, animation.frame, animation.time, animation.playing] : null;

function splitKey(key: string): [age: string, unit: string] {
	const at = key.indexOf("_");
	return [key.slice(0, at), key.slice(at + 1)];
}

/** Describes the new state as plain values, so it can be hashed. */
function snapshot(game: Game): Snapshot {
	return {
		winner: game.winner ?? -1,
		players: game.players.map((player) => [
			player.gold,
			player.xp,
			player.age,
			player.base.health,
			player.base.maxHealth,
			player.base.slots,
			player.base.turrets.map((turret) =>
				turret
					? [turret.key, anim(turret.anim), turret.rotation, turret.targets.map((unit) => unit.id)]
					: null,
			),
			player.queue.map(({ key, seconds }) => {
				const [age, unit] = splitKey(key);
				return [unit, seconds, age];
			}),
			player.training,
			player.waitingForSpace,
			player.trainElapsed,
			player.trainDuration,
			player.specialCooldown,
			player.healing,
			player.healSeconds,
			player.school,
			player.schoolBuildLeft,
			player.attackResearch,
			player.defenseResearch,
			player.researchPerAge,
			player.idleSeconds,
			player.workshop,
		]),
		units: game.units.map((unit) => [
			unit.id,
			unit.side,
			unit.key,
			unit.x,
			unit.health,
			unit.maxHealth,
			unit.state,
			anim(unit.anim),
			unit.dying,
			unit.corpseTime ?? -1,
			unit.origin,
		]),
		projectiles: game.projectiles.map((projectile) => [
			PROJECTILE_KINDS[projectile.kind],
			projectile.side,
			projectile.kind === "lasers" ? null : projectile.x,
			projectile.kind === "lasers" ? null : projectile.y,
			"rotation" in projectile ? projectile.rotation : null,
			"timeLeft" in projectile ? projectile.timeLeft : null,
			"image" in projectile ? `i:${projectile.image}` : null,
			"anim" in projectile ? anim(projectile.anim) : null,
		]),
	};
}

/** Lets a scenario play on the sim. */
export function driver(scenario: Scenario): Driver {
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
