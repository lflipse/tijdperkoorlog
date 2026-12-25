import type { Rules } from "./balance.ts";
import {
	AGE_GOLD_SCALE,
	BASE_QUEUE_SIZE,
	type ClassIndex,
	ENTRANCE_X,
	SCHOOL,
	type Side,
	TICK_SECONDS,
} from "./constants.ts";
import { directionOf, livingUnits, mirrorX, unitBox } from "./field.ts";
import { unitKeyOf } from "./keys.ts";
import type { Game, Player, Unit } from "./state.ts";
import { spawnUnit } from "./units.ts";

/** The part of a player that prices depend on, so the client can price a synced player too. */
type Buyer = Pick<Player, "age" | "attackResearch" | "defenseResearch" | "workshop">;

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
	return mirrorX(side, ENTRANCE_X[game.players[side].age]);
}

function isSpawnBlocked(game: Game, side: Side): boolean {
	return livingUnits(game, side).some((unit) => isAtEntrance(game, side, unit));
}

/** Is the unit in the area just outside the entrance that must be clear for the next one? */
export function isAtEntrance(game: Game, side: Side, unit: Unit): boolean {
	const center = spawnPoint(game, side) + directionOf(side) * 32;
	const { left, right } = unitBox(unit);
	return right > center - 25 && left < center + 25;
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
