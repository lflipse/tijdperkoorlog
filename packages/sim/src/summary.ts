import { z } from "zod";
import { SIDES, type Side, TICK_SECONDS } from "./constants.ts";
import { livingUnits } from "./field.ts";
import type { Game, Unit } from "./state.ts";

const SAMPLE_SECONDS = 5;
const SAMPLE_TICKS = SAMPLE_SECONDS / TICK_SECONDS;

const playerSummarySchema = z.object({
	kills: z.number(),
	goldEarned: z.number(),
	/** Price of all units on the field, sampled at a fixed interval from the start of the match. */
	army: z.array(z.number()),
	/** Gold plus the value of units and turrets, sampled together with the army. */
	wealth: z.array(z.number()),
});

/** How a finished match went. The client parses what the server sends with this schema. */
export const matchSummarySchema = z.object({
	/** Real time, so a match at double speed counts half. */
	seconds: z.number(),
	/** Real time between two samples. */
	sampleSeconds: z.number(),
	players: z.tuple([playerSummarySchema, playerSummarySchema]),
});
export type MatchSummary = z.infer<typeof matchSummarySchema>;

/** Barbarians belong to nobody. */
export function armyOf(game: Game, side: Side): Unit[] {
	return livingUnits(game, side).filter(({ origin }) => origin !== "barbarian");
}

function sum(values: readonly number[]): number {
	return values.reduce((total, value) => total + value, 0);
}

/** A unit that was hit this tick can be below zero until its next turn. */
function remainingValue(game: Game, { key, health, maxHealth }: Unit): number {
	return (game.rules.units[key].cost * Math.max(0, health)) / maxHealth;
}

/** Everything a player has, in gold. The share of both together predicts the winner best. */
export function wealthOf(game: Game, side: Side) {
	const { gold, base } = game.players[side];
	const turrets = base.turrets.filter((turret) => turret !== null);

	return {
		gold,
		army: sum(armyOf(game, side).map((unit) => remainingValue(game, unit))),
		turrets: sum(turrets.map(({ key }) => game.rules.turrets[key].cost)),
	};
}

/** Records the army and wealth of both players when a sample is due. */
export function sampleStats(game: Game): void {
	if (game.tick % SAMPLE_TICKS !== 0) return;
	for (const side of SIDES) {
		const { stats } = game.players[side];
		const { gold, army, turrets } = wealthOf(game, side);

		stats.army.push(sum(armyOf(game, side).map(({ key }) => game.rules.units[key].cost)));
		stats.wealth.push(Math.round(gold + army + turrets));
	}
}

/** Returns null while the match has no winner. */
export function summarize(game: Game): MatchSummary | null {
	if (game.winner === null) return null;

	const { gameSpeed } = game.rules.knobs;
	const [first, second] = game.players;
	const rounded = ({ stats }: typeof first) => ({
		...stats,
		goldEarned: Math.round(stats.goldEarned),
	});

	return {
		seconds: game.time / gameSpeed,
		sampleSeconds: SAMPLE_SECONDS / gameSpeed,
		players: [rounded(first), rounded(second)],
	};
}
