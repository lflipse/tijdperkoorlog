import assert from "node:assert/strict";
import { test } from "node:test";
import type { Room } from "@colyseus/sdk";
import { MatchState, PlayerState } from "@tijdperk/server/match/match-state";
import { StateSync } from "@tijdperk/server/match/state-sync";
import { advanceAnimation } from "@tijdperk/sim/animation";
import { plainBalance } from "@tijdperk/sim/balance";
import { applyCommand, type Command } from "@tijdperk/sim/commands";
import {
	AGE_INDEXES,
	Age,
	type AgeIndex,
	SIDES,
	TICK_SECONDS,
	TURRET_TIERS,
} from "@tijdperk/sim/constants";
import { createGame, step } from "@tijdperk/sim/game";
import { turretKeyOf } from "@tijdperk/sim/keys";
import { manifest } from "@tijdperk/sim/manifest";
import type { Game, Turret, Unit } from "@tijdperk/sim/state";
import type { SessionPhase } from "../src/match/match-session.ts";
import type { MatchView, PlayerView, ProjectileView, UnitView } from "../src/match/match-view.ts";
import { OnlineMatch } from "../src/match/online-match.ts";

const TICKS_PER_PATCH = 3;
const BALANCE = { ...plainBalance("school"), knobs: { trainTime: 0.1 } };

/** Stands in for the connection: the test changes `state` and announces it with `patch`. */
class FakeRoom {
	readonly roomId = "ABCD";
	readonly sessionId = "host";
	readonly reconnection = {};
	readonly sent: unknown[] = [];
	readonly state = new MatchState({ balance: JSON.stringify(BALANCE), phase: "playing", round: 1 });
	patch = () => {};
	drop = () => {};
	close = () => {};

	constructor() {
		for (const sessionId of ["host", "guest"]) {
			this.state.players.push(new PlayerState({ sessionId, connected: true }));
		}
	}

	onStateChange(listener: () => void): void {
		this.patch = listener;
	}
	onDrop(listener: () => void): void {
		this.drop = listener;
	}
	onLeave(listener: () => void): void {
		this.close = listener;
	}
	onReconnect(): void {}
	onMessage(): void {}
	send(_type: string, message: unknown): void {
		this.sent.push(message);
	}
}

async function openMatch(): Promise<{ room: FakeRoom; match: OnlineMatch }> {
	const room = new FakeRoom();
	const match = await OnlineMatch.open(room as unknown as Room<unknown, MatchState>);
	return { room, match };
}

/** The host defends with all kinds of turrets, while the guest attacks with more units than the host has. */
function busyGame(age: AgeIndex): Game {
	const game = createGame({ balance: BALANCE, mode: "online", seed: 1 });

	const defense: Command[] = [
		{ type: "buySlot" },
		{ type: "buySlot" },
		{ type: "buildTurret", tier: 1, slot: 0 },
		{ type: "buildTurret", tier: 2, slot: 1 },
		{ type: "buildTurret", tier: 3, slot: 2 },
		{ type: "school" },
		{ type: "train", unit: 0 },
	];

	const attack: Command[] = [
		{ type: "special" },
		{ type: "train", unit: 2 },
		{ type: "train", unit: 2 },
		{ type: "train", unit: 1 },
		{ type: "train", unit: 1 },
		{ type: "train", unit: 0 },
	];

	for (const side of SIDES) {
		Object.assign(game.players[side], { age, gold: 10_000_000 });
		for (const command of side === 0 ? defense : attack) {
			assert.ok(applyCommand(game, side, command).ok, command.type);
		}
	}

	return game;
}

/* What the player sees, in the precision in which the server sends it. */

function visiblePlayer({ base, queue, ...player }: PlayerView) {
	const { trainElapsed, trainDuration } = player;
	return {
		gold: Math.floor(player.gold),
		xp: Math.floor(player.xp),
		age: player.age,
		health: base.health,
		slots: [...base.slots],
		turrets: base.turrets.map(
			(turret) => turret && { key: turret.key, x: turret.x, rotation: turret.rotation },
		),
		queue: queue.map(({ key }) => key),
		trainPercentage: trainDuration ? Math.round((100 * trainElapsed) / trainDuration) : 0,
		specialCooldown: Math.ceil(player.specialCooldown * 10),
		healing: player.healing,
		school: player.school,
		schoolBuildLeft: Math.ceil(player.schoolBuildLeft),
	};
}

function visibleUnit({ id, side, key, origin, health, maxHealth, state, dying }: UnitView) {
	return { id, side, key, origin, health: Math.max(0, health), maxHealth, state, dying };
}

function visibleProjectiles(projectiles: readonly ProjectileView[]) {
	const drawn = projectiles.filter(({ kind, spent }) => kind !== "lasers" && !spent);
	return drawn.map(({ kind, side, x, y, rotation = 0, image = "" }) => ({
		kind,
		side,
		x,
		y,
		rotation,
		image,
	}));
}

function visible({ players, units, projectiles }: MatchView) {
	return {
		players: players.map(visiblePlayer),
		units: units.map(visibleUnit),
		projectiles: visibleProjectiles(projectiles),
	};
}

/** Turrets and units in a fixed order. */
function animated<T, U>(view: {
	readonly players: readonly { readonly base: { readonly turrets: readonly (T | null)[] } }[];
	readonly units: readonly U[];
}): (T | U)[] {
	const turrets = view.players
		.flatMap(({ base }) => base.turrets)
		.filter((turret) => turret !== null);
	return [...turrets, ...view.units];
}

/** The frame now and one tick later, because rounding can make the simulation change frames one tick late. */
function acceptedFrames(source: Turret | Unit): number[] {
	const { anims } = "spec" in source ? source.spec : manifest.turrets[source.key];
	const spec = new Map(Object.entries(anims)).get(source.anim.name);
	const next = { ...source.anim };
	advanceAnimation(next, spec);

	return [source.anim.frame, next.frame];
}

for (const age of AGE_INDEXES) {
	test(`shows an online match in age ${age} like the simulation on the server`, async () => {
		// Given - a busy match on the server and a client that follows it
		const game = busyGame(age);
		const sync = new StateSync();
		const { room, match } = await openMatch();
		const played = new Set<string>();

		for (let tick = 1; tick <= 40 / TICK_SECONDS && game.winner === null; tick++) {
			// When - the server sends a patch
			step(game);
			match.update(TICK_SECONDS);
			if (tick % TICKS_PER_PATCH !== 0) continue;

			sync.sync(game, room.state);
			room.patch();

			// Then - the client shows the same match
			assert.deepEqual(visible(match.view()), visible(game), `tick ${tick}`);

			const drawn = animated(match.view());
			for (const [index, source] of animated(game).entries()) {
				const name = `${source.key} ${source.anim.name}`;
				const { anim } = drawn[index] ?? {};
				assert.equal(anim?.name, source.anim.name, `${name}, tick ${tick}`);
				assert.ok(acceptedFrames(source).includes(anim.frame), `${name}, tick ${tick}`);
				played.add(name);
			}
		}

		for (const tier of TURRET_TIERS) assert.ok(played.has(`${turretKeyOf(age, tier)} attack`));
	});
}

test("moves a unit smoothly between two patches", async () => {
	// Given - a unit that the client has drawn before
	const game = busyGame(Age.Cave);
	const sync = new StateSync();
	const { room, match } = await openMatch();
	const patchAfter = (ticks: number) => {
		for (let i = 0; i < ticks; i++) step(game);
		sync.sync(game, room.state);
		room.patch();
	};

	const drawnX = () => match.view().units[0]?.x ?? Number.NaN;

	patchAfter(20);
	match.update(TICK_SECONDS);

	const start = drawnX();

	// When - the server moves it and the client draws one more frame
	patchAfter(20);
	match.update(TICK_SECONDS);

	// Then - it is on its way, but not there yet
	const target = game.units[0]?.x ?? Number.NaN;
	assert.ok(start < drawnX() && drawnX() < target, `${start} < ${drawnX()} < ${target}`);
});

const phases: Record<string, { arrange: (room: FakeRoom) => void; expected: SessionPhase }> = {
	"the lobby before the first round": {
		arrange: ({ state }) => {
			state.phase = "waiting";
		},
		expected: { name: "lobby", opponentJoined: true },
	},
	"that the opponent is away while the server waits": {
		arrange: ({ state }) => {
			state.phase = "paused";
		},
		expected: { name: "opponentAway" },
	},
	"that it is reconnecting after a dropped connection": {
		arrange: (room) => room.drop(),
		expected: { name: "reconnecting" },
	},
	"that the match is closed after the connection is lost for good": {
		arrange: (room) => room.close(),
		expected: { name: "closed" },
	},
	"the result, even when the connection is gone": {
		arrange: (room) => {
			Object.assign(room.state, { phase: "ended", winner: 0 });
			room.close();
		},
		expected: { name: "ended", won: true, rematch: "impossible" },
	},
	"that the opponent offers a rematch": {
		arrange: ({ state }) => {
			Object.assign(state, { phase: "ended", winner: 1 });
			Object.assign(state.players[1] ?? {}, { ready: true });
		},
		expected: { name: "ended", won: false, rematch: "offered" },
	},
};

for (const [name, { arrange, expected }] of Object.entries(phases)) {
	test(`shows ${name}`, async () => {
		const { room, match } = await openMatch();
		arrange(room);
		assert.deepEqual(match.phase(), expected);
	});
}

test("does not send commands while the connection is down", async () => {
	// Given - a match that sent one command
	const { room, match } = await openMatch();
	const command: Command = { type: "evolve" };

	match.send(command);

	// When - the connection drops and the player gives another command
	room.drop();
	match.send(command);

	// Then - only the first one was sent
	assert.deepEqual(room.sent, [command]);
});
