import { turretKeyOf, unitKeyOf } from "./balance.ts";
import { advanceAge } from "./commands.ts";
import { AI_SPAWN_X, type ClassIndex, LAST_AGE, SLOT_COUNT, TICK_SECONDS } from "./constants.ts";
import { unitBox } from "./field.ts";
import { randomBetween, randomInt } from "./random.ts";
import type { Game } from "./state.ts";
import { placeTurret } from "./turrets.ts";
import { spawnUnit } from "./units.ts";

/** The remake's scripted opponent: free units, turrets and ages on timers. */
export type SpawnerState = {
	readonly kind: "spawner";
	nextUnit: number;
	unitWait: number;
	nextAge: number;
	nextTurret: number;
	turretWait: number;
	/** 0: melee only, 1: adds range, 2: adds tanks. Restarts every age. */
	phase: number;
	nextPhase: number;
	blocked: boolean;
};

const AGE_SECONDS = [0, 200, 220, 240, 0] as const;

export function createSpawner(): SpawnerState {
	return {
		kind: "spawner",
		nextUnit: 3,
		unitWait: 3,
		nextAge: 180,
		nextTurret: 30,
		turretWait: 30,
		phase: 0,
		nextPhase: 60,
		blocked: false,
	};
}

/** Picks a unit and the pause after it; the draw order matters for replays. */
function chooseUnit(game: Game, phase: number): { unit: ClassIndex; wait: readonly [number, number] } {
	if (phase === 0) return { unit: 0, wait: [2, 8] };
	if (phase === 1) {
		return randomInt(game, 1, 2) === 1 ? { unit: 0, wait: [2, 6] } : { unit: 1, wait: [3, 6] };
	}
	const roll = randomInt(game, 1, 4);
	if (roll === 1) return { unit: 0, wait: [2, 4] };
	return roll === 2 ? { unit: 1, wait: [2, 4] } : { unit: 2, wait: [4, 6] };
}

function tickUnits(game: Game, ai: SpawnerState): void {
	const isBlocked = game.units.some((unit) => {
		const { left, right } = unitBox(unit);
		return !unit.dying && right > AI_SPAWN_X - 25 && left < AI_SPAWN_X + 25;
	});
	if (isBlocked) {
		ai.blocked = true;
		return;
	}
	if (ai.blocked) {
		ai.blocked = false;
		ai.nextUnit = ai.unitWait;
	}
	ai.nextUnit -= TICK_SECONDS;
	if (ai.nextUnit > 0) return;
	const { unit, wait } = chooseUnit(game, ai.phase);
	spawnUnit(game, { side: 1, key: unitKeyOf(game.players[1].age, unit), x: AI_SPAWN_X });
	ai.unitWait = randomBetween(game, wait[0], wait[1]);
	ai.nextUnit = ai.unitWait;
}

function tickAge(game: Game, ai: SpawnerState): void {
	if (ai.phase < 2) {
		ai.nextPhase -= TICK_SECONDS;
		if (ai.nextPhase <= 0) {
			ai.phase++;
			ai.nextPhase = 60;
		}
	}
	const player = game.players[1];
	if (player.age === LAST_AGE) return;
	ai.nextAge -= TICK_SECONDS;
	if (ai.nextAge > 0) return;
	advanceAge(game, 1);
	ai.nextAge = AGE_SECONDS[player.age];
	ai.phase = 0;
	ai.nextPhase = 60;
}

function tickTurrets(game: Game, ai: SpawnerState): void {
	ai.nextTurret -= TICK_SECONDS;
	if (ai.nextTurret > 0) return;
	ai.nextTurret = ai.turretWait;
	const { age, base } = game.players[1];
	const place = (slot: number, tier: number) => placeTurret(game, { side: 1, slot, key: turretKeyOf(age, tier) });
	const isOutdated = (key: string) => !turretKeyOf(age, 1).startsWith(key.slice(0, -1));
	const action = randomInt(game, 1, 4);
	if (action === 1) {
		const slot = base.slots.indexOf(0);
		if (slot < 0) return;
		place(slot, 1);
		ai.turretWait += 15;
	} else if (action === 2) {
		const slot = randomInt(game, 0, SLOT_COUNT - 1);
		const turret = base.turrets[slot];
		if (!turret) return;
		const tier = Number(turret.key.slice(-1));
		if (isOutdated(turret.key)) place(slot, 1);
		else if (tier < 3) place(slot, tier + 1);
	} else if (action === 3) {
		const slot = base.slots.indexOf(-1);
		if (slot < 0) return;
		base.slots[slot] = 0;
		ai.turretWait += 15;
	} else {
		const slot = base.turrets.findIndex((turret) => turret && isOutdated(turret.key));
		if (slot < 0) return;
		base.turrets[slot] = null;
		base.slots[slot] = 0;
	}
}

export function tickSpawner(game: Game, ai: SpawnerState): void {
	tickUnits(game, ai);
	tickAge(game, ai);
	tickTurrets(game, ai);
}
