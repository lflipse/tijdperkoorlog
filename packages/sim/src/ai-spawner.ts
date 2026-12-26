import { advanceAge } from "./commands.ts";
import {
	Age,
	type AgeIndex,
	CLASS_INDEXES,
	type ClassIndex,
	LAST_AGE,
	SLOT_COUNT,
	TICK_SECONDS,
	TRAIN_SECONDS,
	type TurretKey,
	type UnitKey,
} from "./constants.ts";
import { spawnPoint } from "./economy.ts";
import { livingUnits } from "./field.ts";
import { unitKeyOf } from "./keys.ts";
import { randomInt } from "./random.ts";
import type { Game } from "./state.ts";
import { placeTurret } from "./turrets.ts";
import { spawnUnit } from "./units.ts";

/** The computer of the original game: free units, turrets and ages on a fixed schedule. */
export type SpawnerState = {
	readonly kind: "spawner";
	/** Seconds in the current age. */
	ageTime: number;
	/** Seconds until it decides again whether it wants a unit. */
	nextDecision: number;
	wantsUnit: boolean;
	training: { readonly key: UnitKey; secondsLeft: number } | null;
	/** Changes of its turrets that it made in this age. */
	turretChanges: number;
};

const AGE_SECONDS = 200;
const DECISION_SECONDS = 1;
const UNIT_CHANCE = 0.3;
const MAX_UNITS = 6;
/** Seconds into every age at which it starts to use range units and tanks. */
const RANGE_FROM = 37.5;
const TANKS_FROM = 125;

export function createSpawner(): SpawnerState {
	return {
		kind: "spawner",
		ageTime: 0,
		nextDecision: DECISION_SECONDS,
		wantsUnit: false,
		training: null,
		turretChanges: 0,
	};
}

function chooseUnit(game: Game, ageTime: number): ClassIndex {
	if (ageTime < RANGE_FROM) return 0;

	const options = ageTime < TANKS_FROM ? ([0, 1] as const) : CLASS_INDEXES;
	return options[randomInt(game, 0, options.length - 1)] ?? 0;
}

function decide(game: Game, ai: SpawnerState): void {
	ai.nextDecision -= TICK_SECONDS;
	if (ai.nextDecision > 0) return;

	ai.nextDecision += DECISION_SECONDS;
	ai.wantsUnit = game.random() < UNIT_CHANCE;
}

function tickTraining(game: Game, ai: SpawnerState): void {
	if (!ai.training) return;

	ai.training.secondsLeft -= TICK_SECONDS;
	if (ai.training.secondsLeft > 0) return;

	spawnUnit(game, { side: 1, key: ai.training.key, x: spawnPoint(game, 1) });
	ai.training = null;
}

function startTraining(game: Game, ai: SpawnerState): void {
	if (!ai.wantsUnit || ai.training || livingUnits(game, 1).length >= MAX_UNITS) return;

	const key = unitKeyOf(game.players[1].age, chooseUnit(game, ai.ageTime));
	ai.training = { key, secondsLeft: TRAIN_SECONDS[key] };
	ai.wantsUnit = false;
}

function tickAge(game: Game, ai: SpawnerState): void {
	ai.ageTime += TICK_SECONDS;
	if (ai.ageTime < AGE_SECONDS || game.players[1].age === LAST_AGE) return;

	advanceAge(game, 1);
	ai.ageTime = 0;
	ai.turretChanges = 0;
}

type TurretPlan = {
	/** Seconds into the age. */
	readonly at: number;
	/** What stands in each slot it owns from then on, from the lowest up. */
	readonly turrets: readonly (TurretKey | null)[];
};

const TURRET_PLANS: Readonly<Record<AgeIndex, readonly TurretPlan[]>> = {
	[Age.Cave]: [
		{ at: 25, turrets: ["cave_1"] },
		{ at: 100, turrets: ["cave_2"] },
		{ at: 150, turrets: ["cave_3"] },
	],
	[Age.Knight]: [
		{ at: 25, turrets: ["knight_1"] },
		{ at: 100, turrets: ["knight_3", null] },
		{ at: 150, turrets: ["knight_3", "knight_2"] },
	],
	[Age.Medieval]: [
		{ at: 25, turrets: ["medival_1", "knight_2"] },
		{ at: 100, turrets: ["medival_1", "medival_1", null] },
		{ at: 150, turrets: [null, null, "medival_3"] },
	],
	[Age.Military]: [
		{ at: 125, turrets: ["miltary_1", null, "medival_3"] },
		{ at: 175, turrets: [null, "miltary_2", null] },
	],
	[Age.Future]: [
		{ at: 125, turrets: ["future_1", "miltary_2", null] },
		{ at: 300, turrets: [null, "future_2", null] },
		{ at: 500, turrets: [null, null, null, "future_3"] },
	],
};

function applyPlan(game: Game, { turrets }: TurretPlan): void {
	const { base } = game.players[1];
	for (let slot = 0; slot < SLOT_COUNT; slot++) {
		const key = turrets[slot];
		if (key === undefined || base.turrets[slot]?.key === key) continue;

		base.turrets[slot] = null;
		base.slots[slot] = 0;
		if (key) placeTurret(game, { side: 1, slot, key });
	}
}

function tickTurrets(game: Game, ai: SpawnerState): void {
	const plan = TURRET_PLANS[game.players[1].age][ai.turretChanges];
	if (!plan || ai.ageTime < plan.at) return;

	applyPlan(game, plan);
	ai.turretChanges++;
}

export function tickSpawner(game: Game, ai: SpawnerState): void {
	tickAge(game, ai);
	tickTurrets(game, ai);
	decide(game, ai);
	tickTraining(game, ai);
	startTraining(game, ai);
}
