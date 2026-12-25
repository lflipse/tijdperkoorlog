import { randomInt } from "node:crypto";
import {
	type Client,
	matchMaker,
	Room,
	type RoomException,
	ServerError,
	validate,
} from "@colyseus/core";
import { type BalanceConfig, balanceSchema } from "@tijdperk/sim/balance";
import { applyCommand, type Command, commandSchema } from "@tijdperk/sim/commands";
import type { Side } from "@tijdperk/sim/constants";
import { createGame, forfeit, step, takeEvents } from "@tijdperk/sim/game";
import type { Game } from "@tijdperk/sim/state";
import { summarize } from "@tijdperk/sim/summary";
import { z } from "zod";
import { log } from "../log.ts";
import { MatchState, PlayerState } from "./match-state.ts";
import { StateSync } from "./state-sync.ts";

const RECONNECT_SECONDS = 30;
const WAITING_ROOM_MS = 10 * 60 * 1000;
const PATCHES_PER_SECOND = 20;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 4;

const createOptionsSchema = z.object({
	balance: balanceSchema,
	presetName: z.string().max(40).default(""),
});

type RoomConfig = { readonly maxRooms: number };

async function unusedCode(): Promise<string> {
	for (;;) {
		const letters = Array.from({ length: CODE_LENGTH }, () =>
			CODE_LETTERS.charAt(randomInt(CODE_LETTERS.length)),
		);

		const code = letters.join("");
		if (!(await matchMaker.getRoomById(code))) return code;
	}
}

/** One online match between two players. The simulation runs here; clients only send commands. */
export class MatchRoom extends Room<{ state: MatchState }> {
	static config: RoomConfig = { maxRooms: 50 };

	override maxClients = 2;
	override patchRate = 1000 / PATCHES_PER_SECOND;
	override maxMessagesPerSecond = 60;
	override state = new MatchState();

	override messages = {
		command: validate(commandSchema, (client: Client, command: Command) =>
			this.#onCommand(client, command),
		),
		ready: (client: Client) => this.#onReady(client),
	};

	#balance: BalanceConfig | null = null;
	#game: Game | null = null;
	/** Steps still to run; not a whole number when the game speed is not. */
	#dueSteps = 0;
	readonly #sync = new StateSync();

	override async onCreate(options: unknown): Promise<void> {
		const parsed = createOptionsSchema.safeParse(options);
		if (!parsed.success) throw new ServerError(400, "invalidBalance");

		const rooms = await matchMaker.query({});
		if (rooms.length >= MatchRoom.config.maxRooms) throw new ServerError(503, "serverFull");

		this.roomId = await unusedCode();
		await this.setPrivate(true);
		this.#balance = parsed.data.balance;
		this.state.balance = JSON.stringify(parsed.data.balance);
		this.state.presetName = parsed.data.presetName;
		this.setFixedTimestep(() => this.#tick(), 60);

		this.clock.setTimeout(() => {
			if (this.state.phase === "waiting") void this.disconnect();
		}, WAITING_ROOM_MS);

		log.info("room created", { room: this.roomId, base: parsed.data.balance.base });
	}

	override async onJoin(client: Client): Promise<void> {
		const isHost = this.state.players.length === 0;
		this.state.players.push(
			new PlayerState({ sessionId: client.sessionId, connected: true, ready: isHost }),
		);

		// Locked by hand, so nobody can take the seat of a player who leaves a running match.
		if (!isHost) await this.lock();
	}

	override async onDrop(client: Client): Promise<void> {
		if (this.state.phase === "waiting") return;

		const player = this.#playerOf(client);
		if (player) player.connected = false;
		if (this.state.phase === "playing") this.state.phase = "paused";

		await this.allowReconnection(client, RECONNECT_SECONDS).catch(() => {
			log.info("player did not reconnect", { room: this.roomId });
		});
	}

	override onReconnect(client: Client): void {
		const player = this.#playerOf(client);
		if (player) player.connected = true;

		if (this.state.phase === "paused" && this.state.players.every(({ connected }) => connected)) {
			this.state.phase = "playing";
		}
	}

	override async onLeave(client: Client): Promise<void> {
		const side = this.#sideOf(client);
		if (side === null) return;
		if (this.state.phase === "waiting") {
			await this.#leaveLobby(side);
			return;
		}

		const player = this.state.players[side];
		if (player) player.connected = false;
		if (this.#game) forfeit(this.#game, side);
		this.#publishEvents();
	}

	override onBeforePatch(): void {
		if (this.#game) this.#sync.sync(this.#game, this.state);
	}

	override onDispose(): void {
		log.info("room closed", {
			room: this.roomId,
			rounds: this.state.round,
			winner: this.state.winner,
		});
	}

	override onUncaughtException(error: RoomException, method: string): void {
		// Refused rooms are answered by Colyseus; there is nothing to clean up yet.
		if (error.cause instanceof ServerError) return;
		log.error("room failed", error.cause ?? error, { room: this.roomId, method });
		void this.disconnect();
	}

	#sideOf(client: Client): Side | null {
		const index = this.state.players.findIndex(({ sessionId }) => sessionId === client.sessionId);
		return index === 0 || index === 1 ? index : null;
	}

	#playerOf(client: Client): PlayerState | undefined {
		const side = this.#sideOf(client);
		return side === null ? undefined : this.state.players[side];
	}

	/** Without its host the lobby closes; without its guest the code works again. */
	async #leaveLobby(side: Side): Promise<void> {
		if (side === 0) {
			// Not awaited: disconnecting waits for this very handler to finish.
			void this.disconnect();
			return;
		}

		this.state.players.splice(side, 1);
		await this.unlock();
	}

	#startRound(): void {
		if (!this.#balance) return;

		this.#game = createGame({ balance: this.#balance, mode: "online", seed: randomInt(2 ** 31) });
		this.#dueSteps = 0;
		for (const player of this.state.players) player.ready = false;
		this.state.summary = "";
		this.state.round++;
		this.state.phase = "playing";
	}

	#tick(): void {
		if (!this.#game || this.state.phase !== "playing") return;
		this.#dueSteps += this.#game.rules.knobs.gameSpeed;
		for (; this.#dueSteps >= 1; this.#dueSteps--) step(this.#game);
		this.#publishEvents();
	}

	/** Events go out right away; the rest of the state follows with the next patch. */
	#publishEvents(): void {
		if (!this.#game) return;

		const events = takeEvents(this.#game);
		if (events.length > 0) this.broadcast("events", events);

		const summary = summarize(this.#game);
		if (!summary) return;

		this.state.summary = JSON.stringify(summary);
		this.state.phase = "ended";
	}

	#onCommand(client: Client, command: Command): void {
		const side = this.#sideOf(client);
		if (!this.#game || side === null || this.state.phase !== "playing") return;
		const result = applyCommand(this.#game, side, command);
		if (!result.ok) client.send("rejected", result.reason);
	}

	#onReady(client: Client): void {
		const player = this.#playerOf(client);
		if (!player || (this.state.phase !== "waiting" && this.state.phase !== "ended")) return;

		player.ready = true;

		const { players } = this.state;
		if (players.length === 2 && players.every(({ ready, connected }) => ready && connected)) {
			this.#startRound();
		}
	}
}
