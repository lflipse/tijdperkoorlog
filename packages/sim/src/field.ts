import {
	BASE_HALF_WIDTH,
	BASE_HEIGHT,
	BASE_X,
	BASE_Y,
	FIELD_X,
	GROUND_Y,
	type Side,
	WORLD_WIDTH,
} from "./constants.ts";
import type { Game, Unit } from "./state.ts";

export type Box = {
	readonly left: number;
	readonly right: number;
	readonly top: number;
	readonly bottom: number;
};

export function unitBox(unit: Unit): Box {
	const { width, height, offsetY } = unit.spec.collider;
	return {
		left: unit.x - width / 2,
		right: unit.x + width / 2,
		top: GROUND_Y + offsetY - height / 2,
		bottom: GROUND_Y + offsetY + height / 2,
	};
}

export function baseBox(side: Side): Box {
	return {
		left: BASE_X[side] - BASE_HALF_WIDTH,
		right: BASE_X[side] + BASE_HALF_WIDTH,
		top: BASE_Y - BASE_HEIGHT,
		bottom: BASE_Y,
	};
}

/** Mirrors an x coordinate for side 1, so both sides can be written from side 0's view. */
export function mirrorX(side: Side, x: number): number {
	return side === 1 ? WORLD_WIDTH - x : x;
}

/** Walking direction of a side: 1 to the right, -1 to the left. */
export function directionOf(side: Side): 1 | -1 {
	return side === 1 ? -1 : 1;
}

/** 0 at the side's own base, 1 at the opponent's. */
export function fieldProgress(side: Side, x: number): number {
	return Math.max(0, Math.min(1, (mirrorX(side, x) - FIELD_X[0]) / (FIELD_X[1] - FIELD_X[0])));
}

export function isOwnHalf(side: Side, x: number): boolean {
	return side === 0 ? x <= WORLD_WIDTH / 2 : x >= WORLD_WIDTH / 2;
}

export function livingUnits(game: Game, side: Side): Unit[] {
	return game.units.filter((unit) => unit.side === side && !unit.dying);
}
