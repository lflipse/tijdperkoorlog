import { type BotState, createBot, tickBot } from "./ai-bot.ts";
import { createSpawner, type SpawnerState, tickSpawner } from "./ai-spawner.ts";
import type { Rules } from "./balance.ts";
import type { Game } from "./state.ts";

export type AiState = SpawnerState | BotState;

/** The original rules use the scripted opponent of the Flash game; the others use the balance lab bot. */
export function createAi(rules: Rules, random: () => number): AiState {
	return rules.base === "original" ? createSpawner() : createBot(rules, random);
}

export function tickAi(game: Game): void {
	if (game.ai?.kind === "bot") tickBot(game, game.ai);
	else if (game.ai) tickSpawner(game, game.ai);
}
