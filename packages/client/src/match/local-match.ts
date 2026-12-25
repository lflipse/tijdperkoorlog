import type { BotStyle } from "@tijdperk/sim/ai-bot";
import type { BalanceConfig } from "@tijdperk/sim/balance";
import { applyCommand, type Command, type Rejection } from "@tijdperk/sim/commands";
import { type Difficulty, type Side, TICK_SECONDS } from "@tijdperk/sim/constants";
import { createGame, step, takeEvents } from "@tijdperk/sim/game";
import type { Game, GameEvent } from "@tijdperk/sim/state";
import { type MatchSummary, summarize } from "@tijdperk/sim/summary";
import type { MatchSession, SessionPhase } from "./match-session.ts";
import type { MatchView } from "./match-view.ts";

/** After a hiccup the game skips time instead of racing to catch up. */
const MAX_STEPS_PER_FRAME = 6;

type LocalMatchOptions = { readonly balance: BalanceConfig; readonly difficulty: Difficulty };

/** A match against the computer that runs completely in the browser. */
export class LocalMatch implements MatchSession {
	readonly kind = "local";
	readonly side: Side = 0;
	readonly #options: LocalMatchOptions;
	#game: Game;
	#isPaused = false;
	#unspentSeconds = 0;
	#rejection: Rejection | null = null;

	constructor(options: LocalMatchOptions) {
		this.#options = options;
		this.#game = this.#newGame();
	}

	get time(): number {
		return this.#game.time;
	}

	get botStyle(): BotStyle | null {
		return this.#game.ai?.kind === "bot" ? this.#game.ai.style : null;
	}

	phase(): SessionPhase {
		if (this.#game.winner !== null) {
			return { name: "ended", won: this.#game.winner === this.side, rematch: "none" };
		}
		return { name: this.#isPaused ? "paused" : "playing" };
	}

	view(): MatchView {
		return this.#game;
	}

	summary(): MatchSummary | null {
		return summarize(this.#game);
	}

	update(seconds: number): void {
		if (this.#isPaused) return;

		const { gameSpeed } = this.#game.rules.knobs;
		this.#unspentSeconds += seconds * gameSpeed;

		for (let steps = 0; this.#unspentSeconds >= TICK_SECONDS; steps++) {
			if (steps >= MAX_STEPS_PER_FRAME * gameSpeed) {
				this.#unspentSeconds = 0;
				return;
			}

			step(this.#game);
			this.#unspentSeconds -= TICK_SECONDS;
		}
	}

	send(command: Command): void {
		const result = applyCommand(this.#game, this.side, command);
		if (!result.ok) this.#rejection = result.reason;
	}

	takeEvents(): GameEvent[] {
		return takeEvents(this.#game);
	}

	takeRejection(): Rejection | null {
		const rejection = this.#rejection;
		this.#rejection = null;
		return rejection;
	}

	setPaused(paused: boolean): void {
		this.#isPaused = paused;
	}

	ready(): void {
		this.#game = this.#newGame();
		this.#isPaused = false;
	}

	leave(): void {
		this.#isPaused = true;
	}

	#newGame(): Game {
		return createGame({
			...this.#options,
			mode: "computer",
			seed: Math.floor(Math.random() * 2 ** 31),
		});
	}
}
