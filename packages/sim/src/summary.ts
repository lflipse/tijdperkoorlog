import { z } from "zod";
import { SIDES, TICK_SECONDS } from "./constants.ts";
import { livingUnits } from "./field.ts";
import type { Game } from "./state.ts";

const ARMY_SAMPLE_SECONDS = 5;
const ARMY_SAMPLE_TICKS = ARMY_SAMPLE_SECONDS / TICK_SECONDS;

const playerSummarySchema = z.object({
	kills: z.number(),
	goldEarned: z.number(),
	/** Price of all units on the field, sampled at a fixed interval from the start of the match. */
	army: z.array(z.number()),
});

/** How a finished match went. The client parses what the server sends with this schema. */
export const matchSummarySchema = z.object({
	/** Real time, so a match at double speed counts half. */
	seconds: z.number(),
	/** Real time between two army samples. */
	sampleSeconds: z.number(),
	players: z.tuple([playerSummarySchema, playerSummarySchema]),
});
export type MatchSummary = z.infer<typeof matchSummarySchema>;

/** Records the value of both armies when a sample is due. Barbarians belong to nobody. */
export function sampleArmies(game: Game): void {
	if (game.tick % ARMY_SAMPLE_TICKS !== 0) return;
	for (const side of SIDES) {
		const army = livingUnits(game, side).filter(({ origin }) => origin !== "barbarian");
		const value = army.reduce((total, { key }) => total + game.rules.units[key].cost, 0);
		game.players[side].stats.army.push(value);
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
		sampleSeconds: ARMY_SAMPLE_SECONDS / gameSpeed,
		players: [rounded(first), rounded(second)],
	};
}
