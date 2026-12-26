import { botFor, type Persona, tickBot } from "../src/ai-bot.ts";
import type { BalanceConfig } from "../src/balance.ts";
import { type Difficulty, EVOLVE_XP, type Side, TICK_SECONDS } from "../src/constants.ts";
import { fieldProgress } from "../src/field.ts";
import { createGame, step } from "../src/game.ts";
import type { Game } from "../src/state.ts";
import { armyOf, wealthOf } from "../src/summary.ts";

export type MatchSetup = {
	readonly balance: BalanceConfig;
	/** The second player is the shipped computer when null. */
	readonly players: readonly [Persona, Persona | null];
	readonly seed: number;
	readonly difficulty?: Difficulty;
};

/** What a player has at one moment. */
export type Sample = {
	readonly kills: number;
	readonly goldEarned: number;
	readonly gold: number;
	/** Price of the living units, scaled by their remaining health. */
	readonly army: number;
	readonly turrets: number;
	/** Remaining fraction of the base. */
	readonly base: number;
	/** Age plus the fraction of the XP for the next one. */
	readonly age: number;
	/** How far the first unit is: 0 at the own base, 1 at the other. */
	readonly front: number;
};

export type MatchResult = {
	/** Null when the time ran out. */
	readonly winner: Side | null;
	readonly seconds: number;
	readonly samples: readonly (readonly [Sample, Sample])[];
};

export const SAMPLE_SECONDS = 15;
const SAMPLE_TICKS = SAMPLE_SECONDS / TICK_SECONDS;
/** Saving up beats the original computer only after 20 to 26 minutes. */
export const MAX_SECONDS = 1800;

function sample(game: Game, side: Side): Sample {
	const { xp, age, base, stats } = game.players[side];

	return {
		kills: stats.kills,
		goldEarned: stats.goldEarned,
		...wealthOf(game, side),
		base: Math.max(0, base.health) / base.maxHealth,
		age: age + Math.min(1, xp / EVOLVE_XP[age]),
		front: Math.max(0, ...armyOf(game, side).map(({ x }) => fieldProgress(side, x))),
	};
}

export function playMatch({ balance, players, seed, difficulty }: MatchSetup): MatchResult {
	const [left, right] = players;
	const game = createGame({ balance, mode: right ? "online" : "computer", seed, difficulty });
	const bots = [botFor(0, left), ...(right ? [botFor(1, right)] : [])];
	const samples: [Sample, Sample][] = [];

	while (game.winner === null && game.time < MAX_SECONDS) {
		step(game);
		game.events = [];

		// Alternating, so neither side always moves first.
		const order = game.tick % 2 ? bots : bots.toReversed();
		for (const bot of order) tickBot(game, bot);

		if (game.tick % SAMPLE_TICKS === 0) samples.push([sample(game, 0), sample(game, 1)]);
	}

	return { winner: game.winner, seconds: game.time, samples };
}
