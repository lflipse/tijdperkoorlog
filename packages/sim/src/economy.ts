import { type Rules, unitKeyOf } from "./balance.ts";
import {
	AGE_GOLD_SCALE,
	AI_SPAWN_X,
	BASE_QUEUE_SIZE,
	type ClassIndex,
	SCHOOL,
	type Side,
	SPAWN_AREA_X,
	SPAWN_X,
	TICK_SECONDS,
} from "./constants.ts";
import { livingUnits, unitBox } from "./field.ts";
import type { Game, Player } from "./state.ts";
import { spawnUnit } from "./units.ts";

/** The part of a player that prices depend on, so the client can price a synced player too. */
export type Buyer = Pick<Player, "age" | "attackResearch" | "defenseResearch" | "workshop">;

/** Every research level makes the unit pricier, by at least 1 gold so rounding cannot hide it. */
export function unitPrice(rules: Rules, buyer: Buyer, classIndex: ClassIndex): number {
	const { cost } = rules.units[unitKeyOf(buyer.age, classIndex)];
	if (!rules.hasSchool) return cost;
	const levels = buyer.attackResearch[classIndex] + buyer.defenseResearch[classIndex];
	return cost + Math.max(1, Math.round(cost * SCHOOL.researchPriceIncrease)) * levels;
}

export function schoolPrice(age: Player["age"], level: number): number {
	return Math.round(SCHOOL.price * Math.sqrt(AGE_GOLD_SCALE[age]) * SCHOOL.priceStep ** level);
}

export function workshopPrice({ age, workshop }: Buyer): number {
	return Math.round(SCHOOL.workshopPrice * AGE_GOLD_SCALE[age] * 2 ** workshop);
}

export function queueSize({ workshop }: Pick<Buyer, "workshop">): number {
	return BASE_QUEUE_SIZE + SCHOOL.workshopQueue * workshop;
}

export function spawnPoint(game: Game, side: Side): number {
	return side === 1 && game.mode === "computer" ? AI_SPAWN_X : SPAWN_X[side];
}

export function isSpawnBlocked(game: Game, side: Side): boolean {
	const center = side === 1 && game.mode === "computer" ? AI_SPAWN_X : SPAWN_AREA_X[side];
	return livingUnits(game, side).some((unit) => {
		const { left, right } = unitBox(unit);
		return right > center - 25 && left < center + 25;
	});
}

function spawnNextInQueue(game: Game, side: Side): void {
	const player = game.players[side];
	if (isSpawnBlocked(game, side)) {
		player.waitingForSpace = true;
		return;
	}
	const next = player.queue.shift();
	if (next) spawnUnit(game, { side, key: next.key, x: spawnPoint(game, side) });
	player.trainElapsed = 0;
	player.training = false;
	player.waitingForSpace = false;
}

export function tickQueue(game: Game, side: Side): void {
	const player = game.players[side];
	const [first] = player.queue;
	if (!first) return;
	if (!player.training) {
		player.training = true;
		player.waitingForSpace = false;
		player.trainElapsed = 0;
		player.trainDuration = first.seconds / (1 + SCHOOL.workshopSpeed * player.workshop);
	}
	if (player.waitingForSpace) {
		spawnNextInQueue(game, side);
		return;
	}
	player.trainElapsed += TICK_SECONDS;
	if (player.trainElapsed < player.trainDuration) return;
	player.trainElapsed = player.trainDuration;
	spawnNextInQueue(game, side);
}
