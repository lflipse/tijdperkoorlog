import type { Command, Rejection } from "@tijdperk/sim/commands";
import type { Side } from "@tijdperk/sim/constants";
import type { GameEvent } from "@tijdperk/sim/state";
import type { MatchSummary } from "@tijdperk/sim/summary";
import type { MatchView } from "./match-view.ts";

export type SessionPhase =
	| { readonly name: "lobby"; readonly opponentJoined: boolean }
	| { readonly name: "playing" }
	| { readonly name: "paused" }
	| { readonly name: "opponentAway" }
	| { readonly name: "reconnecting" }
	| {
			readonly name: "ended";
			readonly won: boolean;
			readonly rematch: "none" | "asked" | "offered" | "impossible";
	  }
	| { readonly name: "closed" };

/** One match as the screen sees it, whether it runs in this browser or on the server. */
export interface MatchSession {
	readonly kind: "local" | "online";
	/** The side this player controls. */
	readonly side: Side;
	/** Seconds of game time, used to keep the music in sync online. */
	readonly time: number;
	phase(): SessionPhase;
	view(): MatchView;
	/** Null until the match has ended. */
	summary(): MatchSummary | null;
	/** Moves the match, or its on-screen interpolation, forward. */
	update(seconds: number): void;
	send(command: Command): void;
	/** Events and refusals since the last call. */
	takeEvents(): GameEvent[];
	takeRejection(): Rejection | null;
	/** Has no effect online: the server decides when to pause. */
	setPaused(paused: boolean): void;
	/** Starts the first round or asks for another one. */
	ready(): void;
	leave(): void;
}
