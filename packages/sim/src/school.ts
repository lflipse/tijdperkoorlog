import { type Rules, unitKeyOf } from "./balance.ts";
import { AGE_XP_SCALE, FIELD_X, opponentOf, SCHOOL, type Side, TICK_SECONDS } from "./constants.ts";
import { spawnPoint, unitPrice } from "./economy.ts";
import { fieldProgress, livingUnits, mirrorX } from "./field.ts";
import type { Game, UnitOrigin } from "./state.ts";
import { spawnUnit } from "./units.ts";

function tickConstruction(game: Game, side: Side): void {
	const player = game.players[side];
	if (player.schoolBuildLeft <= 0) return;
	const enemies = livingUnits(game, opponentOf(side));
	if (enemies.some((unit) => fieldProgress(side, unit.x) < SCHOOL.threatZone)) return;
	player.schoolBuildLeft -= TICK_SECONDS;
	if (player.schoolBuildLeft > 0) return;
	player.schoolBuildLeft = 0;
	player.school++;
}

/** Grey units of your own age that attack you when your field stays empty. */
function spawnBarbarians(game: Game, side: Side): void {
	const key = unitKeyOf(game.players[side].age, 0);
	for (let i = 0; i < SCHOOL.idleUnits; i++) {
		const x = FIELD_X[0] + (SCHOOL.barbarianDistance + i * 0.03) * (FIELD_X[1] - FIELD_X[0]);
		spawnUnit(game, { side: opponentOf(side), key, x: mirrorX(side, x), origin: "barbarian" });
	}
}

/** Free units for a player who has an empty field and cannot afford anything. */
function spawnMilitia(game: Game, side: Side): void {
	const key = unitKeyOf(game.players[side].age, 0);
	for (let i = 0; i < SCHOOL.idleUnits; i++) {
		const x = spawnPoint(game, side) + (side === 1 ? 1 : -1) * i * 30;
		spawnUnit(game, { side, key, x, origin: "militia" });
	}
}

/** How long the field must stay empty before militia or barbarians appear. */
export function idleLimit({ knobs }: Rules, outcome: UnitOrigin): number {
	return outcome === "militia" ? SCHOOL.militiaSeconds : knobs.barbarianDelay;
}

function tickIdleClock(game: Game, side: Side): void {
	const player = game.players[side];
	const isBusy = game.units.some((unit) => !unit.dying && (unit.origin === "barbarian") !== (unit.side === side));
	if (isBusy) {
		player.idleSeconds = 0;
		return;
	}
	if (player.idleSeconds === 0) {
		const isBroke = player.gold < unitPrice(game.rules, player, 0);
		player.idleOutcome = isBroke ? "militia" : "barbarian";
	}
	if (player.idleOutcome === "barbarian" && game.time < game.rules.knobs.barbarianGrace) return;
	player.idleSeconds += TICK_SECONDS;
	if (player.idleSeconds < idleLimit(game.rules, player.idleOutcome)) return;
	player.idleSeconds = 0;
	if (player.idleOutcome === "militia") spawnMilitia(game, side);
	else spawnBarbarians(game, side);
}

export function tickSchool(game: Game, side: Side): void {
	tickConstruction(game, side);
	tickIdleClock(game, side);
	const player = game.players[side];
	player.xp += ((SCHOOL.xpRate * player.school * AGE_XP_SCALE[player.age]) / 60) * TICK_SECONDS;
}
