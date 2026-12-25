import { Client, type Room } from "@colyseus/sdk";
import type {
	MatchState,
	PlayerState,
	ProjectileState,
	TurretState,
	UnitState,
} from "@tijdperk/server/match/match-state";
import { frameAt } from "@tijdperk/sim/animation";
import { type BalanceConfig, balanceSchema, type Rules, resolveRules } from "@tijdperk/sim/balance";
import type { Command, Rejection } from "@tijdperk/sim/commands";
import {
	AGE_INDEXES,
	Age,
	opponentOf,
	type PerAge,
	type PerClass,
	type Side,
	SLOT_COUNT,
	TICK_SECONDS,
	type UnitKey,
} from "@tijdperk/sim/constants";
import { type AnimationSpec, type EffectKey, manifest } from "@tijdperk/sim/manifest";
import type { GameEvent, SlotState } from "@tijdperk/sim/state";
import { type MatchSummary, matchSummarySchema } from "@tijdperk/sim/summary";
import { slotPosition } from "@tijdperk/sim/turrets";
import type { MatchSession, SessionPhase } from "./match-session.ts";
import type { MatchView, PlayerView, ProjectileView, TurretView, UnitView } from "./match-view.ts";

type MatchRoom = Room<unknown, MatchState>;

/** How quickly drawn units catch up with the server, per second. */
const UNIT_SMOOTHING = 15;
const MAX_WAITING_EVENTS = 60;
const TICKS_PER_SECOND = 1 / TICK_SECONDS;

function serverUrl(): string {
	// In development Vite serves the page and the game server runs next to it.
	return import.meta.env.DEV ? `http://${location.hostname}:8000` : location.origin;
}

type HostOptions = { readonly balance: BalanceConfig; readonly presetName: string };

export async function hostMatch(options: HostOptions): Promise<OnlineMatch> {
	return OnlineMatch.open(await new Client(serverUrl()).create<MatchState>("match", options));
}

export async function joinMatch(code: string): Promise<OnlineMatch> {
	return OnlineMatch.open(await new Client(serverUrl()).joinById<MatchState>(code.toUpperCase()));
}

/** Draws a projectile between two patches by extending its last known movement. */
type Track = { x: number; y: number; vx: number; vy: number; serverX: number; serverY: number };

const PROJECTILE_EFFECTS: Partial<Record<ProjectileView["kind"], EffectKey>> = {
	meteor: "caveSp",
	arrow: "arrowSp",
	plane: "plane",
};

const isUnitKey = (key: string): key is UnitKey => key in manifest.units;
const perClass = (levels: ArrayLike<number>): PerClass => [
	levels[0] ?? 0,
	levels[1] ?? 0,
	levels[2] ?? 0,
];
const perAge = (counts: ArrayLike<number>): PerAge => [
	counts[0] ?? 0,
	counts[1] ?? 0,
	counts[2] ?? 0,
	counts[3] ?? 0,
	counts[4] ?? 0,
];
const toSide = (value: number): Side => (value === 1 ? 1 : 0);
const toSlot = (value: number): SlotState => (value === 0 || value === 1 ? value : -1);

/** A match that runs on the server; this class turns its state into something to draw. */
export class OnlineMatch implements MatchSession {
	readonly kind = "online";
	readonly balance: BalanceConfig;
	readonly presetName: string;
	readonly code: string;
	readonly #room: MatchRoom;
	readonly #rules: Rules;
	readonly #unitX = new Map<string, number>();
	readonly #tracks = new Map<string, Track>();
	#connection: "open" | "dropped" | "closed" = "open";
	/** Server tick as estimated between patches. */
	#tick = 0;
	#lastPatchTick = 0;
	#round = 0;
	#events: GameEvent[] = [];
	#rejection: Rejection | null = null;

	/** Waits for the first state, so the rest of the class can rely on it. */
	static async open(room: MatchRoom): Promise<OnlineMatch> {
		if (!room.state?.balance) await new Promise((resolve) => room.onStateChange.once(resolve));
		return new OnlineMatch(room);
	}

	private constructor(room: MatchRoom) {
		this.#room = room;
		this.code = room.roomId;
		this.balance = balanceSchema.parse(JSON.parse(room.state.balance));
		this.presetName = room.state.presetName;
		this.#rules = resolveRules(this.balance);
		room.onStateChange(() => this.#onPatch());

		room.onMessage("events", (events: GameEvent[]) => {
			// A hidden tab does not draw, so old effects may be dropped.
			this.#events = [...this.#events, ...events].slice(-MAX_WAITING_EVENTS);
		});

		room.onMessage("rejected", (reason: Rejection) => {
			this.#rejection = reason;
		});

		// Keeps trying for about 35 seconds, a little longer than the server keeps the seat.
		Object.assign(room.reconnection, { minUptime: 0, maxDelay: 2000, maxRetries: 20 });

		room.onDrop(() => {
			this.#connection = "dropped";
		});

		room.onReconnect(() => {
			this.#connection = "open";
		});

		room.onLeave(() => {
			this.#connection = "closed";
		});
	}

	get side(): Side {
		return this.#room.state.players[1]?.sessionId === this.#room.sessionId ? 1 : 0;
	}

	get time(): number {
		return this.#tick * TICK_SECONDS;
	}

	phase(): SessionPhase {
		const { phase, players, winner } = this.#room.state;
		const opponent = players[opponentOf(this.side)];
		if (phase === "ended") {
			return { name: "ended", won: winner === this.side, rematch: this.#rematch(opponent) };
		}

		if (this.#connection === "closed") return { name: "closed" };
		if (this.#connection === "dropped") return { name: "reconnecting" };
		if (phase === "waiting") return { name: "lobby", opponentJoined: opponent !== undefined };

		return { name: phase === "paused" ? "opponentAway" : "playing" };
	}

	view(): MatchView {
		const { players, units, projectiles } = this.#room.state;
		const [first, second] = players;
		if (!first || !second) throw new Error("A match needs two players");

		return {
			mode: "online",
			rules: this.#rules,
			players: [this.#player(first, 0), this.#player(second, 1)],
			units: [...units.entries()].map(([id, unit]) => this.#unit(id, unit)),
			projectiles: [...projectiles.entries()].map(([id, projectile]) =>
				this.#projectile(id, projectile),
			),
		};
	}

	summary(): MatchSummary | null {
		const { summary } = this.#room.state;
		return summary ? matchSummarySchema.parse(JSON.parse(summary)) : null;
	}

	update(seconds: number): void {
		if (this.#connection !== "open" || this.#room.state.phase !== "playing") return;

		const gameSeconds = seconds * this.#rules.knobs.gameSpeed;
		this.#tick += gameSeconds * TICKS_PER_SECOND;

		for (const [id, unit] of this.#room.state.units.entries()) {
			const x = this.#unitX.get(id) ?? unit.x;
			this.#unitX.set(id, x + (unit.x - x) * Math.min(1, gameSeconds * UNIT_SMOOTHING));
		}

		for (const track of this.#tracks.values()) {
			track.x += track.vx * gameSeconds;
			track.y += track.vy * gameSeconds;
		}
	}

	send(command: Command): void {
		if (this.#connection === "open") this.#room.send("command", command);
	}

	takeEvents(): GameEvent[] {
		const events = this.#events;
		this.#events = [];
		return events;
	}

	takeRejection(): Rejection | null {
		const rejection = this.#rejection;
		this.#rejection = null;
		return rejection;
	}

	setPaused(): void {}

	ready(): void {
		if (this.#connection === "open") this.#room.send("ready");
	}

	leave(): void {
		if (this.#connection !== "closed") void this.#room.leave();
	}

	#rematch(opponent: PlayerState | undefined): "none" | "asked" | "offered" | "impossible" {
		if (!opponent?.connected || this.#connection !== "open") return "impossible";
		if (this.#room.state.players[this.side]?.ready) return "asked";
		return opponent.ready ? "offered" : "none";
	}

	#onPatch(): void {
		const { state } = this.#room;
		if (state.round !== this.#round) {
			this.#round = state.round;
			this.#tick = state.tick;
			this.#lastPatchTick = state.tick;
			this.#unitX.clear();
			this.#tracks.clear();
		}

		const difference = state.tick - this.#tick;
		this.#tick = Math.abs(difference) > 20 ? state.tick : this.#tick + difference * 0.1;
		this.#updateTracks((state.tick - this.#lastPatchTick) * TICK_SECONDS);
		this.#lastPatchTick = state.tick;
		for (const id of this.#unitX.keys()) if (!state.units.has(id)) this.#unitX.delete(id);
	}

	#updateTracks(seconds: number): void {
		if (seconds <= 0) return;

		const { projectiles } = this.#room.state;
		for (const id of this.#tracks.keys()) if (!projectiles.has(id)) this.#tracks.delete(id);

		for (const [id, { x, y }] of projectiles.entries()) {
			const previous = this.#tracks.get(id);
			const vx = previous ? (x - previous.serverX) / seconds : 0;
			const vy = previous ? (y - previous.serverY) / seconds : 0;
			this.#tracks.set(id, { x, y, vx, vy, serverX: x, serverY: y });
		}
	}

	#frame(spec: AnimationSpec | undefined, startTick: number): number {
		return frameAt(spec, (this.#tick - startTick) * TICK_SECONDS);
	}

	#unit(id: string, unit: UnitState): UnitView {
		const { key, origin, health, maxHealth, state, dying, anim } = unit;
		const spec = manifest.units[key].anims[anim];
		return {
			id: Number(id),
			side: toSide(unit.side),
			key,
			origin: origin || null,
			x: this.#unitX.get(id) ?? unit.x,
			health,
			maxHealth,
			state,
			dying,
			anim: { name: anim, frame: this.#frame(spec, unit.animStart) },
		};
	}

	#projectile(id: string, projectile: ProjectileState): ProjectileView {
		const { kind, rotation, image } = projectile;
		const { x, y } = this.#tracks.get(id) ?? projectile;
		const effect = PROJECTILE_EFFECTS[kind];
		const anim = effect && { name: "default", frame: frameAt(manifest.effects[effect], this.time) };
		return { kind, side: toSide(projectile.side), x, y, rotation, image, anim };
	}

	#turret(side: Side, slot: number, turret: TurretState | undefined): TurretView | null {
		if (!turret) return null;

		const { anims } = manifest.turrets[turret.key];
		const spec = turret.anim === "attack" ? anims.attack : anims.idle;
		const anim = { name: turret.anim, frame: this.#frame(spec, turret.animStart) };
		return { key: turret.key, side, ...slotPosition(side, slot), rotation: turret.rotation, anim };
	}

	#player(player: PlayerState, side: Side): PlayerView {
		return {
			gold: player.gold,
			xp: player.xp,
			age: AGE_INDEXES[player.age] ?? Age.Cave,
			base: {
				health: player.baseHealth,
				maxHealth: player.baseMaxHealth,
				slots: [...player.slots].map(toSlot),
				turrets: Array.from({ length: SLOT_COUNT }, (_, slot) =>
					this.#turret(side, slot, player.turrets.get(String(slot))),
				),
			},
			queue: [...player.queue].filter(isUnitKey).map((key) => ({ key })),
			training: player.training,
			waitingForSpace: player.waitingForSpace,
			trainElapsed: player.trainProgress,
			trainDuration: 100,
			specialCooldown: player.specialCooldown / 10,
			healing: player.healing,
			school: player.school,
			schoolBuildLeft: player.schoolBuildLeft,
			attackResearch: perClass(player.attackResearch),
			defenseResearch: perClass(player.defenseResearch),
			researchPerAge: perAge(player.researchPerAge),
			workshop: player.workshop,
			idleSeconds: player.idleSeconds / 10,
			idleOutcome: player.idleOutcome,
		};
	}
}
