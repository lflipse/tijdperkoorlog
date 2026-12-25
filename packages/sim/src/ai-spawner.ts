import { advanceAge } from "./commands.ts";
import {
	type ClassIndex,
	LAST_AGE,
	SLOT_COUNT,
	TICK_SECONDS,
	type TurretTier,
} from "./constants.ts";
import { isAtEntrance, spawnPoint } from "./economy.ts";
import { ageOf, tierOf, turretKeyOf, unitKeyOf } from "./keys.ts";
import { randomBetween, randomInt } from "./random.ts";
import type { Game, Player, Turret } from "./state.ts";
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
const PHASE_SECONDS = 60;
const LAST_PHASE = 2;
/** Every new turret or slot makes the next change take this much longer. */
const TURRET_WAIT_INCREASE = 15;

export function createSpawner(): SpawnerState {
	return {
		kind: "spawner",
		nextUnit: 3,
		unitWait: 3,
		nextAge: 180,
		nextTurret: 30,
		turretWait: 30,
		phase: 0,
		nextPhase: PHASE_SECONDS,
		blocked: false,
	};
}

/** Picks a unit and the pause after it; the draw order matters for replays. */
function chooseUnit(
	game: Game,
	phase: number,
): { unit: ClassIndex; wait: readonly [number, number] } {
	if (phase === 0) return { unit: 0, wait: [2, 8] };
	if (phase === 1) {
		return randomInt(game, 1, 2) === 1 ? { unit: 0, wait: [2, 6] } : { unit: 1, wait: [3, 6] };
	}

	const roll = randomInt(game, 1, 4);
	if (roll === 1) return { unit: 0, wait: [2, 4] };

	return roll === 2 ? { unit: 1, wait: [2, 4] } : { unit: 2, wait: [4, 6] };
}

function tickUnits(game: Game, ai: SpawnerState): void {
	const isBlocked = game.units.some((unit) => !unit.dying && isAtEntrance(game, 1, unit));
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
	spawnUnit(game, { side: 1, key: unitKeyOf(game.players[1].age, unit), x: spawnPoint(game, 1) });
	ai.unitWait = randomBetween(game, wait[0], wait[1]);
	ai.nextUnit = ai.unitWait;
}

/** Within an age the unit mix grows step by step. */
function tickPhase(ai: SpawnerState): void {
	if (ai.phase >= LAST_PHASE) return;

	ai.nextPhase -= TICK_SECONDS;
	if (ai.nextPhase > 0) return;

	ai.phase++;
	ai.nextPhase = PHASE_SECONDS;
}

function tickAge(game: Game, ai: SpawnerState): void {
	const player = game.players[1];
	if (player.age === LAST_AGE) return;

	ai.nextAge -= TICK_SECONDS;
	if (ai.nextAge > 0) return;

	advanceAge(game, 1);
	ai.nextAge = AGE_SECONDS[player.age];
	ai.phase = 0;
	ai.nextPhase = PHASE_SECONDS;
}

function isOutdated({ age }: Player, turret: Turret): boolean {
	return ageOf(turret.key) !== age;
}

function buildTurret(game: Game, slot: number, tier: TurretTier): void {
	placeTurret(game, { side: 1, slot, key: turretKeyOf(game.players[1].age, tier) });
}

function fillEmptySlot(game: Game, ai: SpawnerState): void {
	const slot = game.players[1].base.slots.indexOf(0);
	if (slot < 0) return;

	buildTurret(game, slot, 1);
	ai.turretWait += TURRET_WAIT_INCREASE;
}

/** Replaces a turret of an earlier age or raises one of this age by a tier. */
function upgradeRandomTurret(game: Game): void {
	const player = game.players[1];
	const slot = randomInt(game, 0, SLOT_COUNT - 1);
	const turret = player.base.turrets[slot];
	if (!turret) return;

	const tier = tierOf(turret.key);
	if (isOutdated(player, turret)) buildTurret(game, slot, 1);
	else if (tier < 3) buildTurret(game, slot, tier === 1 ? 2 : 3);
}

function addSlot(game: Game, ai: SpawnerState): void {
	const { slots } = game.players[1].base;
	const slot = slots.indexOf(-1);
	if (slot < 0) return;

	slots[slot] = 0;
	ai.turretWait += TURRET_WAIT_INCREASE;
}

function removeOutdatedTurret(game: Game): void {
	const player = game.players[1];
	const { slots, turrets } = player.base;
	const slot = turrets.findIndex((turret) => turret && isOutdated(player, turret));
	if (slot < 0) return;

	turrets[slot] = null;
	slots[slot] = 0;
}

/** Tries one random change to its turrets each time the timer runs out. */
function tickTurrets(game: Game, ai: SpawnerState): void {
	ai.nextTurret -= TICK_SECONDS;
	if (ai.nextTurret > 0) return;
	ai.nextTurret = ai.turretWait;

	const action = randomInt(game, 1, 4);
	if (action === 1) fillEmptySlot(game, ai);
	else if (action === 2) upgradeRandomTurret(game);
	else if (action === 3) addSlot(game, ai);
	else removeOutdatedTurret(game);
}

export function tickSpawner(game: Game, ai: SpawnerState): void {
	tickUnits(game, ai);
	tickPhase(ai);
	tickAge(game, ai);
	tickTurrets(game, ai);
}
